---
title: Socket-Kommunikation
description: Typisiertes Socket.IO-Protokoll, Gateway-Routing, Handshake-Auth und Frontend-Socket-Clients
sidebar_position: 8
---

# Socket-Kommunikation

Echtzeit-Ereignisse zwischen Backend und Browser laufen über **Socket.IO**, ein gemeinsames typisiertes Protokoll in `@kc-fallum/shared` und dynamisches Routing im `backend-gateway`.

---

## 1. Typisiertes Protokoll (`@kc-fallum/shared/socket`)

Alle Kanäle und Events liegen zentral in `socket/socket.types.ts`:

- **Kanäle (`SubscriptionType`):** `auth`, `domain`, `stats`, `console`.
- **Client → Server (`ClientToServerEvents`):** `subscribe(payload, ack?)` und `unsubscribe(payload)`.
- **Server → Client (`ServerToClientEvents` / `SocketEvent`):**
  - **Auth:** `EMAIL_VERIFIED`, `MAGIC_LINK_VERIFIED`
  - **Core-Domäne:** `STRAFE_CREATED`, `STRAFE_UPDATED`, `STRAFE_DELETED`, `TERMIN_CLOSED`, `KATALOG_CREATED`, `KATALOG_UPDATED`, `KATALOG_DELETED`
  - **Gameserver:** `GAMESERVER_STATS`, `GAMESERVER_CONSOLE`

---

## 2. Gateway-Routing (`backend-gateway`)

Alle Socket.IO-Verbindungen (HTTP-Polling und WebSocket-Upgrade auf `/socket.io`) gehen an `SERVER_BASE_URL` (`https://api.kcfallum.de`). Das Gateway routet jede Verbindung anhand der Anfrage-Parameter an den zuständigen Backend-Service:

```mermaid
flowchart LR
    Client["Browser (Socket.IO Client)"] -->|"/socket.io"| GW["backend-gateway"]
    GW -->|"query: requestId / /ws/auth"| Auth["backend-auth"]
    GW -->|"query: targetId / gameserver"| Game["backend-gameservice"]
    GW -->|"Standard (ohne Ziel-Query)"| Core["backend-core"]
```

---

## 3. Backend-Handshake (`createSocketAuthMiddleware`)

`createSocketAuthMiddleware` (`@kc-fallum/backend-lib`) prüft beim Verbindungsaufbau optional vorhandene Credentials aus:

1. Cookie `auth_token` im Handshake-Header
2. `Authorization: Bearer <token>`
3. `socket.handshake.auth.token`

Anschließend setzt die Middleware `socket.data.user` sowie `socket.data.isAuthenticated` (`true`/`false`) und ruft **immer `next()`** auf. Eine unauthentifizierte Verbindung wird beim Handshake bewusst nicht abgewiesen, damit anonyme Login-Flows (z. B. Magic-Link- oder E-Mail-Bestätigung per `requestId`) verbinden können; geschützte Kanäle prüfen `socket.data.isAuthenticated` und Berechtigungen erst beim `subscribe`-Event.

---

## 4. Frontend-Socket-Clients (`@kc-fallum/frontend-lib`)

Alle Frontend-Sockets verbinden mit `{ withCredentials: true, transports: ["websocket", "polling"] }`, sodass das `auth_token`-Cookie automatisch mitgesendet wird. Bei einem Reconnect feuert `"connect"` erneut und erneuert die Subscriptions automatisch.

| Client / Service | Kanal (`SubscriptionType`) | Query-Parameter | Verhalten |
|---|---|---|---|
| `socketService` | `domain` | *(Standard → `core`)* | Singleton mit Reference-Counting: verbindet beim ersten `subscribe(cb)` und trennt automatisch, sobald der letzte Listener abgemeldet wird. |
| `new AuthSocketService(requestId)` | `auth` | `requestId` | Einmal-Verbindung für Magic-Link-/E-Mail-Bestätigung; trennt sich nach Empfang von `EMAIL_VERIFIED` oder `MAGIC_LINK_VERIFIED` selbst. |
| `consoleClient` | `console` | `targetId` | Streamt Live-Logs (`GAMESERVER_CONSOLE`); RCON-Befehle gehen separat per HTTP `POST /:id/console`. |
| `serverClient.subscribeToStats(id, cb)` | `stats` | `targetId` | Lädt initialen Snapshot per HTTP (`getStats(id)`), abonniert danach `GAMESERVER_STATS` und liefert eine Unsubscribe-Funktion zurück. |
