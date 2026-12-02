---
title: Katalog & Spielerprofil
description: Strafenkatalog, Glücksrad-Widget und Spielerprofil mit Verlauf und Beitrags-Heatmap
sidebar_position: 4
---

# Katalog & Spielerprofil

## Strafenkatalog & Glücksrad (`/katalog`, `<katalog-page>`)

`src/components/pages/katalog/katalog.page.ts` erfordert `corePermissions: katalog:view` und kombiniert `@lit/task` (`katalogClient.getAllKatalog({ sort: "order" })`) mit `createQueryController` (`katalogQueries.typesConfig()`, `spielerQueries.all()`):

- **Glücksrad (`<wheel-widget>`, `src/components/widgets/wheel/wheel.widget.ts`):** Ein `<carousel-widget>` bietet zwei Räder — einmal *Spiele* (alle Katalog-Einträge vom Typ `"spiel"`) und einmal aktive *Spieler* (`spieler.active !== false`). Über ein `conic-gradient`-Rad lassen sich Einträge temporär lokal per `ModalForm` ergänzen oder entfernen; *Drehen* animiert 5–10 Umdrehungen über `3 Sekunden` und zeigt den Gewinner in einer `MessageForm`.
- **Filterbarer Katalog:** `<search-bar>` und `<dropdown-input>` filtern nach Name und Katalogtyp. Jeder `<list-item>`-Eintrag zeigt Beschreibung, optional formatierten Eurobetrag (`> 0`), ein farbiges Typ-Icon aus `typesConfig` sowie bei hinterlegtem PDF-Dokument einen Direktlink via `openMediaInNewTab(katalog.document, "document")`.

---

## Spielerprofil (`/profile`, `/profile/:id`, `<profile-page>`)

`src/components/pages/profile/profile.page.ts` erfordert `authPermissions: spieler:view` (auf dem eigenen `spieler` bzw. der angefragten `:id`). Unterstützt sowohl Spieler-UUIDs als auch `@username`-Pfade (aufgelöst über `spielerClient.getSpielerByUsername`) sowie optionale URL-Filter (`terminId`, `startDate`, `endDate`):

- **Datenabruf (`@lit/task`):** Lädt parallel `spielerClient.getSpielerById()`, `beitragClient.getAllBeitrag()`, `kasseClient.getTerminKasse()` und `kasseClient.getSpielerKasse(filter)`.
- **Profilkarte:** Zeigt `<avatar-widget>`, Namen, Gesamtbetrag (`kasse.betrag`), Anzahl der *Pumpenkönig*-Titel (aus `termin.pumpenkonig`) sowie die aufgeschlüsselte Strafenliste.
- **Terminübersicht (`<line-chart>`):** Zweiaxiges Verlaufsdiagramm über die vergangenen Termine mit Anzahl der Strafen (`y`) und Betrag (`y1`) inklusive Kronen-Markierung bei *Pumpenkönig*-Terminen.
- **Monatsbeiträge (`<heatmap-widget>`):** Wird gerendert, sobald `spieler.membership` aktiv ist; summiert gezahlte Beiträge und stellt alle 12 Monate pro Jahr über `mapBeitragHeapmap()` farblich codiert dar.
