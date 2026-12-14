---
title: Docker & Container
description: Image-basierter Container-Betrieb, Netzwerke und Host-Verzeichnisstruktur auf dem Heimserver
sidebar_position: 1
---

# Docker & Container

Auf dem Heimserver `deploy` (Debian 13) und dem `fallback`-Server werden produktiv keine Container-Images lokal gebaut. Die lokalen GitHub Actions Runner bauen bei jedem Release das jeweilige Image, pushen es nach `ghcr.io/kc-fallum/<ordnername>:${APP_VERSION:-latest}`, und `docker-compose.prod.yml` bzw. `docker-compose.fallback.yml` zieht es mit `pull_policy: always` in das Deployment-Verzeichnis `/opt/deployment/kcfallum`.

## Docker-Netzwerke

| Netzwerk | Compose-Name | Treiber | Aufgabe |
|---|---|---|---|
| `edge_net` | `edge_net` | `bridge` | Öffentliches Edge-Netz für `cloudflared`, `cloudflared-home`, `gateway`, die Frontends sowie `beszel` (`status.kcfallum.de`) |
| `backend_net` | `backend_net` | `bridge` | Internes Anwendungsnetz für `gateway`, alle Backend-Services, `message-broker` (RabbitMQ), lokales `minio` (Restic) und `beszel` |
| `gameserver-net` | `kc-gameserver-net` | `bridge` | Isoliertes Netz für das Minecraft-Cluster (`gameserver-service`, `gameserver`, `message-broker`, `velocity-proxy`, `waterdog-proxy`, `lobby-server`, `bedrock-broadcaster` und dynamische Subserver) |

*(Das frühere `db_net` entfällt in der Produktion, da PostgreSQL über **Neon** und Redis über **Upstash** laufen; lokal bleibt es in `docker-compose.test.yml` erhalten.)*

## Container-Gruppen

### Backend-Services

Alle Backend-Container lauschen intern auf Port `3000`, verbinden per `DB_SSL=true` zu Neon PostgreSQL und arbeiten mit expliziten V8-Heap-Limits (`--max-old-space-size`):

| Compose-Service | Container-Name | Image (`ghcr.io/kc-fallum/...`) | Heap-Limit & Besonderheiten |
|---|---|---|---|
| `gateway` | `kcfallum-gateway` | `backend-gateway` | `64 MB`, Port-Mapping `127.0.0.1:3000:3000` |
| `auth-service` | `kcfallum-auth` | `backend-auth` | `128 MB`, bindet `secrets/migration-account.json` (`:ro`) ein |
| `core-service` | `kcfallum-core` | `backend-core` | `128 MB`, `ENABLE_CRON=true` auf `deploy` / `false` auf `fallback`, bindet `./data/core` ein |
| `transaction-service` | `kcfallum-transaction` | `backend-transaction` | `96 MB`, bindet `secrets/migration-account.json` (`:ro`) ein |
| `media-service` | `kcfallum-media-api` | `backend-media` | `64 MB`, nutzt Cloudflare R2 (`S3_REGION=auto`) und RabbitMQ |
| `settings-service` | `kcfallum-settings` | `backend-setting` | `64 MB`, Healthcheck auf `http://localhost:3000/health` |
| `email-service` | `kcfallum-email` | `backend-email` | `64 MB`, startet nach gesundem `settings-service` & `message-broker` |
| `gameserver-service` | `kcfallum-gameserver` | `backend-gameservice` | `96 MB`, nur auf `deploy`; bindet `/var/run/docker.sock`, Server-/Backup-Ordner und `./game/velocity` (`:ro`) ein |

### Frontends (statische Nginx-Container)

| Compose-Service | Container-Name | Image (`ghcr.io/kc-fallum/...`) | Interner Port | Anwendung |
|---|---|---|---|---|
| `client` | `kcfallum-client` | `frontend-client` | `8080` | Mitglieder-Portal (`kcfallum.de`) |
| `sso` | `kcfallum-sso` | `frontend-sso` | `8000` | SSO- & Passkey-Portal (`auth.kcfallum.de`) |
| `dashboard` | `kcfallum-dashboard` | `frontend-dashboard` | `9090` | Administrations-Dashboard (`dashboard.kcfallum.de`) |
| `gallery` | `kcfallum-gallery` | `frontend-media` | `7000` | Galerie (`galerie.kcfallum.de`) |
| `gameserver` | `kcfallum-gameserver-frontend` | `frontend-gameserver` | `8000` | Gameserver-Oberfläche (`game.kcfallum.de`), nur auf `deploy` |

### Minecraft-Cluster & Edge-Connectoren

| Compose-Service | Container-Name | Image | Ports / Konfiguration |
|---|---|---|---|
| `velocity-proxy` | `velocity-proxy` | `itzg/bungeecord` | `TYPE: VELOCITY`, `512M`, Ports `25565/tcp`, `19132/udp`, `24454/udp`, lädt ViaVersion/ViaBackwards/Geyser/Floodgate/Simple-Voice-Chat |
| `lobby-server` | `lobby-server` | `itzg/minecraft-server:latest` | `TYPE: PAPER`, `1G`, Aikar-Flags, Autopause `600s`, RCON `25575` |
| `bedrock-broadcaster` | `bedrock-broadcaster` | `ghcr.io/mcxboxbroadcast/standalone:latest` | Broadcastet `velocity-proxy:19132` als Xbox-Live-Freund für Konsolen |
| `cloudflared` | `cloudflared-tunnel` | `cloudflare/cloudflared:latest` | Active-Active Tunnel `kcfallum_PROD` über `CLOUDFLARE_TUNNEL_TOKEN` (auf `deploy` & `fallback`) |
| `cloudflared-home` | `cloudflared-home-tunnel` | `cloudflare/cloudflared:latest` | Dedizierter Home-Tunnel `kcfallum_HOME` über `CLOUDFLARE_HOME_TUNNEL_TOKEN` (nur `deploy`: `game.kcfallum.de`, `status.kcfallum.de`) |

## Verzeichnisstruktur auf dem Host (`/opt/deployment/kcfallum`)

Auf dem Server liegt keine `.env`-Datei – sämtliche Variablen werden beim Start über Infisical (`systemd-creds` + Universal Auth) in den Speicher übergeben.

```text
/opt/deployment/kcfallum/
├── docker-compose.prod.yml        # Produktions-Orchestrierung auf deploy
├── docker-compose.fallback.yml    # Zustandslose Active-Active-Orchestrierung auf fallback
├── scripts/
│   └── boot-databases.sh          # Initial-Skript für die lokale Entwicklungs-DB (docker-compose.test.yml)
├── secrets/
│   └── migration-account.json     # Google Service-Account für Sheets-Abgleich (:ro)
├── beszel_data/                   # Beszel-Hub-Datenbank (status.kcfallum.de)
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
