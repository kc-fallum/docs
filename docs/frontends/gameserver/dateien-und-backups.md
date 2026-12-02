---
title: Dateien & Backups
description: Dateimanager mit CodeMirror-Editor und ZIP-Upload sowie Restic-Backups und Auto-Backup-/Auto-Restart-Zeitpläne
sidebar_position: 4
---

# Dateien & Backups

## Dateimanager (`/instance/:id/storage`, `<storage-page>`)

- **Dateien:** `src/components/pages/storage/storage.page.ts`, `storage.service.ts`, `storage.form.ts`
- **Berechtigungen:** Route in `app.ts`/Sidebar `instance:view`, in `<instance-layout>` `storage:view`; Schreibaktionen im UI prüfen `can('instance', 'update')`.
- **Funktionen:**
  - Stellt den Server-Ordner ab `/` über `<file-manager-widget>` (`storageClient.getFiles`) dar — inklusive Pfad-Navigation, Umbenennen, Verschieben, Löschen, Einzel-/Mehrfachdownload (`tool-bar`) sowie globalem **Weltdownload** (`world-<id>.zip`) und **Serverdownload** (`server-<id>.zip`) im Header-Menü.
  - **In-Browser-Editor:** Klick auf Text-/Konfigurationsdateien lädt den Inhalt (`StorageService.read`) in ein modales `<file-editor>` und speichert zurück über `PUT /:id/files/content`.
  - **Upload & ZIP-Entpackung:** `<upload-input allowDirectory maxFileSize=5MB>` und Drag-and-Drop zeigen den Fortschritt über `<progress-bar>`. Ordner oder mehr als `5` Dateien packt `storageClient.uploadFolder()` clientseitig mit `fflate` (Kompression `1`), kodiert das Archiv als Base64 und sendet es mit `extract: true` an `POST /:id/files/upload`; kleinere Einzeldateien werden nacheinander mit `extract: false` übertragen.

---

## Backups & Zeitpläne (`/instance/:id/backup`, `<backup-page>`)

- **Dateien:** `src/components/pages/backup/backup.page.ts`, `backup.service.ts`, `backup.form.ts`
- **Berechtigungen:** Ansicht `backup:view`, manuelle Anlage `backup:create`, Wiederherstellung `backup:restore`, Löschung `backup:delete`, Zeitplan-Änderung `instance:update`.
- **Funktionen:**
  - **Automatisierung (`BackupService.configureAutoBackup`):** Aktiviert Auto-Backups mit Intervall-Auswahl (`1`, `3`, `7`, `14`, `30` Tage) sowie täglichen Auto-Restart mit Uhrzeit (`HH:mm`, Standard `04:00`) und speichert jede Änderung direkt über `gameserverSettingsClient.updateSettings()`.
  - **Snapshot-Verwaltung:** Lädt bestehende Restic-Snapshots über `storageClient.getBackups(id)` und erlaubt manuelles Anlegen (`createBackup`), Wiederherstellen nach Bestätigungsdialog (`BackupForm.confirmRestore` → `loadBackup`) sowie Löschen (`MessageForm.delete` → `deleteBackup`).
