---
title: "Cloudflare: DNS"
description: Vollständige Übersicht der 30 DNS-Einträge für kcfallum.de
sidebar_position: 3
---

# Cloudflare: DNS

Dashboard: [Cloudflare DNS Records (`kcfallum.de`)](https://dash.cloudflare.com/dadc69fbb36f841608accd4cc79b7629/kcfallum.de/dns/records)

Bei IONOS sind die Cloudflare-Nameserver (`paris.ns.cloudflare.com`, `yoxall.ns.cloudflare.com`) eingetragen; die IONOS-DNS-Verwaltung ist damit inaktiv. Sämtliche 30 DNS-Einträge der Zone `kcfallum.de` liegen in Cloudflare.

## Produktion (`kcfallum_PROD`)

Alle zehn produktiven Web-Subdomains zeigen als geproxte Tunnel-`CNAME`-Records auf `kcfallum_PROD` (`a058c854-f8bb-4515-a144-6f45310a5436`):

| Typ | Name | Ziel | Proxy | TTL | Zweck |
|---|---|---|---|---|---|
| `CNAME` | `kcfallum.de` | `kcfallum_PROD` | Proxied | Auto | Mitglieder-Portal (Root-Domain per CNAME Flattening) |
| `CNAME` | `www.kcfallum.de` | `kcfallum_PROD` | Proxied | Auto | Mitglieder-Portal (`www`) |
| `CNAME` | `api.kcfallum.de` | `kcfallum_PROD` | Proxied | Auto | API-Gateway |
| `CNAME` | `auth.kcfallum.de` | `kcfallum_PROD` | Proxied | Auto | SSO-Portal |
| `CNAME` | `dashboard.kcfallum.de` | `kcfallum_PROD` | Proxied | Auto | Administrations-Dashboard |
| `CNAME` | `galerie.kcfallum.de` | `kcfallum_PROD` | Proxied | Auto | Galerie-Frontend |
| `CNAME` | `game.kcfallum.de` | `kcfallum_PROD` | Proxied | Auto | Gameserver-Frontend |
| `CNAME` | `media.kcfallum.de` | `kcfallum_PROD` | Proxied | Auto | MinIO S3-API |
| `CNAME` | `storage.kcfallum.de` | `kcfallum_PROD` | Proxied | Auto | MinIO Web-Console |
| `CNAME` | `status.kcfallum.de` | `kcfallum_PROD` | Proxied | Auto | Beszel Statusseite *(Hinweis: wird automatisch angelegt, sobald die Public-Hostname-Route `status.kcfallum.de` → `http://beszel:8090` in `kcfallum_PROD` konfiguriert ist; ohne Route liefert DNS `NXDOMAIN`)* |

## Staging (`kcfallum_STAGING`)

Sechs Staging-Subdomains verweisen auf `kcfallum_STAGING` (`2ea147c4-fae5-48c2-b839-a9f7d534ae8a`):

| Typ | Name | Ziel | Proxy | TTL |
|---|---|---|---|---|
| `CNAME` | `staging.kcfallum.de` | `kcfallum_STAGING` | Proxied | Auto |
| `CNAME` | `api-staging.kcfallum.de` | `kcfallum_STAGING` | Proxied | Auto |
| `CNAME` | `auth-staging.kcfallum.de` | `kcfallum_STAGING` | Proxied | Auto |
| `CNAME` | `dashboard-staging.kcfallum.de` | `kcfallum_STAGING` | Proxied | Auto |
| `CNAME` | `game-staging.kcfallum.de` | `kcfallum_STAGING` | Proxied | Auto |
| `CNAME` | `status-staging.kcfallum.de` | `kcfallum_STAGING` | Proxied | Auto |

*(Hinweis: Für die Tunnel-Routen `docs.kcfallum.de`, `docs-staging.kcfallum.de`, `galerie-staging.kcfallum.de` und `media-staging.kcfallum.de` existiert aktuell kein DNS-Eintrag.)*

## Cloudflare Workers (Custom Domains)

| Typ | Name | Ziel | Proxy | TTL | Zweck |
|---|---|---|---|---|---|
| `Worker (AAAA)` | `kasse.kcfallum.de` | Worker `kcfallum-paypal` | Proxied | Auto | PayPal-Webhook-Worker |
| `Worker (AAAA)` | `mail.kcfallum.de` | Worker `kcfallum-mail` | Proxied | Auto | QuickMail-Webmail & Webhook-Worker |

## Gaming-Zugang (Oracle VPS)

| Typ | Name | Inhalt | Proxy | TTL | Zweck |
|---|---|---|---|---|---|
| `A` | `play.kcfallum.de` | `92.5.52.126` | DNS only | Auto | Öffentliche IPv4 der OCI-Instanz `KCFallum` |

> [!IMPORTANT]
> `play.kcfallum.de` muss zwingend auf **DNS only** stehen. Der Cloudflare-Proxy leitet im Free Plan nur HTTP/HTTPS-Traffic weiter – Minecraft benötigt direkte Verbindungen auf `TCP 25565` sowie `UDP 19132`, `19133` und `24454`.

## Weiterleitungen (Redirect Rules)

| Typ | Name | Inhalt | Proxy | TTL | Zweck |
|---|---|---|---|---|---|
| `CNAME` | `paypal.kcfallum.de` | `kcfallum.de` | Proxied | Auto | Ziel für Cloudflare-Redirect-Rule `paypal-redirect` |
| `CNAME` | `tabelle.kcfallum.de` | `kcfallum.de` | Proxied | Auto | Weiterleitung auf das Vereins-Google-Sheet |

## E-Mail (Resend Forge, SPF, DKIM, DMARC)

Alle E-Mail-Records stehen auf **DNS only**:

| Typ | Name | Inhalt | Priorität | TTL | Zweck |
|---|---|---|---|---|---|
| `MX` | `kcfallum.de` | `receive-euw1.forge.rmta.net` | `9` | 1 hr | Eingehende Mails an Resend Forge |
| `CNAME` | `email.kcfallum.de` | `send.forge.rmta.net` | — | 1 hr | Resend-Forge-Versanddomain |
| `MX` | `send.kcfallum.de` | `feedback-smtp.eu-west-1.amazonses.com` | `10` | Auto | Return-Path / Bounce-Handling (SES) |
| `TXT` | `send.kcfallum.de` | `v=spf1 include:amazonses.com ~all` | — | Auto | SPF-Eintrag für Resend-Versand |
| `TXT` | `resend._domainkey.kcfallum.de` | `p=MIGf...IDAQAB` *(DKIM Public Key)* | — | Auto | DKIM-Signaturprüfung |
| `TXT` | `_dmarc.kcfallum.de` | `v=DMARC1; p=none;` | — | Auto | DMARC-Policy |

## IONOS-Bestandseinträge

| Typ | Name | Inhalt | Proxy | TTL | Zweck |
|---|---|---|---|---|---|
| `TXT` | `kcfallum.de` | `v=spf1 include:_spf-eu.ionos.com ~all` | DNS only | Auto | SPF-Autorisierung für das IONOS-Postfach `no-reply@kcfallum.de` |
| `CNAME` | `autodiscover.kcfallum.de` | `adsredir.ionos.info` | Proxied | Auto | IONOS Autodiscover-Altlast |
| `CNAME` | `_domainconnect.kcfallum.de` | `_domainconnect.ionos.com` | Proxied | Auto | IONOS Domain-Connect-Altlast |
