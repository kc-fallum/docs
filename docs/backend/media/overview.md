---
title: Übersicht
description: Verantwortlichkeiten, S3/MinIO Presigned URLs, Sharp-Kompression, Upload-Limits und Konfiguration von backend-media
sidebar_position: 1
---

# Media Service (`backend-media`)

`backend-media` verwaltet hochgeladene Binärdateien (Avatare, Icons, PDF-Dokumente) sowie die Vereinsgalerie (Alben, Bilder/Videos, Zugriffsrechte). Die Metadaten liegen in der PostgreSQL-Datenbank `media`, die eigentlichen Dateien im S3-kompatiblen MinIO-Objektspeicher (intern Port `3000`).

## Entity-Bereiche

| Bereich | Aufgabe | Details |
|---|---|---|
| **Galerie (Alben, Bilder & Rechte)** | Fotoalben, Bilder/Videos über Single-Table Inheritance, Cover-Auswahl und `AccessRole`-Rechte | [Galerie](./galerie.mdx) |
| **Dateien & Nutzer-Replikat** | Basis-Entity `Metadata`, Avatare, Icons, PDF-Dokumente und lokaler `User`-Spiegel | [Dateien & Nutzer-Replikat](./dateien.mdx) |

---

## Übergreifende Mechanismen

### Dual-S3-Clients & Presigned URLs (`config/s3.config.ts`, `src/services/storage.service.ts`)

`backend-media` erzeugt zwei getrennte `@aws-sdk/client-s3`-Instanzen (`region: "eu-central-1"`, `forcePathStyle: true` für MinIO-Pfad-Routing im Bucket `MINIO_BUCKET_NAME`, Fallback `kcfallum-media`):

- **Interner Client (`s3Client`):** Nutzt `MINIO_INTERNAL_ENDPOINT` (im Compose-Netzwerk `http://minio:9000`) für alle schreibenden und administrativen Operationen (`PutObject`, `DeleteObject`, `DeleteObjects`, `ListObjectsV2`).
- **Signier-Client (`s3PresignClient`):** Nutzt `MINIO_EXTERNAL_ENDPOINT` (`https://minio.kcfallum.de`) ausschließlich für `getSignedUrl(GetObjectCommand)` mit einer Gültigkeit von `3600 Sekunden` (`1 Stunde`). Durch den externen Host in der Signatur passt der HMAC-Signatur-Header beim direkten Download aus dem Browser gegen den externen MinIO-Endpunkt.

### Objektpfade in MinIO (`src/utils/media.util.ts`)

Alle Dateien folgen dem Pfadschema `<type>/<scopeId>/<mediaId><ext>` (Dateiendung in Kleinbuchstaben):

- `profile/<ownerId>/<mediaId>.webp` — Benutzer-Avatare
- `icon/<ownerId>/<mediaId>.webp` — Icons
- `document/<ownerId>/<mediaId>.pdf` — PDF-Dokumente
- `album/<albumId>/<mediaId><ext>` — Bilder und Videos in Galerie-Alben

`DocumentDTO` gibt ausschließlich öffentliche Metadaten und die zeitlich begrenzte `url` zurück; `storagePath` wird nicht nach außen exponiert.

### Bildkompression mit `sharp` (`src/utils/compress.util.ts`)

- `compressMedia()` wird **ausschließlich** in `AvatarService` (`FileType.PROFILE`) und `IconService` (`FileType.ICON`) aufgerufen.
- Jedes Profilbild oder Icon wird zentriert auf `256 × 256` Pixel zugeschnitten (`fit: "cover"`, `position: "center"`) und als WebP mit `quality: 75` kodiert (wodurch eingebettete EXIF-Daten bei der Neukodierung entfallen).
- Schlägt die `sharp`-Verarbeitung fehl, wird der Fehler protokolliert und der unveränderte Roh-Buffer samt ursprünglichem MIME-Typ gespeichert.
- **Keine Kompression in der Galerie:** Hochgeladene Galerie-Dateien (`PictureService`) und PDF-Dokumente (`DocumentService`) werden unverändert im Originalformat hochgeladen — es gibt weder serverseitige Thumbnail-Generierung noch EXIF-Stripping für Alben.

### Upload-Limits (`src/middleware/media.middleware.ts`)

Uploads laufen über Multer (`memoryStorage`, Formularfeld `file`, max. 1 Datei pro Request) und prüfen Dateigröße sowie MIME-Typ gegen `allowedMimeTypes`:

| `FileType` | Max. Größe | Erlaubte MIME-Typen | Aktive Nutzung |
|---|---|---|---|
| `profile` | 5 MB | `image/jpeg`, `image/jpg`, `image/png`, `image/webp` | `/avatar` (`AvatarService`) |
| `icon` | 2 MB | `image/jpeg`, `image/jpg`, `image/png`, `image/webp` | `/icon` (`IconService`) |
| `document` | 10 MB | `application/pdf` | `/document` (`DocumentService`) |
| `album` | 20 MB | `image/jpeg`, `image/jpg`, `image/png`, `image/webp`, `image/gif`, `video/mp4`, `video/webm`, `video/quicktime` | `/picture` (`PictureService`) |

*Hinweis:* Die Kategorien `logo` (5 MB, JPEG/PNG/WebP/SVG) und `attachment` (10 MB, JPEG/PNG/PDF) sind in `allowedMimeTypes` und `maxFileSizes` definiert, besitzen im aktuellen Service-Stand jedoch keine aktiven Routen oder Services.

### Authentifizierung, Nutzer-Synchronisation & Kommunikation

- Alle Router unter `/gallery`, `/picture`, `/avatar`, `/document` und `/icon` passieren zentral `authenticate` und `ensureLocalUser` (`src/routes/index.routes.ts`).
- `UserService.initSubscriptions()` (`src/db.ts`) abonniert am RabbitMQ-Broker `user.created`, `user.updated` und `user.deleted`.
- RabbitMQ-RPC-Handler wie `media.getUrl` oder `media.uploadAttachment` sind in `backend-media` nicht implementiert; interne Service-Aufrufe (z. B. Beleg-Uploads aus `backend-transaction` oder `backend-core`) erfolgen synchron per HTTP (`documentClient`).

---

## Konfiguration (Infisical `/media`)

| Variable | Zweck |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_DATABASE` | Verbindung zur PostgreSQL-Datenbank `media` |
| `JWT_SECRET` | Verifikation eingehender Benutzer-JWTs (`authenticate`) |
| `SERVICE_SECRET` | Internes Shared Secret für `x-service-secret` |
| `RABBITMQ_URL` | Verbindung zum Message Broker (`user.created`, `user.updated`, `user.deleted`) |
| `MINIO_BUCKET_NAME` | Ziel-Bucket im MinIO-Speicher (Standard: `kcfallum-media`) |
| `MINIO_INTERNAL_ENDPOINT` | Interner Endpunkt für `Put`/`Delete`/`List` (z. B. `http://minio:9000`) |
| `MINIO_EXTERNAL_ENDPOINT` | Externer Endpunkt für die Signatur von Presigned URLs (z. B. `https://minio.kcfallum.de`) |
| `MINIO_ROOT_USER`, `MINIO_ROOT_PASSWORD` | S3-Access-Key und Secret-Key für beide MinIO-Clients |
| `PORT`, `NODE_ENV`, `APP_VERSION` | HTTP-Port (`3000`), Laufzeitmodus (`synchronize`/`logging` außerhalb `production`) und Build-Version |
