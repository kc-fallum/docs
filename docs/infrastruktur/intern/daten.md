---
title: Docker-Daten & Speicher
description: PostgreSQL, Backups, Redis, RabbitMQ und MinIO S3-Objektspeicher im produktiven Betrieb
sidebar_position: 2
---

# Docker-Daten & Speicher

Die Datenhaltungs- und Messaging-Container laufen getrennt in den Docker-Netzwerken `edge_net`, `backend_net`, `db_net` (`internal: true`) und `gameserver-net` in `docker-compose.prod.yml` und trennen relationale Daten, Cache, Event-Queue und Objektspeicher sauber voneinander.

## PostgreSQL 16 & Backups

### Datenbankserver (`postgres-db` / `kcfallum-db`)

- **Image:** `postgres:16-alpine`
- **Volume:** `postgres_data:/var/lib/postgresql/data`
- **Port:** `${DEPLOY_TAILSCALE_IP:-127.0.0.1}:5432:5432`
- **Initialisierung (`db-boot` / `kcfallum-db-boot`):** Einmaliger Start-Container (`restart: "no"`), der `scripts/boot-databases.sh` ausführt und sicherstellt, dass fünf getrennte Datenbanken existieren:
  - `auth` → `auth-service`
  - `kegelclub` → `core-service` und `gameserver-service`
  - `transaction` → `transaction-service`
  - `media` → `media-service`
  - `settings` → `settings-service`

### Automatische Backups (`postgres-backup` / `kcfallum-db-backup`)

- **Image:** `prodrigestivill/postgres-backup-local:16`
- **Zeitplan:** Täglich um `03:00` Uhr (`SCHEDULE=0 3 * * *`) für alle fünf Datenbanken (`auth,kegelclub,transaction,media,settings`).
- **Ziel & Rotation:** Speicherung unter `/opt/deployment/kcfallum/backups` mit Aufbewahrung von `7` Tagen, `4` Wochen und `2` Monaten.

## Redis 7 (`redis` / `kcfallum-redis`)

- **Image:** `redis:7-alpine`
- **Persistenz:** RDB-Snapshots über `redis-server --save 60 1 --loglevel warning` im Volume `redis_data:/data`.
- **Bindung:** `127.0.0.1:6379:6379`.
- **Aufgabe:** Speichert OIDC- und Login-Sessions (`backend-auth`), kurzlebige Cache-Einträge sowie BullMQ-Job-Queues (`backend-gameservice` für geplante Server-Restarts und Backups).

## RabbitMQ 3 (`message-broker` / `kcfallum-mq`)

- **Image:** `rabbitmq:3-management-alpine`
- **Aufgabe:** Zentraler AMQP-Message-Broker für asynchrone Domain-Events und interne RPC-Aufrufe zwischen den Services:
  - Profil-Synchronisation (`profil.*`) zwischen `backend-auth` und `backend-core`
  - E-Mail- und Push-Benachrichtigungen an `backend-email`
  - Geplante Cron-Events (`cron.hourly`, `cron.daily`) aus `backend-core`
  - Echtzeit-Statusänderungen des Minecraft-Clusters (`gameserver.*`) an `minecraft-proxy`
  - RPC-Dateizugriffe (`media.getUrl`, `media.uploadAttachment`) an `backend-media`

## MinIO S3-Objektspeicher (`minio` & `minio-init`)

- **Image:** `coollabsio/minio:latest` (`kcfallum-minio`)
- **Volume:** `minio_data:/data`
- **Endpunkte:**
  - **S3-API (Port `9000`):** Intern `http://minio:9000`, extern über [media.kcfallum.de](https://media.kcfallum.de) (für direkte Browser-Uploads/Downloads via Presigned URLs).
  - **Admin-Console (Port `9001`):** Extern erreichbar über [storage.kcfallum.de](https://storage.kcfallum.de).
- **Initialisierte Buckets (`kcfallum-minio-init`):**
  - `kcfallum-media` (auf `private` gesetzt) — Galerie-Fotos, Spieler-Avatare, Icons und Kassenbelege über `backend-media`.
  - `kcfallum-gameserver` — Minecraft-Weltdaten und verschlüsselte Restic-Backups über `backend-gameservice`.
