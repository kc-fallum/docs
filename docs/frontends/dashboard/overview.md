---
title: Übersicht
description: App-Shell, Authentifizierung, Offline-Recovery, Navigation, Routen und Service-Schicht des Dashboards (frontend-dashboard)
sidebar_position: 1
---

# Dashboard (`frontend-dashboard`)

Das **Dashboard** ist die Administrations-Oberfläche unter `https://dashboard.kcfallum.de` (Compose-Service `dashboard`, Nginx und Vite-Dev-Server Port `9090`, Paketname `lit-app`). Technisch nutzt es **Lit 3**, `@lit-labs/router`, `@lit-labs/virtualizer`, `qrcode` und `xlsx` (`@e965/xlsx`) und benötigt keine eigenen `.env`-Variablen.

---

## App-Shell, Authentifizierung & Offline-Recovery (`src/components/app/app.ts`)

- **Authentifizierung (`requireAuth`):** Jede Route wartet auf `authHandler.initPromise`. Ohne gültige Anmeldung leitet `<app-root>` direkt per `window.location.href` an `${SSO_BASE_URL}/users/login?redirect_uri=...` weiter. Statt einer globalen `dashboard:view`-Prüfung wertet jede Route eigene Berechtigungen über `transactionPermissions`, `corePermissions` und `authPermissions` aus; fehlt das Recht, erscheint `<error-widget title="Zugriff verweigert" ...>`.
- **Sitzungsablauf (`unauthorized`):** Bei einem globalen `unauthorized`-Event öffnet `<app-root>` ein `ModalForm` (*„Sitzung abgelaufen“*) zur erneuten Anmeldung über das SSO-Portal.
- **Offline-Queue-Wiederherstellung (`checkPendingChanges`):** Liegen nach erfolgreicher Anmeldung abgefangene Requests in `offlineService.queue` (`localStorage["kc_queued_requests"]`), öffnet sich nach `300 ms` ein `ModalForm` (*„Ungespeicherte Änderungen“*). Einträge mit `termin`-Feld werden gruppiert als `<accordion-item>` dargestellt, sonstige einzeln; Nutzer können ausgewählte Änderungen übernehmen (`offlineService.flush()`) oder komplett verwerfen.
- **Layout, Sidebar & Header:**
  - `<sidebar-widget>` (`260 px` Desktop, eingeklappt `72 px`, unter `768 px` Drawer) gliedert sich in Hauptnavigation (*Kasse*, *Verwaltung*, *Termine*, Google-Sheet-Link unter `transaction:create`), *Administration* (`authPermissions: nutzer:view` für *User*, *Apikey*, *Media*, *docs*), *Clients* (für `Mitglied`er: Portal, Email, Games, Galerie) sowie *Einstellungen* im Footer (`corePermissions: settings:view`).
  - `<header-widget>` zeigt mobil den Drawer-Toggle und rechts Namen, Rang sowie `<avatar-widget>` (Klick leitet auf `${CLIENT_BASE_URL}/account`). Zwischen Header und `.content` hängt global `<notification-widget>`.

---

## Routen-Übersicht

| Pfad | Erforderliche Berechtigung | Element | Details |
|---|---|---|---|
| `/` | Erste passende aus `transaction:view` → `strafe`/`beitrag`/`katalog:view` → `termin:view` | `<kasse-page>` / `<management-page>` / `<termin-page>` | Einstiegsweiche |
| `/kasse` | `transactionPermissions("transaction", "view")` | `<kasse-page>` | [Kasse](./kasse.md) |
| `/strafen` | `corePermissions("strafe", "view")` | `<management-page initialTab="strafen">` | [Strafen](./strafen.md) |
| `/beitrag` | `corePermissions("beitrag", "view")` | `<management-page initialTab="beitrag">` | [Beitrag](./beitrag.md) |
| `/katalog` | `corePermissions("katalog", "view")` | `<management-page initialTab="katalog">` | [Katalog](./katalog.md) |
| `/termin` | `corePermissions("termin", "view")` | `<termin-page>` | [Termine](./termin.md) |
| `/termin/:id` | `corePermissions("termin", "view")` | `<terminstrafen-page>` | [Terminstrafen](./terminstrafen.md) |
| `/user` | `authPermissions("nutzer", "view")` | `<user-page>` | [Spieler](./spieler.md) & [Nutzer](./nutzer.md) |
| `/apikey` | `authPermissions("apikey", "view")` | `<keys-page>` | [API-Keys](./apikey.md) |
| `/settings` | `corePermissions("settings", "view")` | `<setting-page>` | [Einstellungen](./einstellungen.md) |

Die Routen `/strafen`, `/beitrag` und `/katalog` laufen über den Tab-Wrapper `<management-page>` (`src/components/pages/management/management.page.ts`, mit gemeinsamer Socket.IO-Invalidierung auf `["strafe"]`, `["strafen"]` und `["kasse"]`); `/user` nutzt `<user-page>` (`src/components/pages/user/user.page.ts`) als Tab-Wrapper für `<spieler-page>` und `<nutzer-page>`.

---

## Service-Schicht (`src/services/`)

Im Unterschied zum Portal kapselt das Dashboard Schreiboperationen, Bestätigungsdialoge und Echtzeit-Abonnements in dedizierten Services:

| Datei | Klasse | Basis / Muster | Verantwortung |
|---|---|---|---|
| `crud.service.ts` | `CrudService` | abstrakt | Einheitliche `create`/`update`/`delete`-Wrapper mit `NotificationHandler`-Toasts (`options.silent` optional), `MessageForm.delete()` und `watch()` über `SocketController`. |
| `socket.service.ts` | `SocketController` | Lit `ReactiveController` | Verwaltet `socketService.subscribe()`/`unsubscribe()` automatisch über `hostConnected()` / `hostDisconnected()`. |
| `katalog.service.ts` | `KatalogService` | `CrudService` | `katalogClient`-Mutationen, `["katalog"]`-Query-Invalidierung, `watch()` und `reorder()`. |
| `spieler.service.ts` | `SpielerService` | `CrudService` | `spielerClient`-Mutationen, `["spieler"]`-Invalidierung, `generateRegistrationCode()` und `removeRegistrationCode()`. |
| `strafe.service.ts` | `StrafeService` | `CrudService` | `strafeClient`-Mutationen, `watch()`, `isPaid()`, `togglePayment()`, `toggleBulkPayment()` und `insert()` (inkl. Löschen bei `<= 0`). |
| `termin.service.ts` | `TerminService` | `CrudService` | `terminClient`-Mutationen, `watch()`, `updateSpielerOrder()`, `toggleSpielerAttendance()`, `reorderSpieler()`, `addSpieler()`, `removeSpieler()`. |
| `transaction.service.ts` | `TransactionService` | `CrudService` | `create` und `deleteById` über `transactionClient`. |
| `terminstrafen.service.ts` | `TerminstrafenService` | Pub/Sub-Store | Reaktiver lokaler Zustand (`termin`, `katalog`, `spieler`, Sichtbarkeit, Sortierung, `insertStrafe`) für `/termin/:id`. |
| `spreadsheet.service.ts` | `TerminSpreadsheetService` | Standalone (`@e965/xlsx`) | Export (`Termin_<datum>.xlsx`) und Import (`.xlsx`/`.xls`/`.csv` mit ID-/Namens-Matching und Sequenzanlage). |
