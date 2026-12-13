---
title: "Cloudflare: Tunnel"
description: Zero-Trust-Tunnel-Konfiguration und Public-Hostname-Routen auf dem Heimserver
sidebar_position: 2
---

# Cloudflare: Tunnel

Dashboard: [Cloudflare Tunnels](https://dash.cloudflare.com/dadc69fbb36f841608accd4cc79b7629/tunnels)

Auf dem Heimserver `deploy` läuft der Container `cloudflared` (`cloudflare/cloudflared:latest`) im Docker-Netzwerk `edge_net`. Er baut ausgehende Verbindungen zu den Cloudflare-Edge-Knoten (u. a. `fra`, `dus`) auf und authentifiziert sich über `CLOUDFLARE_TUNNEL_TOKEN` aus Infisical (`/`). Dadurch bleiben alle Web-Ports am Heimrouter geschlossen.

## Übersicht der Tunnel

| Tunnel | Tunnel-ID | Status | Replicas | Verwendung |
|---|---|---|---|---|
| `kcfallum_PROD` | `a058c854-f8bb-4515-a144-6f45310a5436` | `Healthy` | `2` (`deploy` + `fallback`) | Produktiver Active-Active-Traffic (Kern-Vereinsdienste) |
| `kcfallum_HOME` | `0bdf8bf0-5148-4504-b9ae-1baaf2f95cb4` | `Healthy` | `1` (nur `deploy`) | Heimserver-exklusive Dienste (`game.kcfallum.de`, `status.kcfallum.de`) |
| `kcfallum_STAGING` | `2ea147c4-fae5-48c2-b839-a9f7d534ae8a` | `Down` | `0` | Vorbereitete Staging-Routen (9 Routen) |
| `kcfallum_TEST` | `af683db0-956d-46bf-9f3e-c88d27f1dc7f` | `Inactive` | `0` | Test-Tunnel ohne Routen |

## Public-Hostname-Routen (`kcfallum_PROD`)

Alle Anfragen treffen über TLS bei Cloudflare ein und werden über den Tunnel unverschlüsselt innerhalb des isolierten Docker-Netzwerks an den jeweiligen Container-Namen und Container-Port weitergeleitet:

| Öffentlicher Hostname | Internes Docker-Ziel | Dienst / Aufgabe |
|---|---|---|
| `kcfallum.de` | `http://kcfallum-client:8080` | Mitglieder-Portal (`frontend-client`) |
| `www.kcfallum.de` | `http://kcfallum-client:8080` | Mitglieder-Portal (`www`-Alias) |
| `api.kcfallum.de` | `http://kcfallum-gateway:3000` | API-Gateway für REST-Endpunkte und Socket.io |
| `auth.kcfallum.de` | `http://kcfallum-sso:8000` | Anmelde-, Registrierungs- und Passkey-Oberfläche (`frontend-sso`) |
| `dashboard.kcfallum.de` | `http://kcfallum-dashboard:9090` | Administrations-Dashboard (`frontend-dashboard`) |
| `galerie.kcfallum.de` | `http://kcfallum-gallery:7000` | Galerie-Frontend (`frontend-media`) |
| `game.kcfallum.de` | `http://kcfallum-gameserver-frontend:8000` | Gameserver-Oberfläche (`frontend-gameserver`) |
| `media.kcfallum.de` | `http://kcfallum-minio:9000` | MinIO S3-API für Bilder, Avatare und Belege |
| `status.kcfallum.de` | `http://beszel:8090` | Beszel-Monitoring (muss im Cloudflare Dashboard als Public Hostname angelegt sein, damit der zugehörige `CNAME`-Record existiert) |
| `docs.kcfallum.de` | `http://kcfallum-components:80` | Konfigurierte Route ohne aktiven DNS-Eintrag (Storybook läuft auf `https://kc-fallum.github.io/components/`) |

> [!NOTE]
> Für `api.kcfallum.de` und `game.kcfallum.de` ist WebSocket-Unterstützung erforderlich, da Socket.io darüber Echtzeit-Ereignisse für Auth, Core und die Gameserver-Konsole überträgt.

> [!TIP]
> **Active-Active-Betrieb auf `kcfallum_PROD`:** Sowohl `deploy` als auch `fallback` starten `cloudflared` dauerhaft mit demselben `CLOUDFLARE_TUNNEL_TOKEN` (2 Replicas). Heimserver-exklusive Dienste (`game.kcfallum.de`, `status.kcfallum.de`) laufen auf dem separaten Tunnel `kcfallum_HOME` (`CLOUDFLARE_BASE_TUNNEL_TOKEN`, nur auf `deploy`), siehe [Fallback Server (Active-Active)](../../../setup/fallback.md).

## Staging-Routen (`kcfallum_STAGING`)

Für `kcfallum_STAGING` sind 9 Routen hinterlegt (aktuell ohne aktiven Connector):

| Öffentlicher Hostname | Internes Docker-Ziel |
|---|---|
| `staging.kcfallum.de` | `http://kcfallum-client:8080` |
| `api-staging.kcfallum.de` | `http://kcfallum-gateway:3000` |
| `auth-staging.kcfallum.de` | `http://kcfallum-sso:8000` |
| `dashboard-staging.kcfallum.de` | `http://kcfallum-dashboard:9090` |
| `galerie-staging.kcfallum.de` | `http://kcfallum-gallery:7000` |
| `game-staging.kcfallum.de` | `http://kcfallum-gameserver-frontend:8000` |
| `media-staging.kcfallum.de` | `http://kcfallum-minio:9000` |
| `status-staging.kcfallum.de` | `http://beszel:8090` |
| `docs-staging.kcfallum.de` | `http://docs:80` |
