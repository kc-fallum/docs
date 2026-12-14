---
title: Übersicht
description: Überblick über externe Dienstleister und die interne Infrastruktur von KC Fallum
sidebar_position: 1
---

# Infrastruktur

Die produktive Umgebung von KC Fallum läuft **Active-Active** über zwei Anwendungs-Nodes (`deploy` als Heimserver unter Debian 13 und `fallback` als Cloud-Fallback-Node) sowie den **Oracle-VPS `kcfallum`** (`100.100.250.80`) als zentralen **Daten-Primary** und Minecraft-Relay. Eingehender Web-Traffic erreicht `deploy` und `fallback` über den gemeinsamen Cloudflare Tunnel `kcfallum_PROD`; heimgebundene Dienste (`game.kcfallum.de`, `status.kcfallum.de`) laufen dediziert über `kcfallum_HOME` auf `deploy`. **PostgreSQL 16** (alle 5 Service-Datenbanken) und **MinIO** (`kcfallum-media`) laufen als Single Source of Truth auf dem Oracle VPS und sind ausschließlich über Tailscale erreichbar; `deploy` zieht eine laufende **Read-Only-Replikation** (PostgreSQL Hot Standby + 15-Minuten-MinIO-Mirror) sowie tägliche komprimierte Backups. Der Cache läuft weiterhin über **Upstash Redis**, und alle Secrets werden zentral über **Infisical Cloud** direkt in den Arbeitsspeicher geladen.

```mermaid
flowchart LR
    Browser([Browser]) -->|HTTPS / WSS| CF["Cloudflare Edge<br/>DNS · Proxy · Workers"]
    CF -->|kcfallum_PROD Active-Active| Home["Heimserver deploy<br/>Docker Compose + RO-Replica + Backups"]
    CF -->|kcfallum_PROD Active-Active| Fallback["Fallback-Server<br/>Stateless Docker Compose"]
    CF -->|kcfallum_HOME| Home
    CF -->|Workers| EdgeWorkers["kcfallum-paypal & kcfallum-mail"]

    Home -->|"Tailscale (5432 / 9000)"| OCI["Oracle VPS KCFallum<br/>100.100.250.80 (1 GB RAM + 2 GB Swap)<br/>PostgreSQL 16 Primary · MinIO Primary · MC-Relay"]
    Fallback -->|"Tailscale (5432 / 9000)"| OCI
    OCI -.->|"Streaming Replication + mc mirror (RO)"| Home

    Home --> Upstash["Upstash Redis<br/>AWS Frankfurt (eu-central-1)"]
    Fallback --> Upstash

    MC([Minecraft Clients]) -->|"TCP 25565 · UDP 19132/19133/24454"| OCI
    OCI -->|"Tailscale (100.100.250.80 -> 100.104.31.34)"| Home

    Resend["Resend Forge"] <-->|Webhooks & API| EdgeWorkers
    Infisical["Infisical Cloud"] -->|Secrets im RAM| Home
    Infisical -->|Secrets im RAM| Fallback
    Infisical -->|Secrets im RAM| OCI
    GitHub["GitHub (Repos, GHCR, Packages)"] -->|Lokale Runner| Home
```

## Externe Infrastruktur

Alle ausgelagerten Dienste sind mit ihrem jeweiligen Dashboard verlinkt:

| Dienst | Aufgabe | Dokumentation | Dashboard |
|---|---|---|---|
| **Cloudflare** | DNS für `kcfallum.de`, Proxy/TLS, Zero-Trust-Tunnel (`kcfallum_PROD` & `kcfallum_HOME`) und Edge-Workers | [General](./extern/cloudflare/general.md) · [Tunnel](./extern/cloudflare/tunnel.md) · [DNS](./extern/cloudflare/dns.md) · [Workers](./extern/cloudflare/workers.md) | [Cloudflare Dashboard](https://dash.cloudflare.com/dadc69fbb36f841608accd4cc79b7629/kcfallum.de) |
| **Oracle Cloud (OCI)** | `VM.Standard.E2.1.Micro` (1 OCPU, 1 GB RAM + 2 GB Swap): **PostgreSQL 16 Primary**, **MinIO Primary (`kcfallum-media`)** über Tailscale sowie TCP/UDP-Relay der Gaming-Ports | [Oracle Cloud (OCI)](./extern/oracle.md) | [OCI Compute](https://cloud.oracle.com/compute/instances?region=eu-frankfurt-1) |
| **Upstash Redis** | Verwalteter Redis-Cache (`kcfallum-cache`, AWS Frankfurt `eu-central-1`, TLS `rediss://`) für geteilte Sessions und Caches zwischen `deploy` und `fallback` | [Daten & Speicher](./intern/daten.md) | [Upstash Console](https://console.upstash.com/) |
| **Resend** | E-Mail-Empfang über Resend Forge, Inbound-Webhooks an Worker und Versand für QuickMail | [Resend](./extern/resend.md) | [Resend Dashboard](https://resend.com/emails) |
| **IONOS** | Domain-Registrar für `kcfallum.de`, Nameserver-Delegation an Cloudflare und Postfach `no-reply@kcfallum.de` | [IONOS](./extern/ionos.md) | [IONOS Control Center](https://mein.ionos.de/domain/details/kcfallum.de) |
| **Infisical** | Zentrale Verwaltung aller Secrets und Konfigurationen über Environments und Einstiegsordner (`/persistence`, `/fallback`, `/deploy`) | [Infisical](./extern/infisical.md) | [Infisical Projekt](https://app.infisical.com/organizations/d1a81b4c-8493-4263-8793-5cfb53d43df7/projects/secret-management/2149aa82-4f00-4284-a477-b52e6d0534e9/overview) |
| **Tailscale** | Privates WireGuard-Netz zwischen Heimserver `deploy`, `fallback` und Oracle-VPS `kcfallum` | [Tailscale](./intern/tailscale.md) | [Tailscale Machines](https://console.tailscale.com/admin/machines) |
| **Google** | Google OAuth für die Anmeldung sowie Google-Sheets-Abgleich für Termine, Strafen und Buchungen | [Google & GitHub](./extern/weitere-dienste.md) | [Google Cloud Console](https://console.cloud.google.com/) |
| **GitHub** | Source & Version Control, GitHub Packages (`@kc-fallum/*` & Maven), GHCR-Images und CI/CD über lokale Runner | [Google & GitHub](./extern/weitere-dienste.md) | [GitHub Organization](https://github.com/kc-fallum) |

## Interne Infrastruktur (`deploy`, `fallback` & Oracle VPS)

| Bereich | Dienste | Dokumentation | Aufgabe & Zugriff |
|---|---|---|---|
| **Docker (Image-basiert)** | `docker-compose.prod.yml`, `docker-compose.fallback.yml` & `docker-compose.vps.yml` | [Docker & Container](./intern/docker.md) | Startet alle Frontend-, Backend-, Gateway-, Minecraft- sowie Primary-/Replikations-Container |
| **Daten & Messaging** | PostgreSQL 16 Primary + MinIO Primary (VPS), Read-Only Hot Standby + MinIO-Mirror + `pg_dump`-Backups (`deploy`), Upstash Redis, RabbitMQ 3 | [Daten & Speicher](./intern/daten.md) | Zentrale Datenhaltung auf dem VPS (ohne Cloud-Stunden-/10-GB-Limits), lokale Read-Only-Replikation & Backups auf `deploy` |
| **Monitoring** | Beszel Hub + `beszel-agent` (auf `deploy` & `fallback`) | [Monitoring (Beszel)](./intern/monitoring.md) | Host- und Container-Metriken über OIDC auf [status.kcfallum.de](https://status.kcfallum.de/) |
| **Vernetzung** | Tailscale (`deploy`: `100.104.31.34`, `kcfallum`: `100.100.250.80`) | [Tailscale](./intern/tailscale.md) | Verschlüsselte DB-/S3-Anbindung, Minecraft-Relay und administrativer SSH-Zugriff über `taild13247.ts.net` |
