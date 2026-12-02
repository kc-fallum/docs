---
title: Übersicht
description: Verantwortlichkeiten, Auth/Plugin-Anbindung, RabbitMQ-Events, Mounts und Konfiguration von backend-gameservice
sidebar_position: 1
---

# Gameserver Service (`backend-gameservice`)

`backend-gameservice` orchestriert Minecraft-Docker-Container (`Java` und `Bedrock`) direkt über den Docker-Socket (`dockerode`), verwaltet Instanz-Konfigurationen, Restic-Backups, Dateizugriffe und verknüpfte Minecraft-Profile. Der Service läuft im Container `kcfallum-gameserver` (intern Port `3000`, Routen unter `/` und `/gameserver`) und teilt sich in Produktion die PostgreSQL-Datenbank `kegelclub` mit `backend-core`.

## Bereiche

| Bereich | Aufgabe | Details |
|---|---|---|
| **Instanzen, Docker & Steuerung** | Entities `Instance` und `InstanceSettings`, Container-Lifecycle, Management Protocol vs. RCON, Beszel und Socket.IO | [Instanzen, Docker & Steuerung](./instanzen.mdx) |
| **Backups, Queues & Dateiverwaltung** | Restic-Container auf MinIO, BullMQ-Scheduler auf Redis und Instanz-Dateimanager | [Backups, Queues & Dateiverwaltung](./backups-und-dateien.md) |
| **Spieler-Profile & Nutzer-Sync** | Entities `Profile` und `User`, Account-Verknüpfung über PlayerDB/GeyserMC und RabbitMQ-Abgleich | [Spieler-Profile & Nutzer-Sync](./profile.mdx) |

---

## Authentifizierung & Plugin-Integration (`src/middleware/auth.middleware.ts`)

- **Drei Auth-Wege (`authenticate`):** Eingehende Requests werden der Reihe nach über `x-service-secret` (synthetischer Admin-Kontext), `x-api-key` (Tausch gegen ein `5 Minuten` gültiges JWT über `AUTH_SERVER_URL`) oder das Benutzer-JWT (`auth_token`-Cookie / `Authorization: Bearer`) authentifiziert.
- **Berechtigungen (`requirePermission`):** Prüft gegen `gameserverPermissions` im Bereich `"gameserver"` anhand der jeweiligen `InstanceSettings` (`extractInstanceSettings`) mit den Stufen `Banned` (`0`), `Visitor` (`1`), `Member` (`2`) und `Operator` (`3`). `Role.ADMIN` umgeht instanzspezifische Checks.
- **Minecraft-Plugins (`JAVA_CLIENT_KEY`):** `backend-gameservice` liest kein `JAVA_CLIENT_KEY` aus dem Environment. Stattdessen nutzen `lobby-server` und `velocity-proxy` einen regulären KC-Fallum-API-Key im `x-api-key`-Header (`GameServerClient.java`), der über `backend-auth` validiert wird. Bei `POST /instance/:id/action` kann die Lobby optional eine `playerId` (Minecraft-UUID) übergeben — die Route lädt dann das zugehörige `Profile` samt `User` und prüft die Start-/Stopp-Rechte direkt gegen diesen Spieler.

---

## RabbitMQ-Ereignisse (`src/client/message.broker.ts`)

### Publiziert

| Routing-Key | Auslöser | Payload & Empfänger |
|---|---|---|
| `gameserver.starting`, `gameserver.started`, `gameserver.stopped`, `gameserver.deleted` | `DockerService` / `InstanceService` | `{ name, address, port }` — aktualisiert dynamische Server-Registrierung im Velocity-Proxy (`ProxyEventSubscriber`). |
| `gameserver.settings.updated` | `InstanceService.setData` | `{ instanceId, settings }` — bei In-Game-Rücksync von Ops/Bans. |
| `profil.created`, `profil.updated`, `profil.deleted` | `ProfileService` | `{ profile: { id, userId, uuid, xuid } }` — aktualisiert die Proxy-Whitelist (`WhitelistService`). |

### Konsumiert (`UserService`)

| Routing-Key | Verarbeitung |
|---|---|
| `user.created` | Legt lokalen `User` und ein leeres `Profile` an (`profil.created`) und ruft `instanceService.refreshAccess()` auf. |
| `user.updated` | Aktualisiert lokalen `User`; ändert sich `role` oder `spieler.rang`, synchronisiert `refreshAccess()` die Instanz-Zugriffe. |
| `user.deleted` | Löscht lokalen `User` und `Profile` (`profil.deleted`). |

---

## Container-Mounts & Konfiguration (`docker-compose.prod.yml`)

In Produktion hängt `gameserver-service` in `cloudflare_net` und `gameserver-net` (`kc-gameserver-net`) mit folgenden Bind-Mounts:

- `/var/run/docker.sock:/var/run/docker.sock` — voller Docker-Socket-Zugriff zum Erstellen/Steuern der Gameserver- und Restic-Container.
- `${SERVERS_BASE_DIR}:${SERVERS_BASE_DIR}` (Standard `/data/servers`) — identischer Host- und Containerpfad, damit `dockerode`-Bind-Mounts der Spielserver auf das Host-Dateisystem passen.
- `./game/velocity:/core-secrets:ro` — schreibgeschützter Zugriff auf `key.pem` für Floodgate (`FLOODGATE_KEY_PATH`).

| Variable | Zweck |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_DATABASE` | PostgreSQL-Verbindung (`kegelclub` in Produktion) |
| `REDIS_URL` | Redis-Verbindung für die BullMQ-Queue `gameserver-backups` |
| `RABBITMQ_URL` | Verbindung zum Message Broker |
| `JWT_SECRET`, `SERVICE_SECRET`, `AUTH_SERVER_URL` | Token-Verifikation, `x-service-secret` und `x-api-key`-Tausch |
| `MINIO_INTERNAL_ENDPOINT`, `MINIO_ROOT_USER`, `MINIO_ROOT_PASSWORD` | S3-Ziel und Zugangsdaten für Restic-Backups im Bucket `kcfallum-gameserver` |
| `SERVERS_BASE_DIR`, `TEMPLATES_DIR`, `DEFAULT_LOBBY_PORT` | Instanzverzeichnis (`/data/servers`), Config-Templates und Basis-Port (`25600`) |
| `GAMESERVER_RCON_SECRET`, `GAMESERVER_RESTIC_SECRET`, `RESTIC_NETWORK` | Geheimnis für abgeleitete RCON-/Management-Passwörter, Restic-Repo-Passwörter und Restic-Containernetzwerk |
| `FLOODGATE_KEY_PATH`, `SVC_SECRET`, `VELOCITY_SECRET` | Floodgate-Schlüssel (`key.pem`), Simple-Voice-Chat-Secret und Velocity-Forwarding-Secret |
| `BESZEL_URL`, `BESZEL_USER`, `BESZEL_PASS` | Optionale Beszel-/PocketBase-Anbindung für `container_stats` |
| `CONTAINER_MEMORY_LIMIT`, `SERVER_INIT_MEMORY`, `SERVER_MAX_MEMORY` | Docker-Speicherlimit (Standard `10 GiB`) sowie JVM-Flags `-Xms`/`-Xmx` (`2G`/`8G`) |
| `PORT`, `NODE_ENV`, `APP_VERSION` | HTTP-Port (`3000`), TypeORM-`synchronize`-Modus außerhalb `production` und `/health`-Version |

*Hinweise zum Compose-/Code-Stand:*
- `RCON_PASSWORD` und `FLOODGATE_BUILD` werden in `src/config/gameserver.config.ts` beim Start verpflichtend über `getEnv()` eingelesen (Startabbruch falls fehlend), im Laufzeitcode danach aber nicht weiter verwendet; ebenso sind `LOBBY_RCON_HOST`, `LOBBY_RCON_PORT`, `GAME_CONFIG_DIR` und `BACKUPS_BASE_DIR` ungenutzte Legacy-Variablen.
- In `docker-compose.prod.yml` fehlt `redis` unter `depends_on` von `gameserver-service`, obwohl BullMQ `REDIS_URL` voraussetzt.
