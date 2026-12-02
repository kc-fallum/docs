---
title: Kasse
description: Finanzübersicht, Charts, Transaktionstabelle, Beleg-Upload und Erstellungs-Modal im Dashboard
sidebar_position: 2
---

# Kasse (`/kasse`, `<kasse-page>`)

- **Dateien:** `src/components/pages/kasse/kasse.page.ts`, `transaction.form.ts`, `src/services/transaction.service.ts`, `src/utils/kasse.utils.ts`
- **Berechtigungen:** Route `transactionPermissions("transaction", "view")`; Anlage über `transaction:create` (Header-Button und mobiler `<tab-widget slot="fab">`), Löschen über `transaction:delete`.

---

## Datenabruf & Auswertungen

Die Seite lädt beim Start parallel `kasseClient.getTerminKasse()`, `kasseClient.getKasse()` und `transactionClient.getAll()` über `@lit/task` (ohne Socket.IO-Subscription):

- **Kennzahlen (`kasse.utils.ts`):** `getBalance`, `getIncome` und `getExpenses` berechnen *Kontostand* (`einnahmen + beitrag.bezahlt + strafen.bezahlt - ausgaben`), *Einnahmen* und *Ausgaben*.
- **Diagramme:**
  - `<bar-chart>` (*Finanzübersicht – Letzte 6 Monate*): gruppierte Balken für monatliche Termin-Strafen (Anzahl und Summe).
  - `<pie-chart variant="text">` (*Verteilung – Einnahmequellen Detail*, nur Desktop): Anteil von Beiträgen, Strafen und direkten Transaktionen.

---

## Buchungsliste & Neue Transaktion

- **Filter & Ansichten:** Ein `<selection-input>` (Multi-Select) filtert nach `FinanceType.EINNAHME`, `AUSGABE` und `BELEG`; die Liste ist absteigend nach Datum sortiert.
  - *Desktop:* `<table-widget variant="lines">` mit sortierbaren Spalten (`datum`, `beschreibung`, `konto` mit PayPal-/N26-Icon, `betrag`), Beleg-Download (`openMediaInNewTab(tx.document, "document")`) und optimistischer Löschung (entfernt den Eintrag lokal und korrigiert `einnahmen`/`ausgaben`).
  - *Mobil:* `<lit-virtualizer>` mit `<list-item>`-Zeilen; Klick auf eine Zeile mit Beleg öffnet das Dokument im neuen Tab.
- **Erstellungs-Modal (`TransactionFormService.openCreateForm`):** Felder für Betrag (`> 0 €`), Datum (Default heute), Transaktionstyp (`EINNAHME` oder `AUSGABE` — `BELEG` steht nicht manuell zur Wahl), Konto (`PAYPAL` / `N26`), optionales Target, Beschreibung und optionalen Beleg (`<upload-input accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg">`). Ist eine Datei gewählt, lädt der Handler sie zuerst über `documentClient.upload()` hoch und verknüpft die ID in `transactionClient.create()`.
