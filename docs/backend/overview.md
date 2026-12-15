---
title: Übersicht
description: Übersicht aller Backend-Services, Aufgaben, Datenbanken und weiterführender Design-Vorgaben
sidebar_position: 1
---

# Backend: Übersicht

Das Backend besteht aus einem zustandslosen Gateway, fünf fachlichen Microservices sowie vier spezialisierten Workern (intern und am Cloudflare Edge). Alle Container-Services laufen intern auf Port `3000` innerhalb von `cloudflare_net`.

```mermaid
flowchart LR
    GW["backend-gateway (:3000)"] --> AUTH["backend-auth"]
    GW --> CORE["backend-core"]
    GW --> TRANS["backend-transaction"]
    GW --> MEDIA["backend-media"]
    GW --> SETTING["backend-setting"]
    GW --> GAME["backend-gameservice"]

    TRANS -->|HTTP Beleg-Upload| MEDIA
    CORE -->|RabbitMQ / HTTP| EMAIL["backend-email"]
    AUTH -->|RabbitMQ profile.*| CORE
    AUTH -->|HTTP Admin-Sync| QUICKMAIL["quickmail (Worker)"]
    RESEND["Resend Forge Webhooks"] --> PAYPAL["backend-paypal (Worker)"]
    RESEND --> QUICKMAIL
    PAYPAL -->|HTTP API-Key| GW
```

---

## Gateway

| Service | Datenbank | Aufgabe | Details |
|---|---|---|---|
| `backend-gateway` | *(keine)* | Zentraler Einstiegspunkt, HTTP-/WebSocket-Routing, Rate-Limiting, Security-Header und `x-service-secret`-Filter | [Gateway](./gateway/overview.md) |

---

## Fachliche Services (PostgreSQL 16 + TypeORM)

| Service | Datenbank | Aufgabe | Details |
|---|---|---|---|
| `backend-core` | `kegelclub` | Termine, Anwesenheiten/Absagen, Strafen, Strafenkatalog, Beiträge, Kasse und Google-Sheets-Abgleich | [Core](./core/overview.md) |
| `backend-transaction` | `transaction` | Kassenbuchungen (PayPal / N26), Beleg-Delegation an `backend-media` und Google-Sheets-Abgleich | [Transaction](./transaction/overview.mdx) |
| `backend-auth` | `auth` | OIDC-Provider, Passkeys/WebAuthn, Google OAuth, Magic-Link/OTP, API-Keys und Spieler-Stammdaten | [Auth](./auth/overview.md) |
| `backend-media` | `media` | Alben, Bilder/Videos, Avatare/Icons (Sharp-WebP), PDF-Dokumente und MinIO Presigned URLs | [Media](./media/overview.md) |
| `backend-setting` | `settings` | Globales Erscheinungsbild (`variables.css`), persönliche Benutzereinstellungen, WebPush-Abos und Benachrichtigungs-Routing | [Setting](./setting/overview.md) |

---

## Worker & Infrastruktur-Dienste

| Service | Laufzeit / DB | Aufgabe | Details |
|---|---|---|---|
| `backend-email` | Container *(keine DB)* | Asynchroner RabbitMQ-Consumer für E-Mails (React Email + Nodemailer) und Browser-WebPush sowie Countdown-GIFs | [Email](./email/overview.md) |
| `backend-gameservice` | Container (`kegelclub`) | Steuerung von Minecraft-Docker-Containern, Management-Protocol/RCON, BullMQ-Jobs und Restic-Backups | [Gameservice](./gameservice/overview.md) |
| `backend-paypal` | Cloudflare Worker *(keine DB)* | Automatische Zahlungszuordnung aus Resend-Inbound-PayPal-Mails über das Gateway (`kasse.kcfallum.de`) | [PayPal-Worker](./worker.md#backend-paypal) |
| `quickmail` | Cloudflare Worker (D1 + R2) | Webmail und Mail-Routing für `@kcfallum.de` (`mail.kcfallum.de`) | [QuickMail](./worker.md#quickmail) |

---

## Grundlagen & Design-Vorgaben

- [Schichtenmodell](./regeln/schichtenmodell.mdx) — Aufgaben und Aufbau von `DB`, `Entities`, `Routing` und `Services`
- [Aufbau von `index` & `app`](./regeln/index-und-app.mdx) — Trennung von Einstiegspunkt (`app.ts`), Bootstrap (`db.ts`) und Routen-Index (`index.routes.ts`)
- [Route- & Service-Klassen](./regeln/route-und-service.mdx) — Verbindliche Muster, Dependency Injection, Fehlerbehandlung und Sicherheit
- [Setup-Guide für neue Services](./setup-guide.md) — Neuen Microservice aus `backend-template` erstellen, testen und deployen
- [Kommunikation](./kommunikation.md) — Synchrone Aufrufe vs. asynchrone Ereigniskommunikation
