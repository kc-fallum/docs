---
title: Termine
description: Terminübersicht, Termin-Anlage, Excel-/CSV-Import und Excel-Export im Dashboard
sidebar_position: 6
---

# Termine (`/termin`, `<termin-page>`)

- **Dateien:** `src/components/pages/termin/termin.page.ts`, `termin.form.ts`, `src/services/termin.service.ts`, `src/services/spreadsheet.service.ts`
- **Berechtigungen:** Route `corePermissions("termin", "view")`; Header-/FAB-Aktionen (*Termin importieren*, *Neuen Termin*) über `termin:create`; Kontextmenü über `termin:update` und `termin:delete`.

---

## Funktionsweise

- **Terminübersicht (`@lit/task`):** Lädt `kasseClient.getTerminKasse({ simple: true, order: "desc" })` absteigend nach Datum (ohne Socket.IO-Watcher) und rendert pro Termin eine Karte mit Datum, Beschreibung, *Pumpenkönig*-Badge sowie Spieleranzahl, Gesamtsumme (`€`) und Durchschnitt (`Ø`).
- **Verwalten & Kontextmenü:** „Verwalten“ (oder Karten-Aktion) führt direkt in die [Terminstrafen-Matrix](./terminstrafen.md) (`/termin/:id`); das `<context-menu-widget>` bietet zusätzlich Excel-Export, Bearbeiten und Löschen (`TerminService.delete`).
- **Anlage & Bearbeitung (`TerminModalHandler.createTermin`):** `ModalForm` für Titel (Standard `"Kegeln <Monat>"`), Datum/Uhrzeit (`datetime`), Beschreibung und *Pumpenkönig* (Auswahl aller aktiven Spieler).
- **Excel-/CSV-Import & -Export (`TerminSpreadsheetService`, `@e965/xlsx`):**
  - *Export (`exportTerminById`):* Schreibt `Termin_<datum>.xlsx` mit Katalog-IDs (Zeile 1), Spaltenköpfen (Zeile 2), Termintitel/ISO-Datum (Zeile 3) und allen Spielern samt Strafen (ab Zeile 4).
  - *Import (`importTermin`):* Liest `.xlsx`, `.xls` und `.csv` ein, ordnet Spieler und Katalogeinträge zuerst über ID und fallbackweise case-insensitiv per Name zu, legt den Termin an, setzt die Spielerreihenfolge (`updateSpielerOrder`) und erstellt sämtliche Strafen sequenziell über `strafeClient.createStrafe()`.
