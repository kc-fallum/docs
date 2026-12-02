---
title: Strafen
description: Strafenverwaltung nach Jahr, Termin-Akkordeons, Bulk-Zahlungsstatus und Mehrfach-Anlage im Dashboard
sidebar_position: 3
---

# Strafen (`/strafen`, `<strafen-page>`)

- **Dateien:** `src/components/pages/strafen/strafen.page.ts`, `strafen.form.ts`, `src/services/strafe.service.ts`, `src/components/pages/management/management.page.ts`
- **Einbindung & Rechte:** Eingehängt als Tab im Wrapper `<management-page>` unter `/strafen` (`corePermissions("strafe", "view")`; `+ Neue Strafe`-Button/FAB über `strafe:create`). Echtzeit-Updates laufen über `socketService.subscribe()` in `<management-page>` (invalidiert `["strafe"]`, `["strafen"]` und `["kasse"]`). *(Hinweis: Edit- und Delete-Buttons an einzelnen Einträgen prüfen im Template derzeit nicht separat auf `strafe:update` / `strafe:delete`.)*

---

## Datenabruf & Ansichtsmodi

`<strafen-page>` lädt pro gewähltem Jahr (`<pagination-widget>`) parallel Katalog, Spieler, Termine, Termin-Kasse (`getYearDateRange(year)`) sowie alle Strafen per `@lit/task` und schaltet je nach aktiven Filtern zwischen drei Ansichten um:

- **Status- & Dropdown-Filter:** `<action-bar>`-Badges (`Alle`, `Bezahlt`, `Unbezahlt`) plus drei Multi-Select-`<selection-input>`-Filter für *Spieler*, *Termine* und *Katalog*.
- **1. Standard (keine Filter):** Zweistufiges `<accordion-item>` nach Termin (erster Termin mit offenem Betrag automatisch ausgeklappt; Teilnehmer werden beim Aufklappen per `terminClient.getTerminById()` nachgeladen) → Spieler (mit Bulk-Bezahlt-Checkbox `handleToggleBulkPayment`) → einzelne Strafe.
- **2. Nur Status-Badge aktiv:** Gruppiert Strafen direkt nach Spielern inklusive Bulk-Bezahlt-Schalter.
- **3. Mindestens ein Dropdown-Filter aktiv:** Flache virtualisierte Liste über `<lit-virtualizer>`.

---

## Zahlungsstatus & Formulare (`StrafenFormService`)

- **Bezahlt-Status:** Einzel- (`StrafeService.togglePayment`) und Sammelbuchungen (`StrafeService.toggleBulkPayment`) aktualisieren die Ansicht optimistisch vor dem Server-Abgleich.
- **Anlage-Modal (`openCreateForm`):** Custom-Slot in `ModalForm` mit Terminauswahl (wenn mehrere Termine vorliegen), Strafe/Katalog-Dropdown, Mehrfach-Auswahl über `<card-item size="small">`-Spielerkarten (*Anwesend* / *Mitglied* / *Gast*) sowie `<stepper-widget>` (Stückzahl bei Festbetrag bzw. € bei variablem Betrag) mit Live-Gesamtpreisberechnung; legt einzelne oder parallele Strafen über `StrafeService.create()` an.
- **Bearbeiten (`openEditForm`):** Erlaubt die Anpassung von `anzahl` und `betrag` über `StrafeService.update()`.
