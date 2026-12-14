---
title: Daten, Cache, Broker & Speicher
description: Oracle-VPS Primary (PostgreSQL 16 + MinIO), Read-Only-Replikation & Backups auf deploy, Upstash Redis und RabbitMQ
sidebar_position: 2
---

# Daten, Cache, Broker & Speicher

Für den **Active-Active-Betrieb** zwischen dem Heimserver `deploy` und dem `fallback`-Server ohne externe Cloud-Stundenlimits (Neon 100 CU-h/Monat) oder knappe 10-GB-Storage-Grenzen (Cloudflare R2) betreibt der **Oracle VPS (`kcfallum`, `100.100.250.80`)** den zentralen **Primary (Read/Write)** für PostgreSQL 16 und MinIO (`kcfallum-media`). Beide Anwendungs-Nodes verbinden sich verschlüsselt über **Tailscale** direkt mit dem Primary; `deploy` hält zusätzlich eine laufende **Read-Only-Replikation** samt täglichen komprimierten Backups vor. Für die lokale Entwicklung stellt `docker-compose.test.yml` weiterhin lokale Container bereit.

## PostgreSQL 16 (Primary auf Oracle VPS + Read-Only Replica auf `deploy`)

- **Primary (Read/Write):** Container `kcfallum-db-primary` (`postgres:16-alpine`) auf dem Oracle VPS (`docker-compose.vps.yml`), ausschließlich auf Tailscale (`100.100.250.80:5432`) gebunden.
- **Infisical-Pfad (`/database`):** `DB_HOST=100.100.250.80`, `DB_PORT=5432`, `DB_USER`, `DB_PASSWORD`, `DB_SSL=false` (Transportverschlüsselung über Tailscale WireGuard), `VPS_TAILSCALE_IP`, `REPLICATION_USER`, `REPLICATION_PASSWORD`, `REPLICATION_SLOT=deploy_replica`, `BACKUP_RETENTION_DAYS=14`.
- **Bootstrap & Replikation:**
  - `scripts/init-pg-primary.sh` legt die Replikationsrolle an und schaltet das Tailscale-Subnetz (`100.64.0.0/10`) via `scram-sha-256` frei; `max_slot_wal_keep_size=2GB` verhindert volllaufende WAL-Dateien bei längerem Offline-Sein einer Replica.
  - `scripts/boot-databases.sh` (`kcfallum-db-boot`) legt die fünf Datenbanken idempotent an:
    - `auth` → `auth-service` (`backend-auth`)
    - `kegelclub` → `core-service` (`backend-core`) und `gameserver-service` (`backend-gameservice`)
    - `transaction` → `transaction-service` (`backend-transaction`)
    - `media` → `media-service` (`backend-media`)
    - `settings` → `settings-service` (`backend-setting`)
- **Read-Only Replica & Backups auf `deploy` (`docker-compose.prod.yml`):**
  - `kcfallum-db-replica` initialisiert sich über `scripts/init-pg-replica.sh` per `pg_basebackup` und läuft dauerhaft als Read-Only Hot Standby (`127.0.0.1:5434:5432`).
  - `kcfallum-db-backup` führt täglich um `03:30` Uhr `scripts/backup-local.sh` gegen `kcfallum-db-replica` aus (komprimierte `pg_dump -Fc`-Dateien unter `./backups/postgres/YYYY-MM-DD/`, 14 Tage Retention, ohne Last auf dem VPS).

## Upstash Redis (Geteilter Cache)

- **Dashboard:** [Upstash Console](https://console.upstash.com/)
- **Instanz & Region:** `kcfallum-cache`, AWS Frankfurt (`eu-central-1`), TLS (`rediss://eminent-sturgeon-254288.upstash.io:6379`)
- **Infisical-Pfad (`/database`):** `REDIS_URL` / `UPSTASH_REDIS_URL`
- **Aufgabe:** Geteilter Cache für API-Antworten, Sessions und kurzlebige Zustände zwischen `deploy` und `fallback` (verbraucht 0 MB RAM auf dem 1-GB-Oracle-VPS).

## MinIO Primary (S3-Objektspeicher für Galerie & Medien)

- **Primary (Read/Write):** Container `kcfallum-minio-primary` (`coollabsio/minio:latest`, `GOMEMLIMIT=220MiB`, `mem_limit: 300m`) auf dem Oracle VPS (`docker-compose.vps.yml`).
- **Endpunkt:** `http://100.100.250.80:9000` (Tailscale) · Konsole nur lokal über `127.0.0.1:9001`.
- **Bucket & Bootstrap:** `kcfallum-minio-init` legt den privaten Bucket `kcfallum-media` sowie den dedizierten **Read-Only-Sync-Benutzer** (`MINIO_SYNC_ACCESS_KEY` / `MINIO_SYNC_SECRET_KEY`, Policy `readonly`) an.
- **Infisical-Pfad (`/storage`):** `MINIO_INTERNAL_ENDPOINT=http://100.100.250.80:9000`, `MINIO_EXTERNAL_ENDPOINT`, `MINIO_BUCKET_NAME=kcfallum-media`, `MINIO_ROOT_USER`, `MINIO_ROOT_PASSWORD`, `S3_REGION=us-east-1`, `MINIO_SYNC_ACCESS_KEY`, `MINIO_SYNC_SECRET_KEY`, `MINIO_SYNC_INTERVAL=900`.
- **Aufgabe:** Speichert Galerie-Fotos, Spieler-Avatare, Icons und Kassenbelege über `backend-media` ohne 10-GB-Limit.

## RabbitMQ 3 (Message-Broker)

- **Container:** `message-broker` (`kcfallum-mq`, Image `rabbitmq:3-management-alpine`)
- **Netzwerke:** `backend_net` und `gameserver-net` (lokal auf `deploy` sowie eigenständig auf `fallback`)
- **Aufgabe:** Zentraler AMQP-Message-Broker für asynchrone Domain-Events und interne RPC-Aufrufe zwischen den Microservices:
  - Benutzer- & Profil-Synchronisation (`user.*`, `profile.*`) zwischen `backend-auth`, `backend-core`, `backend-media`, `backend-setting` und `backend-gameservice`
  - Finanz- & Strafen-Events (`strafe.*`, `beitrag.*`, `transaction.*`) für den Google-Sheets-Abgleich
  - Benachrichtigungs-Pipeline (`notification.dispatch` → `backend-setting` → `notification.send` → `backend-email`)
  - Geplante Cron-Events (`cron.hourly`, `cron.daily`) aus `backend-core` — gesteuert über `ENABLE_CRON=true` auf `deploy` und `ENABLE_CRON=false` auf `fallback`, damit keine doppelten Cron-Jobs laufen
  - Echtzeit-Kommunikation des Minecraft-Clusters (`gameserver.*`, `runtime.*`) zwischen `backend-gameservice`, `minecraft-runtime` und den Java-/Bedrock-Plugins
  - RPC-Dateizugriffe (`media.getUrl`, `media.uploadAttachment`) an `backend-media`

## Lokales MinIO auf `deploy` (Minecraft-Backups & Galerie-Mirror)

- **Container:** `kcfallum-minio`, `kcfallum-minio-init` und `kcfallum-minio-sync` (`coollabsio/minio:latest`) in `docker-compose.prod.yml`.
- **Bindung:** Ausschließlich lokal auf `deploy` (`127.0.0.1:9000` / `127.0.0.1:9001`, nur in `backend_net`).
- **Buckets:**
  - `kcfallum-gameserver`: Verschlüsselte Restic-Backups der lokalen Minecraft-Welten über `backend-gameservice`.
  - `kcfallum-media-mirror`: Automatische Read-Only-Spiegelung von `kcfallum-media` vom Oracle VPS alle 15 Minuten (`mc mirror --overwrite --remove` mit Read-Only-Credentials).
