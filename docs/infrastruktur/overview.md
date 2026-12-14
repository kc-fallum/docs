---
title: Übersicht
description: Überblick über externe Dienstleister und die interne Infrastruktur von KC Fallum
sidebar_position: 1
---

# Infrastruktur

Die produktive Umgebung von KC Fallum läuft **Active-Active** über zwei zustandslose Anwendungs-Nodes (`deploy` als Heimserver unter Debian 13 und `fallback` als Cloud-Fallback-Node) mit image-basierten Docker-Containern. Eingehender Web-Traffic erreicht beide Nodes über den gemeinsamen Cloudflare Tunnel `kcfallum_PROD`; heimgebundene Dienste (`game.kcfallum.de`, `status.kcfallum.de`) laufen dediziert über `kcfallum_HOME` auf `deploy`. Persistente Daten liegen vollständig in DSGVO-konformen EU-Cloud-Diensten (**Neon PostgreSQL**, **Upstash Redis**, **Cloudflare R2**), während alle Secrets zentral über **Infisical** direkt in den Arbeitsspeicher geladen werden.

```mermaid
flowchart LR
    Browser([Browser]) -->|HTTPS / WSS| CF["Cloudflare Edge<br/>DNS · Proxy · Workers"]
    CF -->|kcfallum_PROD Active-Active| Home["Heimserver deploy<br/>Docker Compose + MinIO (Restic)"]
    CF -->|kcfallum_PROD Active-Active| Fallback["Fallback-Server<br/>Stateless Docker Compose"]
    CF -->|kcfallum_HOME| Home
    CF -->|Workers| EdgeWorkers["kcfallum-paypal & kcfallum-mail"]

    Home --> Neon["Neon PostgreSQL<br/>AWS Frankfurt (eu-central-1)"]
    Fallback --> Neon
    Home --> Upstash["Upstash Redis<br/>AWS Frankfurt (eu-central-1)"]
    Fallback --> Upstash
    Home --> R2["Cloudflare R2 (EU)<br/>Bucket kcfallum-media"]
    Fallback --> R2

    MC([Minecraft Clients]) -->|"TCP 25565 · UDP 19132/19133/24454"| OCI["Oracle VPS KCFallum<br/>92.5.52.126 (1 GB RAM)"]
    OCI -->|"Tailscale (100.100.250.80 -> 100.104.31.34)"| Home

    Resend["Resend Forge"] <-->|Webhooks & API| EdgeWorkers
    Infisical["Infisical"] -->|Secrets im RAM| Home
    Infisical -->|Secrets im RAM| Fallback
    GitHub["GitHub (Repos, GHCR, Packages)"] -->|Lokale Runner| Home
```

## Externe Infrastruktur

Alle ausgelagerten Dienste sind mit ihrem jeweiligen Dashboard verlinkt:

| Dienst | Aufgabe | Dokumentation | Dashboard |
|---|---|---|---|
| **Cloudflare** | DNS für `kcfallum.de`, Proxy/TLS, Zero-Trust-Tunnel (`kcfallum_PROD` & `kcfallum_HOME`), **R2 Objektspeicher (EU)** und Edge-Workers | [General](./extern/cloudflare/general.md) · [Tunnel](./extern/cloudflare/tunnel.md) · [DNS](./extern/cloudflare/dns.md) · [Workers](./extern/cloudflare/workers.md) | [Cloudflare Dashboard](https://dash.cloudflare.com/dadc69fbb36f841608accd4cc79b7629/kcfallum.de) · [R2 Storage](https://dash.cloudflare.com/dadc69fbb36f841608accd4cc79b7629/r2/overview) |
| **Neon PostgreSQL** | Verwaltete PostgreSQL-Datenbank (AWS Frankfurt `eu-central-1`) für die 5 Service-Datenbanken (`auth`, `kegelclub`, `media`, `settings`, `transaction`) mit TLS (`DB_SSL=true`) | [Daten & Speicher](./intern/daten.md) | [Neon Console (`KCFallum`)](https://console.neon.tech/app/projects/young-brook-59424062) |
| **Upstash Redis** | Verwalteter Redis-Cache (`kcfallum-cache`, AWS Frankfurt `eu-central-1`, TLS `rediss://`) für geteilte Sessions und Caches zwischen `deploy` und `fallback` | [Daten & Speicher](./intern/daten.md) | [Upstash Console](https://console.upstash.com/) |
| **Resend** | E-Mail-Empfang über Resend Forge, Inbound-Webhooks an Worker und Versand für QuickMail | [Resend](./extern/resend.md) | [Resend Dashboard](https://resend.com/emails) |
| **Oracle Cloud (OCI)** | `VM.Standard.E2.1.Micro` (1 OCPU, 1 GB RAM) zur reinen TCP/UDP-Weiterleitung der Gaming-Ports | [Oracle Cloud (OCI)](./extern/oracle.md) | [OCI Compute](https://cloud.oracle.com/compute/instances?region=eu-frankfurt-1) |
| **IONOS** | Domain-Registrar für `kcfallum.de`, Nameserver-Delegation an Cloudflare und Postfach `no-reply@kcfallum.de` | [IONOS](./extern/ionos.md) | [IONOS Control Center](https://mein.ionos.de/domain/details/kcfallum.de) |
| **Infisical** | Zentrale Verwaltung aller Secrets und Konfigurationen über Environments hinweg | [Infisical](./extern/infisical.md) | [Infisical Projekt](https://app.infisical.com/organizations/d1a81b4c-8493-4263-8793-5cfb53d43df7/projects/secret-management/2149aa82-4f00-4284-a477-b52e6d0534e9/overview) |
| **Tailscale** | Privates WireGuard-Netz zwischen Heimserver `deploy`, `fallback` und Oracle-VPS `kcfallum` | [Tailscale](./intern/tailscale.md) | [Tailscale Machines](https://console.tailscale.com/admin/machines) |
| **Google** | Google OAuth für die Anmeldung sowie Google-Sheets-Abgleich für Termine, Strafen und Buchungen | [Google & GitHub](./extern/weitere-dienste.md) | [Google Cloud Console](https://console.cloud.google.com/) |
| **GitHub** | Source & Version Control, GitHub Packages (`@kc-fallum/*` & Maven), GHCR-Images und CI/CD über lokale Runner | [Google & GitHub](./extern/weitere-dienste.md) | [GitHub Organization](https://github.com/kc-fallum) |

## Interne Infrastruktur (Heimserver `deploy` & `fallback`)

| Bereich | Dienste | Dokumentation | Aufgabe & Zugriff |
|---|---|---|---|
| **Docker (Image-basiert)** | `docker-compose.prod.yml` & `docker-compose.fallback.yml` | [Docker & Container](./intern/docker.md) | Startet alle Frontend-, Backend-, Gateway- und Minecraft-Container aus `ghcr.io/kc-fallum/*` |
| **Daten & Messaging** | Neon PostgreSQL, Upstash Redis, Cloudflare R2, RabbitMQ 3, lokales MinIO (nur Restic) | [Daten & Speicher](./intern/daten.md) | Geteilte Cloud-Datenhaltung, lokaler AMQP-Message-Broker (`kcfallum-mq`) sowie lokaler MinIO-Speicher für Minecraft-Restic-Backups |
| **Monitoring** | Beszel Hub + `beszel-agent` (auf `deploy` & `fallback`) | [Monitoring (Beszel)](./intern/monitoring.md) | Host- und Container-Metriken beider Server über OIDC auf [status.kcfallum.de](https://status.kcfallum.de/) |
| **Vernetzung** | Tailscale (`deploy`, `100.104.31.34`) | [Tailscale](./intern/tailscale.md) | Verschlüsselte Verbindung zum Oracle-VPS und administrativer SSH-Zugriff über `taild13247.ts.net` |
