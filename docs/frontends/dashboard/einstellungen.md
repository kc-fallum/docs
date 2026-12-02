---
title: Einstellungen
description: Vereinsdesign, Live-Farbvariablen, Strafentypen, Katalog-Sortierung und Beitrags-Konfiguration im Dashboard
sidebar_position: 11
---

# Einstellungen (`/settings`, `<setting-page>`)

`<setting-page>` (`src/components/pages/setting/setting.page.ts`) erfordert `corePermissions("settings", "view")` und organisiert die globale Konfiguration in vier Tabs unter `src/components/pages/setting/sections/` (jeweils mit `@lit/task`, ohne Socket.IO-Subscription und ohne separate Sub-Checks auf `settings:update` innerhalb der Sektionen):

| Tab | Komponente / Datei | Aufgabe & API |
|---|---|---|
| **Design** | `<design-section>` (`sections/design.section.ts`) | Lädt `appearanceClient.getSettings()`. Ändert Vereinsnamen (`updateclub`), Logo (Modal `.png/.jpg/.jpeg/.webp` bis `5 MB` → `uploadLogo`), Theme-Ansicht (`light`/`dark` via `data-theme`) und Farbvariablen (`<color-picker-input>`). Farbänderungen werden sofort per `style.setProperty(..., "important")` im Browser live vorgeschaut und über `updateColors()` gespeichert; ungespeicherte Änderungen lösen `beforeunload` aus. |
| **Strafentypen** | `<type-section>` (`sections/type.section.ts`) | Header-Button „+ Neuer Strafentyp“ legt neue Typen mit `<icon-picker-input>` (Default `fa-people-group`) und `<color-picker-input>` über `katalogClient.createStrafeTyp()` an; bestehende Typen lassen sich bearbeiten (`updateStrafeTyp`) und löschen (`deleteStrafeTyp`). |
| **Katalog** | `<katalog-section>` (`sections/katalog.section.ts`) | Header-Button „+ Neuer Strafe“ öffnet `KatalogFormService.openCreateForm()`. Die Liste nutzt `<draggable-list>` zum Sortieren per Drag-and-Drop (`katalogClient.reorderKatalog()` + Cache-Invalidierung `["katalog"]`). *(Hinweis: Die Aktiv-Checkbox aktualisiert aktuell nur den lokalen Zustand der Sektion ohne API-Aufruf.)* |
| **Beitrag** | `<beitrag-section>` (`sections/beitrag.section.ts`) | Lädt `beitragClient.getBeitragConfig()` und speichert den monatlichen Standard-Mitgliedsbeitrag (`0–100 €`, Default `25.0`) über `beitragClient.updateBeitragConfig({ betrag })`. |
