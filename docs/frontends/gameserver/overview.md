---
title: Übersicht
description: Authentifizierung, verpflichtende Minecraft-Verknüpfung, Instanz-Kontexte, Berechtigungen und Routen von frontend-gameserver
sidebar_position: 1
---

# Gameserver (`frontend-gameserver`)

Das **Gameserver**-Frontend stellt die Verwaltungsoberfläche für alle Minecraft-Server unter `https://game.kcfallum.de` bereit (Compose-Service `gameserver`, Vite-Dev-Server Port `6060`, Produktions-Nginx Port `8000`, Lit 3 + `@lit-labs/router`). Abweichend vom Dashboard liegen fachliche Services (`*.service.ts`) und Formular-Handler (`*.form.ts`) direkt neben den jeweiligen Seiten unter `src/components/pages/<bereich>/`; eigene `src/services/`- oder `src/utils/`-Ordner existieren nicht.

---

## Authentifizierung & Minecraft-Kontoverknüpfung (`src/components/app/app.ts`)

- **Anmeldung & Pflicht-Verknüpfung (`requireAuth`):** Jede Route wartet auf `authHandler.initPromise` und leitet unangemeldete Besucher an `${SSO_BASE_URL}/users/login?redirect_uri=...` weiter. Anschließend lädt `app.ts` `profileClient.getProfile()` in den `queryClient`-Cache (`['profile']`). Fehlt ein verknüpftes Minecraft-Konto (`!profile.account`), öffnet eine Schleife ein `ModalForm` (*„Minecraft-Namen“* für Bedrock/Java → `profileClient.linkAccount`); ohne Verknüpfung bleibt der Routenzugriff blockiert.
- **Header-Menü & Sitzungsablauf:** Im Header lassen sich jederzeit die verknüpften Minecraft-Namen ändern (`profileClient.linkAccount`) oder die Session beenden (`authHandler.signOut()`). Ein globales `unauthorized`-Event öffnet das „Sitzung abgelaufen“-Modal.

---

## Instanz-Layout & Lit-Kontexte (`<instance-layout>`, `src/context/instance.context.ts`)

Für alle Instanz-Unterseiten (`/instance/:id*`) lädt `requireAuth(id)` die Instanz-Einstellungen vorab in `queryClient` (`['settings', id]`). Die Layout-Komponente `<instance-layout>` (`src/components/widgets/instance-layout/instance-layout.widget.ts`) ruft Server-Metadaten (`serverClient.getServer`) sowie Einstellungen parallel ab und stellt über `@provide` drei Kontexte für alle Unterseiten bereit:

| Kontext | Inhalt | Aufgabe |
|---|---|---|
| `instanceMetadataContext` | `InstanceMetadata` | Name, Edition, Version, Port, Status, Icon-Referenz |
| `instanceSettingsContext` | `InstanceSettings` | Aktive Instanz-Konfiguration (`setup`, `general`, `multiplayer`, `extensions`, …) |
| `instancePermissionContext` | `can(resource, action)` | Deklarative Rechteprüfung über `gameserverPermissions` |

### Berechtigungsmodell (`gameserverPermissions`)

- `Role.ADMIN` erhält uneingeschränkten Zugriff auf alle Ressourcen (`profile`, `version`, `instance`, `console`, `backup`, `storage`).
- Alle übrigen Rollen erhalten je Instanz (`multiplayer.members` / `playerAccess` / `defaultPermissions`) eine Stufe:
  - **Visitor (`1`):** `instance:view`, `console:view`, `backup:view`
  - **Member (`2`):** zusätzlich `instance:action`, `backup:create`, `storage:view`
  - **Operator (`3`):** zusätzlich `instance:update`, `instance:delete`, `console:execute`, `backup:restore`, `backup:delete`, `storage:create|update|delete`
- Sidebar-Header bietet den Server-Icon-Upload (`IconForm.uploadForInstance` bei `instance:update`), der Footer den Lösch-Button (`instance:delete`).

---

## Routen-Übersicht

| Pfad | Guard / Bedingung | Komponente | Details |
|---|---|---|---|
| `/` | `requireAuth()` (leitet auf `/new` weiter, falls 0 Server existieren) | `<overview-page>` | [Server-Übersicht, Telemetrie & Live-Konsole](./instanzen-und-konsole.md) |
| `/new` | `gameserverPermissions: instance:create` | `<settings-page>` | [Einstellungen, Erstellung & Erweiterungen](./einstellungen-und-erweiterungen.md) |
| `/instance/:id` | `instance:view` | `<instance-page>` | [Server-Übersicht, Telemetrie & Live-Konsole](./instanzen-und-konsole.md) |
| `/instance/:id/setting` | `instance:update` (Java `< 1.21.9` → Redirect `/multiplayer`) | `<settings-page>` | [Einstellungen, Erstellung & Erweiterungen](./einstellungen-und-erweiterungen.md) |
| `/instance/:id/multiplayer` | `instance:update` | `<settings-page>` | [Einstellungen, Erstellung & Erweiterungen](./einstellungen-und-erweiterungen.md) |
| `/instance/:id/cheats` | `instance:update` (gesperrt bei Java `< 1.21.9`) | `<settings-page>` | [Einstellungen, Erstellung & Erweiterungen](./einstellungen-und-erweiterungen.md) |
| `/instance/:id/extensions` | `instance:update` (gesperrt bei Java `< 1.21.9`) | `<extensions-page>` | [Einstellungen, Erstellung & Erweiterungen](./einstellungen-und-erweiterungen.md) |
| `/instance/:id/storage` | `app.ts` / Sidebar: `instance:view`; `<instance-layout>`: `storage:view` | `<storage-page>` | [Dateien & Backups](./dateien-und-backups.md) |
| `/instance/:id/backup` | `backup:view` | `<backup-page>` | [Dateien & Backups](./dateien-und-backups.md) |

*Hinweis zu `/storage`:* `app.ts` und der Sidebar-Link prüfen `instance:view` (Stufe 1), `<instance-layout>` hingegen prüft `storage:view` (Stufe 2) — reine Besucher (`Visitor`) sehen daher den Link, erhalten beim Aufruf jedoch `<error-widget title="Keine Berechtigung">`.
