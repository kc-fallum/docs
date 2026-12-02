---
title: Beitrag
description: Interaktive Monatsbeitrags-Heatmap pro Mitglied, Datumsbereichsfilter und direkte Zahlungsbuchung im Dashboard
sidebar_position: 4
---

# Beitrag (`/beitrag`, `<beitrag-page>`)

- **Dateien:** `src/components/pages/beitrag/beitrag.page.ts`, `src/utils/date.utils.ts`, `src/components/pages/management/management.page.ts`
- **Einbindung & Rechte:** Eingehängt als Tab im Wrapper `<management-page>` unter `/beitrag` (`corePermissions("beitrag", "view")`). Innerhalb von `<beitrag-page>` gibt es keine zusätzlichen Sub-Permission-Checks und keinen eigenen Socket.IO-Watcher.

---

## Funktionsweise

- **Datenabruf (`@lit/task`):** Lädt für das gewählte Jahr (`<pagination-widget>`) beitragspflichtige Spieler (`spielerClient.getAllSpieler({ membership: true })`), den konfigurierten Monatsbetrag (`beitragClient.getBeitragConfig()`) sowie bis zu `1.000` Beitragseinträge (`beitragClient.getAllBeitrag({ jahr, limit: 1000 })`).
- **Interaktive Monats-Heatmap:** Rendert pro Mitglied ein `<heatmap-widget interactive>` (`mapBeitragHeapmap`, 12 Monatszellen) samt bezahlter Jahressumme in Euro.
- **Direkte Zahlungsbuchung (`toggleMonthPayment`):**
  - Existiert für den geklickten Monat bereits ein Datensatz (`beitragId`), wechselt der Status über `beitragClient.updateBeitragPaid(id, paid)`.
  - Fehlt ein Eintrag, legt die Zelle direkt einen bezahlten Beitrag für den `1.` des gewählten Monats (`12:00 UTC` via `getCalendarMonth`) mit dem Standard-Monatsbetrag über `beitragClient.createBeitrag()` an.
- **Zeitraum-Filter:** Über den Filter-Button im `<management-page>`-Header öffnet sich ein Modal mit `<calendar-widget variant="range">`.

*Hinweis:* Ein Klick auf den Spielernamen löst `router.push("/profile/" + spieler.id)` aus — im Dashboard-Router existiert hierfür keine Route (die Profilseite liegt im Portal).
