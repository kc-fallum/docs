---
title: Daten, Cache, Broker & Speicher
description: Neon PostgreSQL, Upstash Redis, Cloudflare R2, RabbitMQ Message-Broker und lokales MinIO im produktiven Betrieb
sidebar_position: 2
---

# Daten, Cache, Broker & Speicher

Um einen zustandslosen **Active-Active-Betrieb** zwischen dem Heimserver `deploy` und dem `fallback`-Server ohne komplexe Datenbank-Replikation zu ermöglichen, sind die persistenten Web-Datenspeicher vollständig in europäische Managed-Cloud-Dienste ausgelagert. Für die lokale Entwicklung stellt `docker-compose.test.yml` weiterhin lokale Container für PostgreSQL, Redis und MinIO bereit — die Umschaltung erfolgt rein über Umgebungsvariablen aus Infisical.

## Neon PostgreSQL (Cloud-Datenbank)

- **Dashboard:** [Neon Console – Projekt `KCFallum` (`young-brook-59424062`)](https://console.neon.tech/app/projects/young-brook-59424062)
- **Region & Engine:** AWS Frankfurt (`eu-central-1`), PostgreSQL 18, Branch `production`
- **Host:** `ep-gentle-mouse-bhxkfw7d.c-10.eu-central-1.aws.neon.tech` (TLS erzwungen über `DB_SSL=true` in `@kc-fallum/backend-lib`)
- **Infisical-Pfad (`/database`):** `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_SSL=true` (sowie Referenzwerte `NEON_DB_HOST`, `NEON_DB_USER`, `NEON_DB_PASSWORD`)
- **Fünf getrennte Datenbanken:**
  - `auth` → `auth-service` (`backend-auth`)
  - `kegelclub` → `core-service` (`backend-core`) und `gameserver-service` (`backend-gameservice`)
  - `transaction` → `transaction-service` (`backend-transaction`)
  - `media` → `media-service` (`backend-media`)
  - `settings` → `settings-service` (`backend-setting`)
- **Lokale Entwicklung:** In `docker-compose.test.yml` läuft weiterhin ein lokaler `postgres:16-alpine`-Container inkl. `scripts/boot-databases.sh` mit `DB_SSL=false`.

## Upstash Redis (Geteilter Cache)

- **Dashboard:** [Upstash Console](https://console.upstash.com/)
- **Instanz & Region:** `kcfallum-cache`, AWS Frankfurt (`eu-central-1`), TLS (`rediss://eminent-sturgeon-254288.upstash.io:6379`)
- **Infisical-Pfad (`/database`):** `REDIS_URL` / `UPSTASH_REDIS_URL`
- **Aufgabe:** Geteilter Cache für API-Antworten, Sessions und kurzlebige Zustände zwischen `deploy` und `fallback`.

## Cloudflare R2 (S3-Objektspeicher für Medien)

- **Dashboard:** [Cloudflare R2 Overview](https://dash.cloudflare.com/dadc69fbb36f841608accd4cc79b7629/r2/overview)
- **Jurisdiction & Bucket:** EU Jurisdiction, privater Bucket `kcfallum-media` (Zero-Egress-Kosten, scoped API-Token `kcfallum-media-rw` mit `Object Read & Write`)
- **Endpunkt:** `https://dadc69fbb36f841608accd4cc79b7629.eu.r2.cloudflarestorage.com`
- **Infisical-Pfad (`/media`):** `R2_ENDPOINT` / `S3_ENDPOINT`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `S3_REGION=auto`
- **Aufgabe:** Speichert Galerie-Fotos, Spieler-Avatare, Icons und Kassenbelege über `backend-media` (Presigned URLs).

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

## Lokales MinIO (Nur Minecraft Restic-Backups)

- **Container:** `kcfallum-minio` & `kcfallum-minio-init` (Image `coollabsio/minio:latest`, Volume `minio_data:/data`)
- **Bindung:** Ausschließlich lokal auf `deploy` (`127.0.0.1:9000` / `127.0.0.1:9001`, nur in `backend_net`)
- **Bucket:** `kcfallum-gameserver` (Zugangsdaten über `GAMESERVER_MINIO_USER` / `GAMESERVER_MINIO_PASSWORD`)
- **Aufgabe:** Speichert ausschließlich verschlüsselte Restic-Backups der lokalen Minecraft-Welten über `backend-gameservice` — alle Web-Medien liegen in Cloudflare R2.
