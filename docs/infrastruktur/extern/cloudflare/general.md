---
title: "Cloudflare: General"
description: Zonen-Einstellungen, Aufgaben und deaktivierte Features von Cloudflare für kcfallum.de
sidebar_position: 1
---

# Cloudflare: General

Dashboard: [Cloudflare Zone Overview (`kcfallum.de`)](https://dash.cloudflare.com/dadc69fbb36f841608accd4cc79b7629/kcfallum.de)

Cloudflare bildet den öffentlichen Netzwerkrand für alle Web-Dienste von KC Fallum. Da `kcfallum.de` bei IONOS registriert ist (`.de`-Domains unterstützt Cloudflare nicht als Registrar), sind dort die Cloudflare-Nameserver als autoritativ eingetragen.

## Zonen-Eckdaten

| Eigenschaft | Wert |
|---|---|
| **Domain** | `kcfallum.de` |
| **Plan** | Free Website (`$0`) |
| **DNS-Setup** | `Full` |
| **Zone ID** | `6bc60d89d5f6f4947eddeab02912089a` |
| **Account ID** | `dadc69fbb36f841608accd4cc79b7629` |
| **Cloudflare Nameserver** | `paris.ns.cloudflare.com`, `yoxall.ns.cloudflare.com` |
| **Registrar** | IONOS |

## Aufgaben in KC Fallum

- **Autoritatives DNS:** Verwaltet alle Subdomains, E-Mail-Records und den direkten `A`-Eintrag für den Gaming-Einstieg.
- **TLS & Reverse Proxy:** Terminiert HTTPS am Edge und schützt die Web-Endpunkte ohne direkte IP-Freigabe des Heimanschlusses.
- **Zero-Trust-Tunnel:** Leitet Web-Traffic über `cloudflared` direkt in das interne Docker-Netzwerk auf dem Heimserver `deploy`, sodass am Heimrouter keine HTTP/HTTPS-Ports (80/443) geöffnet werden müssen.
- **Edge-Workers:** Betreibt die beiden serverlosen Dienste `kcfallum-paypal` (`kasse.kcfallum.de`) und `kcfallum-mail` (`mail.kcfallum.de`).

## Bewusst nicht genutzte Features

- **Cloudflare Email Routing:** Deaktiviert. Eingehende E-Mails laufen direkt per `MX`-Record über Resend Forge (`receive-euw1.forge.rmta.net`) und werden von Resend per Webhook an die beiden Worker zugestellt.
- **Cloudflare Load Balancing:** Nicht aktiviert. Produktiver Traffic läuft über den einzelnen Tunnel `kcfallum_PROD` auf dem Heimserver `deploy`.
- **DNSSEC:** Deaktiviert.
- **Cloudflare Access:** Account-weit deaktiviert; die Authentifizierung der Web-Anwendungen übernimmt `backend-auth` (OIDC / Passkeys / JWT).
