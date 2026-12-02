---
title: Backups, Queues & Dateiverwaltung
description: Restic-Backups in MinIO, BullMQ-Scheduler auf Redis und Instanz-Dateimanager
sidebar_position: 3
---

# Backups, Queues & Dateiverwaltung

## Restic-Backups in MinIO (`BackupService`, `ResticUtil`, `src/config/restic.config.ts`)

Für jede Backup-Operation startet `ResticUtil` einen kurzlebigen `restic/restic:latest`-Container über `docker.run()` (`User: 1000:1000`, Netzwerk `RESTIC_NETWORK`, Mount `${serverDir}:/data`) — der Node-Container selbst benötigt daher kein lokal installiertes `restic`-Binary:

- **Repository & Verschlüsselung:** `s3:<MINIO_INTERNAL_ENDPOINT>/kcfallum-gameserver/restic-backups/<instanceId>`, geschützt mit dem Passwort `${GAMESERVER_RESTIC_SECRET}-${instanceId}` und den MinIO-S3-Credentials (`MINIO_ROOT_USER` / `MINIO_ROOT_PASSWORD`).
- **Operationen (`/:id/backups`):**
  - `initRepo`: Prüft per `restic snapshots`, ob das Repo existiert, und führt bei Bedarf `restic init` aus.
  - `getBackups`: Listet Snapshots (`restic snapshots --json`) auf und mappt sie auf `{ id: short_id, timestamp, size: 0, type: "manual" }`.
  - `createBackup`: Sichert `/data` und ermittelt anschließend über `snapshots --json --latest 1` die neue Snapshot-ID.
  - `deleteBackup`: Löscht einen einzelnen Snapshot per `restic forget <backupId> --prune`.
- **Restore-Ablauf (`restoreBackup`):** Entpackt den Snapshot in `${serverDir}_tmp_restore`, prüft den entpackten `data`-Ordner, tauscht atomar über `${serverDir}_old` gegen `${serverDir}` aus und rollt bei Fehlern zurück.
- **Aktuelle Grenzen im Code:**
  - Ein laufender Minecraft-Container wird vor einem Restore nicht automatisch gestoppt.
  - Es existiert keine automatische Retention- oder Prune-Regel (`--keep-*`); Snapshots werden nur manuell gelöscht.
  - Beim Löschen einer Instanz (`deleteInstance`) werden das Restic-Repository in MinIO und aktive BullMQ-Scheduler nicht entfernt.

---

## BullMQ-Zeitpläne (`QueueService`, Redis `REDIS_URL`)

`QueueService` nutzt die gemeinsame Redis-Queue `gameserver-backups` und einen Worker (`backupWorker`). `InstanceService.updateSettings()` gleicht die Scheduler bei Konfigurationsänderungen per `upsertJobScheduler` / `removeJobScheduler` ab:

| Scheduler-ID | Auslöser | Ausgeführte Aktion | Verhalten |
|---|---|---|---|
| `auto-backup-<instanceId>` | Alle `intervalDays * 86_400_000 ms` | `backupService.createBackup(instanceId)` | 5 Versuche mit exponentiellem Backoff (`10 s`). |
| `auto-restart-<instanceId>` | Täglicher Cron `<min> <std> * * *` (Default `04:00`) | `docker.getContainer("kc-gameserver-" + id).restart()` | 3 Versuche. Führt einen direkten Docker-Neustart ohne RCON `save-all` oder RabbitMQ-Events aus. |

---

## Dateiverwaltung (`StorageService`, `storage.routes.ts`)

Die Endpunkte unter `/:id/files*` erlauben Auflisten, Lesen/Schreiben von Textdateien, Download, Umbenennen, Verschieben, Ordneranlage, Löschen und Uploads direkt im Instanzverzeichnis `${SERVERS_BASE_DIR}/<instanceId>`:

- **Schutzmechanismen:** Path-Traversal-Prüfung auf das Instanzverzeichnis, `20 GB` Speicherlimit pro Instanz (mit `60 s` Cache), atomares Schreiben über temporäre Dateien sowie Ablehnung ausführbarer/Skript-Dateiendungen (`BLOCKED_FILE_EXTENSIONS`: `.sh`, `.bash`, `.exe`, `.bin`, `.elf`, `.bat`, `.cmd`, `.ps1`, `.vbs`, `.py`, `.php`, `.cgi`, `.pl`).
- **Uploads & ZIP-Entpackung:** `POST /:id/files/upload` nimmt Base64-kodierte JSON-Payloads bis `150 MiB` (`MAX_UPLOAD_FILE_SIZE_BYTES`) entgegen und unterstützt Streaming-ZIP-Entpackung über `fflate` (max. `5.000` Einträge).
- **Betriebshinweis:** In `docker-compose.prod.yml` läuft `gameserver-service` mit `NODE_OPTIONS=--max-old-space-size=96`, während `src/app.ts` JSON-Bodies bis `~201 MiB` (`MAX_UPLOAD_BASE64_LENGTH + 1 MiB`) akzeptiert — sehr große Uploads im Arbeitsspeicher können den Container per Heap-Limit beenden.
