---
title: Resend
description: E-Mail-Empfang über Resend Forge, Inbound-Webhooks, API-Keys und Versand für QuickMail
sidebar_position: 2
---

# Resend

Dashboards: [Resend Emails](https://resend.com/emails) · [Domain `kcfallum.de`](https://resend.com/domains/fae35da0-22a1-4c51-8983-689a37c065da) · [Webhooks](https://resend.com/webhooks) · [API Keys](https://resend.com/api-keys)

Resend übernimmt den E-Mail-Empfang für `@kcfallum.de` über **Resend Forge**, stellt eingehende Nachrichten per signiertem Webhook an die Cloudflare Workers `kcfallum-paypal` und `kcfallum-mail` zu und dient als Versand-Provider für QuickMail (`EMAIL_PROVIDER=resend`).

> [!NOTE]
> Interne Transaktions- und Benachrichtigungs-Mails aus `backend-email` laufen über Nodemailer SMTP (`EMAIL_HOST` / `no-reply@kcfallum.de`), nicht direkt über den Resend-Client.

## Domain-Konfiguration (`kcfallum.de`)

| Eigenschaft | Wert |
|---|---|
| **Domain** | `kcfallum.de` |
| **Status** | `Verified` |
| **DNS-Provider** | Cloudflare |
| **Region** | Ireland (`eu-west-1`) |
| **Resend Forge** | `Ready` (Sending & Receiving aktiviert, TLS: `Opportunistic`) |

### Verifizierte DNS-Records

Die Einträge sind vollständig in [Cloudflare: DNS](./cloudflare/dns.md) hinterlegt:

| Typ | Name | Ziel / Inhalt | Priorität | Aufgabe |
|---|---|---|---|---|
| `TXT` | `resend._domainkey` | RSA DKIM Public Key | — | DKIM-Signaturprüfung |
| `MX` | `send` | `feedback-smtp.eu-west-1.amazonses.com` | `10` | Return-Path / Bounce-Handling |
| `TXT` | `send` | `v=spf1 include:amazonses.com ~all` | — | SPF-Autorisierung für Versand |
| `CNAME` | `email` | `send.forge.rmta.net` | — | Resend-Forge-Versanddomain |
| `MX` | `@` | `receive-euw1.forge.rmta.net` | `9` | Eingehende E-Mails an Resend Forge |

## Webhooks

Beide produktiven Webhooks sind aktiviert und liefern HTTP `200`:

| Ziel-URL | Abonnierte Events | Zweck |
|---|---|---|
| `https://kasse.kcfallum.de` | `email.received` | Triggert den Worker `kcfallum-paypal` bei PayPal-Zahlungsmails an `paypal@kcfallum.de` |
| `https://mail.kcfallum.de/api/webhooks/resend` | 19 Events (u. a. `email.received`, `contact.*`, `domain.updated`) | Stellt eingehende Mails (u. a. `support@kcfallum.de`) im Worker `kcfallum-mail` zu |

## API-Keys

| Name | Berechtigung | Verwendet von |
|---|---|---|
| `PAYPAL` | `Full access` | `kcfallum-paypal` zum Abruf eingehender Mail-Inhalte über `api.resend.com/emails/receiving/{id}` |
| `Quickmail` | `Full access` | `kcfallum-mail` für Empfang und Versand über die Resend-API |

## Plan & Limits (`Free`)

- **Transactional:** `3.000` E-Mails pro Monat, `100` pro Tag, Rate Limit `10 req/s`.
- **Domains:** `1 / 3` genutzt (`kcfallum.de`).
- **Templates & Inboxes:** Keine Resend-Templates oder Resend-Inboxes angelegt; die Postfach-Verwaltung liegt vollständig in `quickmail`.
