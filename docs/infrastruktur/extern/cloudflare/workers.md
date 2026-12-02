---
title: "Cloudflare: Workers"
description: Produktive Cloudflare Workers, Bindings, Konfiguration und lokaler Setup Guide
sidebar_position: 4
---

# Cloudflare: Workers

Dashboard: [Cloudflare Workers & Pages](https://dash.cloudflare.com/dadc69fbb36f841608accd4cc79b7629/workers-and-pages)

In Cloudflare laufen zwei produktive Workers unter der Account-Subdomain `justin-breulmann.workers.dev` (Compatibility Date `2025-06-01`, Flag `nodejs_compat`, Observability-Logs aktiviert). Beide laufen serverless am Edge außerhalb von `docker-compose.prod.yml`.

---

## 1. `kcfallum-paypal` (`backend/backend-paypal`)

Dashboard: [kcfallum-paypal](https://dash.cloudflare.com/dadc69fbb36f841608accd4cc79b7629/workers/services/view/kcfallum-paypal/production)

- **Custom Domain & Route:** `kasse.kcfallum.de` / `kasse.kcfallum.de/*`
- **Bindings:** Keine (zustandslos)
- **Trigger:** HTTP `fetch`-Handler (keine Cron- oder Email-Routing-Trigger)

### Aufgabe & Ablauf

1. Resend leitet eingehende E-Mails an `paypal@kcfallum.de` über den Webhook `email.received` an `https://kasse.kcfallum.de` weiter.
2. Der Worker prüft die Webhook-Signatur (`RESEND_WEBHOOK_SECRET`), lädt den E-Mail-Inhalt über die Resend-API und extrahiert Betrag sowie Zahler aus der PayPal-Benachrichtigungsmail.
3. Über `GATEWAY_URL` (`https://api.kcfallum.de`) gleicht der Worker mit `API_KEY` offene Strafen des passenden Spielers ab und verbucht die Zahlung als Kassen-Transaktion.
4. Schlägt die Zuordnung fehl, verschickt der Worker per SMTP eine Benachrichtigung an `PAYPAL_FALLBACK_EMAIL`.

### Konfiguration (`wrangler.jsonc`)

| Typ | Name | Wert / Zweck |
|---|---|---|
| Variable | `GATEWAY_URL` | `https://api.kcfallum.de` |
| Variable | `PAYPAL_FALLBACK_EMAIL` | Empfängeradresse für nicht zuordenbare Zahlungen |
| Variable | `SMTP_PORT` | `465` |
| Variable | `SMTP_USER` | `no-reply@kcfallum.de` |
| Secret | `API_KEY` | API-Key für Zugriffe auf das KCFallum-Gateway |
| Secret | `RESEND_API_KEY` | Zugriff auf die Resend-Receiving-API |
| Secret | `RESEND_WEBHOOK_SECRET` | Signaturprüfung eingehender Resend-Webhooks |
| Secret | `SMTP_HOST` | SMTP-Server für Fallback-Mails |
| Secret | `SMTP_PASS` | SMTP-Passwort |

---

## 2. `kcfallum-mail` (`backend/quickmail`)

Dashboard: [kcfallum-mail](https://dash.cloudflare.com/dadc69fbb36f841608accd4cc79b7629/workers/services/view/kcfallum-mail/production)

- **Custom Domain:** `mail.kcfallum.de`
- **Anwendung:** SvelteKit-2-Webmail und Mail-Routing-Dienst (auch direkt aus der Dashboard-Sidebar verlinkt)

### Aufgabe & Ablauf

1. Eingehende Mails an `support@kcfallum.de` und Vereins-Postfächer treffen über Resend per Webhook auf `/api/webhooks/resend` ein.
2. E-Mail-Metadaten, Ordner und Nutzerkonten liegen in Cloudflare **D1**, Dateianhänge im Cloudflare **R2**-Bucket.
3. Die Benutzer-Authentifizierung prüft Sessions gegen `AUTH_API_URL` (`https://api.kcfallum.de/api/v1/auth`); `backend-auth` synchronisiert Postfächer über die Admin-Endpunkte des Workers.

### Bindings

| Typ | Binding-Name | Ziel |
|---|---|---|
| D1 Database | `DB` | `quickmail` (`d2290fc5-6654-4ddf-8728-7eeffe78d369`, Migrationen unter `migrations/`) |
| R2 Bucket | `ATTACHMENTS` | `quickmail-attachments` |
| Static Assets | `ASSETS` | `.svelte-kit/cloudflare` |
| Email Service | `EMAIL` | `send_email` Binding (produktiver Versand läuft über `EMAIL_PROVIDER=resend`) |

### Konfiguration (`wrangler.jsonc`)

| Typ | Name | Wert / Zweck |
|---|---|---|
| Variable | `EMAIL_PROVIDER` | `resend` |
| Variable | `AUTH_API_URL` | `https://api.kcfallum.de/api/v1/auth` |
| Variable | `ADMIN_EMAIL` | `support@kcfallum.de` |
| Secret | `RESEND_API_KEY` | Versand und Abruf über Resend |
| Secret | `RESEND_WEBHOOK_SECRET` | Signaturprüfung eingehender Resend-Webhooks |

---

## 3. Setup Guide für Workers

### Voraussetzungen & Login

- Node.js (ab Version 20) und `npm`
- Wrangler-Anmeldung am Cloudflare-Account:

```bash
npx wrangler login
```

### Lokal starten

**`kcfallum-paypal` (`backend/backend-paypal`):**

1. Abhängigkeiten installieren (`npm install`).
2. Lokale Secrets in `backend/backend-paypal/.dev.vars` hinterlegen (nicht committen):

```ini
API_KEY=...
RESEND_API_KEY=...
RESEND_WEBHOOK_SECRET=...
SMTP_HOST=...
SMTP_PASS=...
```

3. Worker lokal starten:

```bash
npm run dev
```

Alternativ startet das Root-Compose-Profil `workers` beide Worker lokal zusammen mit den Backend-Containern (`kcfallum-paypal` auf Port `8787`, `kcfallum-mail` auf Port `8788`):

```bash
docker compose -f docker-compose.test.yml --profile workers up -d
```

**`kcfallum-mail` (`backend/quickmail`):**

1. Abhängigkeiten installieren (`npm install`).
2. Lokale D1-Migrationen ausführen und im lokalen Worker-Modus starten:

```bash
npm run db:migrate:local
npm run preview
```

### Secrets produktiv setzen & Deployen

Secrets werden **niemals** in `wrangler.jsonc` eingetragen, sondern einzeln über Wrangler hochgeladen:

```bash
npx wrangler secret put <SECRET_NAME>
```

**Deployment `kcfallum-paypal`:**

```bash
cd backend/backend-paypal
npm run typecheck
npm run deploy
```

**Deployment `kcfallum-mail`:**

```bash
cd backend/quickmail
npm run db:migrate:remote
npm run check
npm run build
npx wrangler deploy
```
