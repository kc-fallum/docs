---
title: Docker & Container
description: Image-basierter Container-Betrieb, Netzwerke und Host-Verzeichnisstruktur auf dem Heimserver
sidebar_position: 1
---

# Docker & Container

Auf dem Heimserver `deploy` (Debian 13) werden produktiv keine Container-Images lokal gebaut. Die lokalen GitHub Actions Runner bauen bei jedem Release das jeweilige Image, pushen es nach `ghcr.io/kc-fallum/<ordnername>:${APP_VERSION:-latest}`, und `docker-compose.prod.yml` zieht es mit `pull_policy: always` in das Deployment-Verzeichnis `/opt/deployment/kcfallum`.

## Docker-Netzwerke

| Netzwerk | Compose-Name | Treiber | Aufgabe |
|---|---|---|---|
| `edge_net` | `edge_net` | `bridge` | Öffentliches Edge-Netz für `cloudflared`, `gateway`, die Frontends sowie `minio` (`media.kcfallum.de`) |
| `backend_net` | `backend_net` | `bridge` | Internes Anwendungsnetz für `gateway`, Backend-Services, RabbitMQ, MinIO und Beszel |
| `db_net` | `db_net` | `bridge` (`internal: true`) | Isoliertes Datennetz ohne Internetzugriff für PostgreSQL, `db-boot`, `postgres-backup` und Redis |
| `gameserver-net` | `kc-gameserver-net` | `bridge` | Isoliertes Netz für das Minecraft-Cluster (`gameserver-service`, `gameserver`, `message-broker`, `velocity-proxy`, `waterdog-proxy`, `lobby-server`, `bedrock-broadcaster` und dynamische Subserver) |

## Container-Gruppen

### Backend-Services

Alle Backend-Container lauschen intern auf Port `3000` und arbeiten mit expliziten V8-Heap-Limits (`--max-old-space-size`):

| Compose-Service | Container-Name | Image (`ghcr.io/kc-fallum/...`) | Heap-Limit & Besonderheiten |
|---|---|---|---|
| `gateway` | `kcfallum-gateway` | `backend-gateway` | `64 MB`, Port-Mapping `127.0.0.1:3000:3000` |
| `auth-service` | `kcfallum-auth` | `backend-auth` | `128 MB`, bindet `secrets/migration-account.json` (`:ro`) ein |
| `core-service` | `kcfallum-core` | `backend-core` | `128 MB`, bindet `secrets/migration-account.json` (`:ro`) & `./data/core` ein |
| `transaction-service` | `kcfallum-transaction` | `backend-transaction` | `96 MB`, bindet `secrets/migration-account.json` (`:ro`) ein |
| `media-service` | `kcfallum-media-api` | `backend-media` | `64 MB`, verbindet zu MinIO und RabbitMQ |
| `settings-service` | `kcfallum-settings` | `backend-setting` | `64 MB`, Healthcheck auf `http://localhost:3000/health` |
| `email-service` | `kcfallum-email` | `backend-email` | `64 MB`, startet nach gesundem `settings-service` & `message-broker` |
| `gameserver-service` | `kcfallum-gameserver` | `backend-gameservice` | `96 MB`, bindet `/var/run/docker.sock`, Server-/Backup-Ordner und `./game/velocity` (`:ro`) ein; in beiden Netzen |

### Frontends (statische Nginx-Container)

| Compose-Service | Container-Name | Image (`ghcr.io/kc-fallum/...`) | Interner Port | Anwendung |
|---|---|---|---|---|
| `client` | `kcfallum-client` | `frontend-client` | `8080` | Mitglieder-Portal (`kcfallum.de`) |
| `sso` | `kcfallum-sso` | `frontend-sso` | `8000` | SSO- & Passkey-Portal (`auth.kcfallum.de`) |
| `dashboard` | `kcfallum-dashboard` | `frontend-dashboard` | `9090` | Administrations-Dashboard (`dashboard.kcfallum.de`) |
| `gallery` | `kcfallum-gallery` | `frontend-media` | `7000` | Galerie (`galerie.kcfallum.de`) |
| `gameserver` | `kcfallum-gameserver-frontend` | `frontend-gameserver` | `8000` | Gameserver-Oberfläche (`game.kcfallum.de`), in beiden Netzen |

### Minecraft-Cluster & Edge-Connector

| Compose-Service | Container-Name | Image | Ports / Konfiguration |
|---|---|---|---|
| `velocity-proxy` | `velocity-proxy` | `itzg/bungeecord` | `TYPE: VELOCITY`, `512M`, Ports `25565/tcp`, `19132/udp`, `24454/udp`, lädt ViaVersion/ViaBackwards/Geyser/Floodgate/Simple-Voice-Chat |
| `lobby-server` | `lobby-server` | `itzg/minecraft-server:latest` | `TYPE: PAPER`, `1G`, Aikar-Flags, Autopause `600s`, RCON `25575` |
| `bedrock-broadcaster` | `bedrock-broadcaster` | `ghcr.io/mcxboxbroadcast/standalone:latest` | Broadcastet `velocity-proxy:19132` als Xbox-Live-Freund für Konsolen |
| `cloudflared` | `cloudflared-tunnel` | `cloudflare/cloudflared:latest` | `tunnel run` über `CLOUDFLARE_TUNNEL_TOKEN` |

## Verzeichnisstruktur auf dem Host (`/opt/deployment/kcfallum`)

Auf dem Server liegt keine `.env`-Datei – sämtliche Variablen werden beim Start über Infisical in den Speicher übergeben.

```text
/opt/deployment/kcfallum/
├── docker-compose.prod.yml        # Produktions-Orchestrierung aller Container
├── scripts/
│   └── boot-databases.sh          # Initial-Skript für die 5 PostgreSQL-Datenbanken
├── secrets/
│   └── migration-account.json     # Google Service-Account für Sheets-Abgleich (:ro)
├── backups/                       # Rotierende PostgreSQL-Dumps (postgres-backup)
├── beszel_data/                   # Beszel-Hub-Datenbank
├── beszel_agent_data/             # Persistente Beszel-Agent-Daten
├── beszel_socket/                 # Unix-Socket für Hub <-> Agent
├── data/
│   └── core/                      # Persistente Laufzeitdaten von backend-core
└── game/
    ├── velocity/                  # Velocity-Daten, Plugins und Floodgate-Key
    ├── lobby/                     # Lobby-Weltdaten und Plugins
    ├── config/                    # Read-only Templates (z. B. paper-global.yml)
    └── broadcaster/               # Konfiguration/Cache für bedrock-broadcaster
```
