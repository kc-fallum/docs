---
title: Messages
description: Standardisierte Status- und Fehlermeldungen sowie asynchrone und RPC-Kommunikation über RabbitMQ
sidebar_position: 3
---

# Messages

Im Gesamtsystem gibt es zwei getrennte Nachrichten-Ebenen: standardisierte Benutzer-/Fehlermeldungen für HTTP-Antworten und die asynchrone Service-zu-Service-Kommunikation über RabbitMQ.

---

## 1. Standardisierte Status- und Fehlermeldungen

Alle Texte liegen zentral in `@kc-fallum/shared` (`messages.config.ts` und `validation-messages.config.ts`), damit Services keine unterschiedlichen Fehlertexte erfinden:

- **`successMessages`:** `HEALTH_CHECK`, `CREATED(resource)`, `UPDATED(resource)`, `DELETED(resource)`.
- **`errorMessages`:** Nach Bereichen gegliedert in `GENERAL` (`SERVER_ERROR`, `NOT_FOUND`, `ALREADY_EXISTS`, `FORBIDDEN`, `UNAUTHORIZED`, `VALIDATION_ERROR`, …), `AUTH`, `API_KEY`, `USER`, `TERMIN` und `RATE_LIMIT`.
- **`VALIDATION_MESSAGES`:** Deutsche Template-Funktionen für Eingabefehler (`REQUIRED`, `INVALID`, `MUST_CONTAIN`, `MIN_LENGTH`, `MAX_LENGTH`, `LENGTH_BETWEEN`, `MIN_VALUE`, `MAX_VALUE`, `POSITIVE`).

### Fehlerfluss vom Backend ins Frontend

```mermaid
flowchart LR
    Service["Backend Service / validate.*"] -->|"wirft Typed Error"| ErrorMW["errorHandler (@kc-fallum/backend-lib)"]
    ErrorMW -->|"JSON { message, field? }"| HttpClient["HttpClient.parse() (@kc-fallum/shared)"]
    HttpClient -->|"throw new Error(message)"| UI["UI-Handler / ModalForm"]
    UI -->|"NotificationHandler.error()"| Toast["&lt;notification-widget&gt;"]
```

`errorHandler` (`@kc-fallum/backend-lib`) bildet die typisierten Fehlerklassen aus `models/schemas/errors.ts` automatisch auf HTTP-Statuscodes ab (`stack` wird ausschließlich im Development-Modus mitgesendet):

| Fehlerklasse | HTTP-Status | Einsatz |
|---|---|---|
| `InvalidError` | `400` | Fachlich ungültige Anfrage oder Parameter |
| `NotFoundError` | `404` | Angeforderter Datensatz existiert nicht |
| `ConflictError` | `409` | Duplikat oder Zustandskonflikt |
| `ValidationError` / `MissingRequiredFieldError` | `422` | Schema- oder Pflichtfeldverletzung (auch aus `validate.*`) |
| `OperationFailedError` | `500` | Unerwarteter Verarbeitungsfehler |
| `HTTPError` | benutzerdefiniert | Explizit gesetzter Statuscode |

Im Frontend liest `HttpClient.parse()` bzw. `parseApiResponse()` bei `!res.ok` automatisch `errorJson.message` aus und wirft ein `Error` mit genau dieser Meldung.

---

## 2. Inter-Service-Messaging über RabbitMQ (`MessageBroker`)

Für entkoppelte Ereignisse und interne RPC-Aufrufe zwischen Backend-Services verwaltet `@kc-fallum/shared` in `config/message-broker.config.ts` alle gültigen Routing-Keys unter `MESSAGE_BROKER_ROUTES`.

### Definierte Routing-Keys (`MESSAGE_BROKER_ROUTES`)

| Kategorie | Routing-Keys | Richtung / Zweck |
|---|---|---|
| **Domain-Events (`events`)** | `profile.{created,updated,deleted,initialized}`, `user.{created,updated,deleted}` | Synchronisation von Spieler-/Benutzerdaten zwischen `backend-auth` und `backend-core` |
| **Benachrichtigungen (`events`)** | `notification.send`, `notification.dispatch`, `termin.reminder` | Asynchroner E-Mail- und Web-Push-Versand über `backend-email` |
| **Zeitpläne (`events`)** | `cron.hourly`, `cron.daily` | Periodische Hintergrundjobs |
| **Konfiguration (`events`)** | `appearance.updated` | Aktualisierung des Erscheinungsbilds aus `backend-setting` |
| **Gameserver (`events`)** | `gameserver.{starting,started,stopped,deleted,settingsUpdated,broadcast}` | Statusänderungen zwischen `backend-gameservice` und `minecraft-proxy` |
| **Interne RPCs (`rpc`)** | `media.getUrl`, `media.uploadAttachment` | Synchron wirkender Request/Reply-Abruf von Medien-URLs und Uploads über `backend-media` |

### Arbeitsweise des `MessageBroker` (`@kc-fallum/backend-lib`)

Der `MessageBroker` kapselt `amqplib` und arbeitet mit persistenten, benannten Point-to-Point-Queues (`assertQueue(routingKey, { durable: true })`, `{ persistent: true }`):

- **Verbindungsaufbau:** `connect()` verbindet sich automatisch mit bis zu `20` Versuchen im Abstand von `1.5 s`.
- **Pub/Sub (`publish` / `subscribe`):**
  - `publish(routingKey, data)` serialisiert die Nutzdaten als JSON in die Queue und protokolliert Fehler, ohne den aufrufenden HTTP-Request zum Absturz zu bringen.
  - `subscribe(routingKey, callback)` bestätigt erfolgreich verarbeitete Nachrichten per `ack`; schlägt der Callback fehl, verwirft der Broker die Nachricht ohne Endlos-Requeue (`nack(msg, false, false)`).
- **RPC (`rpcRequest` / `rpcRespond`):**
  - `rpcRequest(routingKey, data, timeoutMs = 10000)` erzeugt eine exklusive temporäre Reply-Queue, setzt eine UUID als `correlationId` und wartet bis zum Timeout auf die Antwort.
  - Antwortet der Empfänger (`rpcRespond`) mit `{ error }`, lehnt `rpcRequest` das Promise direkt mit dieser Fehlermeldung ab.
