---
title: Übersicht
description: Zustandsloser RabbitMQ-Versand-Worker für React-Email-Vorlagen, Nodemailer-SMTP, WebPush und Countdown-GIFs
sidebar_position: 1
---

# Email & Push Service (`backend-email`)

`backend-email` ist ein zustandsloser Versand-Worker ohne eigene Datenbank (Container `kcfallum-email`, intern Port `3000`, `NODE_OPTIONS=--max-old-space-size=64`). Er empfängt fertige Versandaufträge über RabbitMQ (`notification.send`), stellt einen eingeschränkten REST-Trigger (`POST /send`) für Standard-Benachrichtigungen bereit und generiert dynamische Countdown-GIFs für E-Mails (`GET /countdown`).

---

## RabbitMQ-Consumer (`src/broker/notification.consumer.ts`)

`initNotificationConsumer()` abonniert `MESSAGE_BROKER_ROUTES.events.notificationSend` (`notification.send`). Ist RabbitMQ beim Containerstart nicht erreichbar, läuft der HTTP-Server dennoch weiter; der Broker-Fehler wird lediglich protokolliert.

Unterstützt werden vier Nachrichtenformate (`NotificationSendMessage`):

| Typ | Payload-Form | Verarbeitung |
|---|---|---|
| Kategorie-E-Mail | `{ type: "email", to, category, data }` | Baut Titel und Text über `notificationConfig` (`birthday`, `termin`, `strafen`, `membership`) und versendet über `EmailService` als Vorlage `type: "message"`. |
| Direkte E-Mail | `{ type: "email", payload }` | Rendert Auth-/Systemvorlagen (`verification`, `magicLink`, `passwordReset`, `passwordChanged`, `apiKey`, `passkey`), `contact`, `message` oder rohes HTML (`custom`). |
| Kategorie-WebPush | `{ type: "push", subscription, category, data }` | Füllt `title` und `body` aus `notificationConfig` und sendet über `PushService` (sofern VAPID-Keys aktiv sind). |
| Direkter WebPush | `{ type: "push", subscription, payload }` | Sendet `{ title, body, url? }` direkt über `PushService`. |

---

## E-Mail-Rendering & SMTP-Versand (`src/services/email.service.ts`)

- **Drei React-Email-Basisvorlagen (`src/emails/`):**
  - `OtpEmail` (`optForm.tsx`) für `verification` und `passwordReset` (mit 6-stelligem Code und Aktionslink).
  - `ActionEmail` (`actionForm.tsx`) für `magicLink` sowie `message`-Aufträge mit `action`-Button.
  - `MessageEmail` (`messageForm.tsx`) für `passwordChanged`, `apiKey`, `passkey`, `contact` und reine Info-`message`-Aufträge.
- **Dynamisches Vereins-Branding:** Vor dem Rendern jeder Vorlage fragt `EmailService.sendEmail()` über `loadAppearanceConfig()` den aktuellen Vereinsnamen (`club`) und das Theme (`cssVariablesLight` / `cssVariablesDark`) von `SETTINGS_SERVER_URL` (`http://settings-service:3000`) ab.
- **Zustellung:** `react-email` rendert HTML- und `plainText`-Versionen; `nodemailer` versendet diese über die konfigurierte SMTP-Verbindung (`emailConfig`). Nachrichten vom Typ `"custom"` umgehen das Template-Rendering und senden `html` und `text` direkt.

---

## WebPush (`src/services/push.service.ts`)

- `pushService.initialize()` setzt beim Serverstart die VAPID-Zugangsdaten über `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` und `VAPID_SUBJECT`. Fehlt eine der drei Variablen, bleibt WebPush ohne Absturz deaktiviert (`isAvailable() === false`).
- `sendPush()` sendet mit einer Gültigkeitsdauer von `TTL: 3600` (1 Stunde). Meldet der Push-Endpunkt `HTTP 404` oder `410` zurück, wird das abgelaufene Abonnement protokolliert und mit `false` quittiert.

---

## HTTP-Endpunkte (`src/app.ts`)

- **`POST /send`:** Geschützt durch `authenticate` und `requirePermission("email", "send")` (ohne API-Key-Scope → reine API-Keys werden abgewiesen; erlaubt sind Benutzersessions und interne `x-service-secret`-Aufrufe). Das Zod-Schema `sendTriggeredEmailSchema` lässt ausschließlich `type: "message"` zu — sicherheitskritische Auth-Templates (`verification`, `magicLink`, `passwordReset`) sowie freies HTML (`custom`) sind über HTTP gesperrt.
- **`GET /countdown?date=<ISO>`:** Generiert mit `gifenc` und einem eingebauten 5×7-Bitmap-Font (`src/services/countdown.service.ts`) synchron ein transparentes `320 × 54`-GIF mit `60` Sekunden-Frames (`1 fps`, `TAGE : STD : MIN : SEK`) und `Cache-Control: no-cache, no-store, must-revalidate` für die Einbettung in Termin-E-Mails.
- **`GET /health`:** Status-Endpunkt (`{ status: "OK", service: "email", version }`).

---

## Konfiguration (Infisical / Compose-Environment)

| Variable | Zweck |
|---|---|
| `RABBITMQ_URL` | Verbindung zum Message Broker (`notification.send`) |
| `SETTINGS_SERVER_URL`, `AUTH_SERVER_URL` | Interne URLs für Appearance-Abruf und Session-/Auth-Prüfung (`http://settings-service:3000`) |
| `JWT_SECRET`, `SERVICE_SECRET` | Verifikation von JWT-Sessions und `x-service-secret` |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_SECURE`, `EMAIL_USER`, `EMAIL_PASS`, `SUPPORT_EMAIL` | SMTP-Zugangsdaten, Absender- und `replyTo`-Adresse |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | WebPush-VAPID-Schlüsselpaar und Kontakt-Mailto (Default in Compose: `mailto:support@kcfallum.de`) |
| `PORT`, `NODE_ENV`, `APP_VERSION` | Laufzeitmodus, Port (`3000` in Compose) und Versionsangabe im `/health`-Check |

*Hinweis:* `IMAP_HOST`, `IMAP_PORT`, `IMAP_SECURE`, `IMAP_USER` und `IMAP_PASSWORD` werden zwar in `src/config.ts` (`imapConnectionConfig`) und in `docker-compose.prod.yml` noch aufgeführt, im aktiven Code von `backend-email` aber nicht verwendet — eingehende Mails laufen über Resend Webhooks und die Cloudflare Workers (`quickmail` / `backend-paypal`).
