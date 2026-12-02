---
title: Einstellungen, Erstellung & Erweiterungen
description: Dual-Mode Settings-Page (/new und /instance/:id/*), alle 7 Konfigurationssektionen, Icon-Upload und Modrinth-Browser
sidebar_position: 3
---

# Einstellungen, Erstellung & Erweiterungen

## Server-Erstellung & Einstellungen (`<settings-page>`)

- **Dateien:** `src/components/pages/settings/settings.page.ts`, `settings.service.ts`, `settings.form.ts`, `icon.form.ts`, `section/*.section.ts`
- **Routen:** `/new` (Erstellung, `instance:create`), `/instance/:id/setting`, `/instance/:id/multiplayer`, `/instance/:id/cheats` (jeweils `instance:update`).

### Dual-Mode-Verhalten

- **Erstellungsmodus (`/new`):** Initialisiert Standardwerte (Java, `vanilla`, `latest`, Spielerlimit `10`, Weltname `${username}-Server`) und rendert eine eigene Sidebar mit Klick-Upload fürs Server-Icon (`IconForm.openUploadModal` bis `5 MB` via `iconClient.upload`), allen 7 Sektionen (bei Java `< 1.21.9` auf *Multiplayer* reduziert) sowie *Server erstellen*. `SettingsService.create()` verbietet Leerzeichen im `worldName`, fragt bei fehlendem Plattform-Account (Java/Bedrock) per Modal nach und trägt den Ersteller als `Operator` ein.
- **Bearbeitungsmodus (`/instance/:id/*`):**
  - `/setting` zeigt `setup`, `general`, `world` und `advanced` gebündelt (Java `< 1.21.9` leitet auf `/multiplayer` um).
  - `/multiplayer` und `/cheats` rendern die jeweilige Einzelsektion (`experimental` besitzt keine Edit-Route und gilt ausschließlich bei der Erstellung/Weltgenerierung).
  - Jede Änderung löst sofortiges Auto-Save (`handleSettingsChange`) aus; läuft der Server bereits (`SUCCESS` / `STARTING`) und erfordert die Änderung gemäß `requiresRestart()` einen Neustart, fragt `SettingsForm.confirmRestartRequired()` vorab nach und rollt bei Abbruch oder Fehler auf `lastSavedSettings` zurück.

### Die sieben Konfigurationssektionen (`section/*.section.ts`)

| Sektion / Tag | Inhalte & Besonderheiten |
|---|---|
| `<setup-section>` (`setup.section.ts`) | Plattform (`Java` / `Bedrock`, nur bei Erstellung), Java-Typ (`vanilla` / `paper` / `fabric`, nur bei Erstellung), Minecraft-Version (`getVersions`, Wechsel im Edit-Mode verlangt vorab zwingend ein Backup via `storageClient.createBackup`) und Spielerlimit. |
| `<general-section>` (`general.section.ts`) | Weltname (`^\S+$`), Spielmodus (`survival` / `creative`), Schwierigkeitsgrad und Hardcore-Checkbox (nur bei Erstellung; erzwingt `hard`). |
| `<world-section>` (`world.section.ts`) | Toggle für Nether und End sowie `<slider-input>` für `worldBorderRadius` (`500–30000`, Schritt `500`). |
| `<multiplayer-section>` (`multiplayer.section.ts`) | Zugriffsmodus (`invited` / `members` / `members_guests`), Standardrechte (`Visitor`/`Member`/`Operator`), Friendly Fire, Waypoints (`>= 1.21.6`) und Mitgliederliste mit `CraftheadUtils`-Avataren und individueller Rollenzuweisung (initialisiert bei Erstellung alle bekannten Profile aus `profileClient.getAllProfiles()`). |
| `<cheats-section>` (`cheats.section.ts`) | Cheats aktivieren, Tageszeit-Zyklus, Mob-Spawning/Griefing, Wetterzyklus, Command-Blöcke und `randomTickSpeed` (nur bei Erstellung). |
| `<experimental-section>` (`experimental.section.ts`) | Ausschließlich bei Erstellung editierbar: Villager-Rebalancing (`>= 1.20.2`), Minecart-Verbesserungen (`>= 1.21.2`), Chunky-Radius (`>= 1.14`, Default `500`), Simple Voice Chat und Geyser & Floodgate (Java non-vanilla `>= 1.16`). |
| `<advanced-section>` (`advanced.section.ts`) | Seed-Eingabe (bei Erstellung `>= 1.21` mit Modal zur Biom-/Struktur-Auswahl via `getSeed`; sonst Kopier-Button), Flatworld-Checkbox samt JSON-Editor (`<file-editor label="flatworld.json">`), Feuer/TNT, Schlafquote (`>= 1.17`), `keepInventory`, Phantome/Sofort-Respawn (`>= 1.15`), Spawn-Protection und Render-Distanz (`simulationDistance` wird automatisch als `Math.round(viewDistance * 0.75)` berechnet). |

---

## Erweiterungen / Modrinth (`/instance/:id/extensions`, `<extensions-page>`)

- **Datei:** `src/components/pages/extensions/extensions.page.ts` (gesperrt bei Java `< 1.21.9`, erfordert `instance:update`).
- **Funktionen:** Bindet die Modrinth-v2-API (`modrinthClient`) ein. Sind bereits Erweiterungen in `settings.extensions` gespeichert, zeigt `<tabs-switch>` die Tabs *Installiert* (`getProjects`) und *Erweiterungen hinzufügen* (`searchProjects`, 20 Treffer/Seite mit `<pagination-widget>`). Der Typ-Filter passt sich automatisch dem Server-Loader an (`vanilla` → `datapack`/`resourcepack`; `paper`/`purpur` → +`plugin`; `fabric` → +`mod`). Ein Klick installiert oder entfernt den `slug` über `SettingsService.update()` und aktualisiert `queryClient` sofort.
