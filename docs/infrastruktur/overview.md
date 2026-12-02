---
title: Übersicht
description: Überblick über externe Dienstleister und die interne Infrastruktur von KC Fallum
sidebar_position: 1
---

# Infrastruktur

Die produktive Umgebung von KC Fallum läuft **zu Hause** auf dem Heimserver `deploy` (Debian 13) mit image-basierten Docker-Containern. Eingehender Web-Traffic erreicht den Heimserver über den Cloudflare Tunnel, Gaming-Traffic über einen schlanken Oracle-VPS (`1 GB RAM`) und Tailscale. Alle Secrets und Umgebungsvariablen liegen zentral in Infisical – auf dem Server werden keine `.env`-Dateien gepflegt.

```mermaid
flowchart LR
    Browser([Browser]) -->|HTTPS / WSS| CF["Cloudflare Edge<br/>DNS · Proxy · Workers"]
    CF -->|kcfallum_PROD Tunnel| Home["Heimserver deploy<br/>Docker Compose"]
    CF -->|Workers| EdgeWorkers["kcfallum-paypal & kcfallum-mail"]

    MC([Minecraft Clients]) -->|"TCP 25565 · UDP 19132/19133/24454"| OCI["Oracle VPS KCFallum<br/>92.5.52.126 (1 GB RAM)"]
    OCI -->|"Tailscale (100.100.250.80 -> 100.104.31.34)"| Home

    Resend["Resend Forge"] <-->|Webhooks & API| EdgeWorkers
    Infisical["Infisical"] -->|Secrets im RAM| Home
    GitHub["GitHub (Repos, GHCR, Packages)"] -->|Lokale Runner| Home
```

## Externe Infrastruktur

Alle ausgelagerten Dienste sind mit ihrem jeweiligen Dashboard verlinkt:

| Dienst | Aufgabe | Dokumentation | Dashboard |
|---|---|---|---|
| **Cloudflare** | DNS für `kcfallum.de`, Proxy/TLS, Zero-Trust-Tunnel und Edge-Workers | [General](./extern/cloudflare/general.md) · [Tunnel](./extern/cloudflare/tunnel.md) · [DNS](./extern/cloudflare/dns.md) · [Workers](./extern/cloudflare/workers.md) | [Cloudflare Dashboard](https://dash.cloudflare.com/dadc69fbb36f841608accd4cc79b7629/kcfallum.de) |
| **Resend** | E-Mail-Empfang über Resend Forge, Inbound-Webhooks an Worker und Versand für QuickMail | [Resend](./extern/resend.md) | [Resend Dashboard](https://resend.com/emails) |
| **Oracle Cloud (OCI)** | `VM.Standard.E2.1.Micro` (1 OCPU, 1 GB RAM) zur reinen TCP/UDP-Weiterleitung der Gaming-Ports | [Oracle Cloud (OCI)](./extern/oracle.md) | [OCI Compute](https://cloud.oracle.com/compute/instances?region=eu-frankfurt-1) |
| **IONOS** | Domain-Registrar für `kcfallum.de`, Nameserver-Delegation an Cloudflare und Postfach `no-reply@kcfallum.de` | [IONOS](./extern/ionos.md) | [IONOS Control Center](https://mein.ionos.de/domain/details/kcfallum.de) |
| **Infisical** | Zentrale Verwaltung aller Secrets und Konfigurationen über Environments hinweg | [Infisical](./extern/infisical.md) | [Infisical Projekt](https://app.infisical.com/organizations/d1a81b4c-8493-4263-8793-5cfb53d43df7/projects/secret-management/2149aa82-4f00-4284-a477-b52e6d0534e9/overview) |
| **Tailscale** | Privates WireGuard-Netz zwischen Heimserver `deploy` und Oracle-VPS `kcfallum` | [Tailscale](./intern/tailscale.md) | [Tailscale Machines](https://console.tailscale.com/admin/machines) |
| **Google** | Google OAuth für die Anmeldung sowie Google-Sheets-Abgleich für Termine, Strafen und Buchungen | [Google & GitHub](./extern/weitere-dienste.md) | [Google Cloud Console](https://console.cloud.google.com/) |
| **GitHub** | Source & Version Control, GitHub Packages (`@kc-fallum/*`), GHCR-Images und CI/CD über lokale Runner | [Google & GitHub](./extern/weitere-dienste.md) | [GitHub Organization](https://github.com/kc-fallum) |

## Interne Infrastruktur (Heimserver `deploy`)

| Bereich | Dienste | Dokumentation | Aufgabe & Zugriff |
|---|---|---|---|
| **Docker (Image-basiert)** | `docker-compose.prod.yml` | [Docker & Container](./intern/docker.md) | Startet alle Frontend-, Backend-, Gateway- und Minecraft-Container aus `ghcr.io/kc-fallum/*` |
| **Docker-Daten** | PostgreSQL 16, `postgres-backup`, Redis 7, RabbitMQ 3, MinIO | [Docker-Daten & Speicher](./intern/daten.md) | Relationale DBs inkl. täglichem Backup, Session-/API-Key-Cache, AMQP-Messaging sowie S3-Objektspeicher (`media.kcfallum.de` / `storage.kcfallum.de`) |
| **Monitoring** | Beszel + `beszel-agent` | [Monitoring (Beszel)](./intern/monitoring.md) | Host- und Container-Metriken über OIDC auf [status.kcfallum.de](https://status.kcfallum.de/) |
| **Vernetzung** | Tailscale (`deploy`, `100.104.31.34`) | [Tailscale](./intern/tailscale.md) | Verschlüsselte Verbindung zum Oracle-VPS und administrativer SSH-Zugriff über `taild13247.ts.net` |
