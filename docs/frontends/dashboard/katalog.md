---
title: Katalog
description: Strafenkatalog-Verwaltung mit Echtzeit-Sync, Aktiv-Schalter und Dokument-Upload im Dashboard
sidebar_position: 5
---

# Katalog (`/katalog`, `<katalog-page>`)

- **Dateien:** `src/components/pages/katalog/katalog.page.ts`, `katalog.form.ts`, `src/services/katalog.service.ts`, `src/components/pages/management/management.page.ts`
- **Einbindung & Rechte:** Eingehängt als Tab im Wrapper `<management-page>` unter `/katalog` (`corePermissions("katalog", "view")`; Anlegen über `katalog:create` im Wrapper-Header, Bearbeiten über `katalog:update`, Löschen über `katalog:delete`).

---

## Funktionsweise

- **Datenabruf & Echtzeit-Sync:** Lädt `katalogClient.getAllKatalog({ sort: "order" })` über `@lit/task` und reagiert über `KatalogService.watch()` auf Socket.IO-Events (`["katalog"]`-Invalidierung und Neuladen).
- **Suche, Filter & Aktiv-Toggle:** `<search-bar>` filtert nach Namen, `<dropdown-input>` nach Strafentyp. Jede Katalogkarte zeigt Typ-Badge, Beschreibung, Betrag (`EUR` oder variabel) und ggf. einen Button zum Öffnen des hinterlegten PDFs (`openMediaInNewTab`). Ein Klick auf die Karte selbst schaltet `strafe.active` sofort über `katalogClient.updateKatalog()` um.
- **Formulare (`KatalogFormService`):**
  - *Erstellen (`openCreateForm`):* Name, Betrag in Euro (leer = variabler Betrag `null`), Typ (aus `getStrafeTypConfig()`) und Beschreibung (`katalogClient.createKatalog`).
  - *Bearbeiten (`openEditForm`):* Ergänzt ein `<upload-input>` zum Hochladen/Ersetzen eines Regel-Dokuments (`documentClient.upload` → Verknüpfung über `{ document: id }`).

*(Die Reihenfolge der Katalogeinträge per Drag-and-Drop wird nicht hier, sondern unter [Einstellungen](./einstellungen.md) im Tab `Katalog` verwaltet.)*
