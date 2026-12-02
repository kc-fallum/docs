---
title: Termine & Ranking
description: Terminübersicht mit Kalenderexport sowie Ranking-, Podium- und Chart-Widgets inklusive Live-Socket-Updates
sidebar_position: 3
---

# Termine & Ranking

## Terminübersicht (`/termin`, `<termin-page>`)

`src/components/pages/termin/termin.page.ts` setzt `corePermissions: termin:view` voraus und lädt parallel `terminClient.getAllTermine()` sowie `kasseClient.getTerminKasse()` über `@lit/task`:

- **Jahres-Karussell & Filter:** Ein `<carousel-widget>` zeigt jedes Jahr mit Terminanzahl (Klick navigiert direkt zu `/ranking/year/:year`). Darunter filtern `<action-bar>`-Badges (`Alle` + Jahre absteigend) und ein `<pagination-widget>` im Footer zwischen den Jahren.
- **Listen- & Grid-Ansicht (`<tabs-switch>`):**
  - *Liste:* kompakte `<list-item>`-Zeilen mit Titel, Datum, Klick-Navigation zu `/ranking/termin/:id` und einzelnem iCal-Export (`ICalHandler.exportSingleTermin`).
  - *Grid:* Terminkarten aus `terminKasse` mit Spieleranzahl, Gesamtbetrag (`€`), optionalem Pumpenkönig (Vorname + Krone) und Detail-Button.
- **Bulk-iCal-Export:** Über das Download-Icon im Header öffnet sich ein `ModalForm` zur Auswahl von Jahr oder Datumsbereich und exportiert gefilterte Termine über `ICalHandler.exportMultipleTermine()`.

---

## Ranking & Auswertungen (`/ranking*`, `<ranking-page>`)

`src/components/pages/ranking/ranking.page.ts` bedient drei Routen:

- `/ranking` (`corePermissions: kasse:view`)
- `/ranking/year/:year` (`corePermissions: kasse:view`, setzt `startDate` / `endDate` auf das Kalenderjahr)
- `/ranking/termin/:termin` (`corePermissions: termin:view`; für `Rang.GUEST` wird zusätzlich `terminClient.getTerminById(termin)` geladen und objektbezogen geprüft)

Die Seite lädt `spielerQueries.all()`, `katalogQueries.all()` und `terminQueries.all()` per `createQueryController` (Lit `cache` + `guard`) und speist damit drei App-Widgets (`src/components/widgets/`):

| Widget | Datei | Funktion |
|---|---|---|
| `<standing-widget>` & `<podium-widget>` | `widgets/standing/`, `widgets/podium/` | Zeigt Top-3-Podium (`[2., 1., 3.]` mit direkter Navigation auf `/profile/:id`) und Liste oder Detail-Matrix (`<table-widget variant="grid">` mit fixierten Name/Gesamt-Spalten und mobilem Akkordeon). Bei `showFilter=true` mit Termin-, Spieler-, Katalog- und Datumsbereichsfilter; bei Einzelterminen (`showFilter=false`) mit Betrag/Anzahl-Tabs. **Live-Sync:** Läuft der gewählte Termin gerade am heutigen Tag (`startOfDay <= terminDate <= now`), abonniert das Widget `socketService`, invalidiert die Kassen-Queries in Echtzeit und lädt neu (bei zukünftigen Terminen per `setTimeout` bis Terminbeginn). |
| `<barchart-widget>` | `widgets/barchart/bar.widget.ts` | Lädt je nach Filter `kasseQueries.spieler`, `kasseQueries.termin` oder `kasseQueries.strafen` und stellt die Rangliste in `<bar-chart>` (10 Einträge pro Seite, responsiv vertikal unter `640 px` bzw. horizontal darüber) mit Umschaltung *Betrag* vs. *Anzahl*, Durchschnittslinie und Maximalwert dar. |
| `<donutchart-widget>` | `widgets/donutchart/donut.widget.ts` | Kombiniert Strafendaten (`kasseQueries`) mit `katalogQueries.typesConfig()` zu einem zweiringigen `<pie-chart cutout="60%">` (äußerer Ring Einzelstrafen, innerer Ring summierte Kategorien) samt prozentualer und Euro-Aufschlüsselung. |
