---
title: Terminstrafen
description: Live-Erfassungsmatrix (800 ms Debounce, Tastaturnavigation) und Blueprint-Drag-and-Drop für einen Termin im Dashboard
sidebar_position: 7
---

# Terminstrafen (`/termin/:id`, `<terminstrafen-page>`)

- **Dateien:** `src/components/pages/terminstrafen/terminstrafen.page.ts`, `strafen.utils.ts`, `src/services/terminstrafen.service.ts`, `src/components/widgets/table/strafen.table.ts`, `src/components/widgets/blueprint/blueprint.widget.ts`, `src/utils/table-keyboard.utils.ts`
- **Berechtigungen:** Route `corePermissions("termin", "view")`; Header/FAB „+ Strafe erstellen“ über `strafe:create`; Kontextmenü (*Bearbeiten*, `.xlsx`-Export über `visibleKatalog`, *Löschen* mit Rücksprung auf `/termin`) über `termin:update` und `termin:delete`.

---

## Zustands-Store & Echtzeit-Sync

`<terminstrafen-page>` erzeugt pro Ansicht eine Instanz von `TerminstrafenService`, lädt parallel `terminClient.getTerminById()`, `katalogClient.getAllKatalog()` und `spielerClient.getAllSpieler()` via `@lit/task` und hält die Daten über `TerminService.watch()` aktuell. Standardmäßig sind alle Spieler (sortiert nach Terminreihenfolge, dahinter nicht registrierte Spieler) sowie diejenigen Katalogspalten eingeblendet, für die bereits Strafen am Termin vorliegen. Zwei Ansichtsmodi sind direkt umschaltbar:

### 1. Live-Modus (`<terminstrafen-table-widget>`)

- **Desktop-Matrix (`<table-widget variant="grid">`):** Fixierte linke *Name*-Spalte, eingeblendete Katalogspalten (mit Spalten-Hover), fixierte rechte *Summe*-Spalte und eine abschließende `Gesamt`-Zeile.
- **Eingabe & `800 ms`-Debounce:** Zahleneingaben (`step="1"` bei Festbetrag, `"0.5"` bei variablem Betrag nach `isFixedAmount()`) werden pro Zelle `${spielerId}:${katalogId}` um `800 ms` entprellt, bevor `service.insertStrafe()` speichert (ein Wert `<= 0` löscht den Eintrag).
- **Tastatur & Katalogsuche:** `Ctrl/Cmd+K` (`isSearchShortcut`) bzw. der Header-Suchbutton öffnet eine `<search-bar>`, über die ausgeblendete Katalogspalten gesucht und zugeschaltet werden können; `Shift+Pfeiltasten` (`getShiftArrowDirection` / `getNextTablePosition`) springen direkt zur Nachbarzelle; `Escape` schließt die Suche.
- **Mobil:** Ein `<accordion-item>` je Spieler mit Index-Badge, Spielersumme und allen sichtbaren Katalogfeldern als `<list-item>`.

### 2. Blueprint-Modus (`<terminstrafen-blueprint-widget>`)

- **Sichtbarkeit & Reihenfolge:** Zwei Multi-Select-`<selection-input>`-Filter steuern eingeblendete Spieler und Katalogspalten.
- **Desktop Drag-and-Drop:** HTML5-Drag-and-Drop (`DragSession` + `moveItem`) samt horizontalem Edge-Auto-Scroll (`90 px` Randzone) ordnet Spielerzeilen (`reorderSpieler`) und Katalogspalten (`reorderKatalog`) neu; alternativ stehen Pfeil-Buttons bereit. Eine Checkbox pro Zeile meldet Spieler am Termin an/ab, ein Klick auf den Spielernamen schaltet die Anwesenheit (`anwesend`) um.
- **Mobil:** Zweiteiliges `<carousel-widget>` (*Spieler* und *Strafenkatalog*) mit `<draggable-list>` zum Sortieren sowie Checkbox- und Klick-Toggles.
