---
title: Kommunikation
description: Synchrone HTTP-/RPC-Aufrufe vs. asynchrone Ereigniskommunikation zwischen Backend-Services
sidebar_position: 3
---

# Kommunikation zwischen Services

Backend-Services kommunizieren je nach Anforderung **synchron** (direktes Ergebnis erforderlich) oder **asynchron** (entkoppelte Ereignisse ohne Wartezeit).

```mermaid
flowchart LR
    subgraph Sync ["Synchron (Wartet auf Antwort)"]
        TRANS["backend-transaction"] -->|"HTTP + x-service-secret"| MEDIA["backend-media"]
        AUTH["backend-auth"] -->|"HTTP Admin-Sync"| QM["quickmail Worker"]
        ANY["Service"] -->|"RabbitMQ RPC (10s Timeout)"| MEDIA
    end

    subgraph Async ["Asynchron (Entkoppelt)"]
        AUTH2["backend-auth"] -->|"Event: profile.*"| MQ["RabbitMQ (MessageBroker)"]
        CORE["backend-core"] -->|"Event: notification.* / cron.*"| MQ
        MQ --> CORE
        MQ --> EMAIL["backend-email"]
        GAME["backend-gameservice"] -->|"Event: gameserver.*"| MQ
        MQ --> PROXY["minecraft-proxy"]
    end
```

---

## 1. Synchrone Aufrufe (HTTP / REST & RabbitMQ RPC)

Ein synchroner Aufruf wird immer dann eingesetzt, wenn der aufrufende Service das Ergebnis direkt für die laufende Anfrage benötigt.

### Interne HTTP-Clients (`@kc-fallum/backend-lib`)

- **Beispiele:**
  - `backend-transaction` lädt Belegdateien synchron über `documentClient` in `backend-media` hoch.
  - `backend-auth` tauscht API-Keys über `sessionClient.getToken(apiKey)` gegen kurzlebige JWTs ein und synchronisiert Postfächer mit `quickmail`.
  - `backend-email` lädt das aktuelle Design beim Start/Versand über `SettingsClient` aus `backend-setting`.
- **Authentifizierung (`x-service-secret`):** Interne Clients setzen `x-service-secret` (und reichen optional das `Authorization: Bearer`-Token des Benutzers durch). Da `backend-gateway` den Header `x-service-secret` auf allen externen Requests entfernt, ist dieser Vertrauenspfad auf das interne Netz beschränkt.

### RabbitMQ RPC (`rpcRequest` / `rpcRespond`)

- **Beispiele:** `media.getUrl` und `media.uploadAttachment` (`MESSAGE_BROKER_ROUTES.rpc`).
- **Ablauf:** `MessageBroker.rpcRequest()` sendet die Anfrage mit einer UUID-`correlationId` und wartet über eine exklusive Reply-Queue bis zum Timeout (`10 s`) auf die Antwort von `backend-media`.

---

## 2. Asynchrone Ereigniskommunikation (RabbitMQ Events & Socket.IO)

Asynchrone Events werden verwendet, sobald Folgeschritte im Hintergrund laufen dürfen und der HTTP-Request nicht blockieren soll.

- **RabbitMQ Pub/Sub (`publish` / `subscribe`):**
  - `backend-auth` publiziert `profile.*` / `user.*` Events → `backend-core` gleicht seine lokale Spieler-Tabelle ab.
  - `backend-core` und `backend-auth` publizieren `notification.send` / `termin.reminder` → `backend-email` rendert Mails und verschickt sie per SMTP bzw. WebPush.
  - `backend-core` (`SchedulingService`) publiziert `cron.hourly` und `cron.daily`.
  - `backend-gameservice` publiziert `gameserver.*` → `minecraft-proxy` aktualisiert dynamische Velocity-Serverlisten.
- **Socket.IO (Server → Browser):** Für Live-Updates an verbundene Clients senden `backend-core`, `backend-auth` und `backend-gameservice` Events über Socket.IO durch das Gateway (siehe [Socket-Kommunikation](/packages/sockets)).

---

## 3. Entscheidungsmatrix

| Kriterium | Synchron (HTTP / RPC) | Asynchron (RabbitMQ Event) |
|---|---|---|
| **Ergebnis sofort im HTTP-Response nötig?** | Ja (z. B. Beleg-Upload, Datei-URL) | Nein (z. B. E-Mail-Versand, Daten-Sync) |
| **Verhalten bei Ausfall des Zielservices** | Aufruf schlägt fehl | Nachricht verbleibt in der durable Queue |
| **Kopplung** | Aufrufer kennt Ziel-Client oder RPC-Route | Publisher kennt keine Empfänger |
| **Wiederverwendbare Verträge** | `@kc-fallum/backend-lib` Clients | `MESSAGE_BROKER_ROUTES` (`@kc-fallum/shared`) |
