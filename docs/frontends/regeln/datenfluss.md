---
title: Datenfluss, Asynchrone Zustände & Direktiven
description: Verbindliche Nutzung der API-Clients, @lit/task vs. TanStack Query, Zustands-Widgets, Lit-Direktiven, Berechtigungen und Notifications
sidebar_position: 2
---

# Datenfluss, Asynchrone Zustände & Direktiven

## Kein rohes `fetch()`

Sämtliche HTTP-Anfragen an das Backend laufen über die typisierten Clients aus `@kc-fallum/frontend-lib` (`terminClient`, `kasseClient`, `spielerClient`, `katalogClient`, `albumClient`, `serverClient`, `storageClient`, `authClient`, `appearanceClient`, usw.). Über alle fünf Frontends hinweg gibt es keine direkten `fetch()`-Aufrufe in den Anwendungen.

---

## Asynchrones Datenladen (`@lit/task` & TanStack Query)

Je nach Frontend kommen zwei etablierte Muster zum Einsatz:

- **`@lit/task` (`Task`):** Standard im **Dashboard** (dort regelmäßig mit Übergabe der geladenen Daten an `renderContent()`) und im **Gameserver** sowie in Teilen des Portals. Kapselt eine asynchrone Ladefunktion und rendert deklarativ über `.render({ pending, error, complete })` oder explizite Statusprüfungen (`TaskStatus`).
- **TanStack Query:**
  - **Portal** (u. a. Startseite, Katalog, Rangliste) und punktuell das **Dashboard** (`spieler.page.ts`) nutzen `createQueryController` (`@tanstack/lit-query`).
  - **Galerie** nutzt `@tanstack/react-query` (`useQuery`).
  - Alle Frontends teilen dabei die gemeinsame `queryClient`-Instanz aus `@kc-fallum/frontend-lib` (`5 Min.` `staleTime`, `refetchOnWindowFocus: true`, `retry: 1`) sowie die über `createQueryBuilder` definierten `*Queries`-Objekte.
- **SSO:** Nutzt weder `Task` noch TanStack Query, sondern führt Login-/Passkey-/Token-Aktionen direkt über `authClient` und `emailClient` aus.

---

## Standard-Zustands-Widgets (`@kc-fallum/components`)

Für Lade-, Warte- und Fehlerzustände werden die drei zentralen Widgets verwendet — maßgeblich sind die realen Komponenten-APIs:

| Tag | Verfügbare Properties / Attribute | Tatsächliches Verhalten |
|---|---|---|
| `<skeleton-widget>` | *(keine `@property`-Attribute)* | Rendert einen einzelnen animierten Platzhalter-Block, der Host-Maße und `border-radius` übernimmt. Für Listen/Karten werden mehrere Elemente via `repeat()`/`map()` und CSS/`style="..."` gerendert (ein `rows`-Attribut existiert nicht). |
| `<loading-widget>` | *(keine `@property`-Attribute)* | Kompakter Punkte-Ladeindikator für Inline- oder Aktionszustände. |
| `<error-widget>` | `title`, `description` | Zeigt Fehler-Titel und -Beschreibung (entfernt ein führendes `"Error:"`) sowie zwei feste Navigationsbuttons (*„Zurück“* und *„Startseite“*) über `routerContext`. Ein `retry`-Attribut gibt es nicht. |

---

## Lit-Direktiven statt verschachtelter Ternaries

Für Bedingungen, Listen und Zustandswechsel im Template werden Lit-Direktiven eingesetzt, um tief verschachtelte `?:`-Ausdrücke zu vermeiden:

- `when(condition, () => html`...`, () => html`...`)` für bedingte Teilbäume
- `repeat(items, (item) => item.id, (item) => html`...`)` für veränderliche Listen mit stabilem Schlüssel
- `map(items, (item) => html`...`)` für statische Listen ohne Umordnung
- `choose(value, [[caseA, () => ...], [caseB, () => ...]], fallback)` für Mehrfachverzweigungen (ergänzt durch `classMap` / `cache` bei Bedarf)

---

## Berechtigungen & Benachrichtigungen

- **Berechtigungen:** Alle UI-Aktionen und Route-Guards prüfen Rechte deklarativ gegen die geteilten RBAC-Helfer aus `@kc-fallum/shared` (`clientPermissions`, `corePermissions`, `gameserverPermissions`, `authPermissions`, `transactionPermissions`, `settingPermissions`, …):
  ```typescript
  corePermissions.hasPermission(authHandler.user, "termin", "create")
  ```
  Im Gameserver-Frontend stellt zusätzlich `instancePermissionContext` (`this.can("backup", "create")`) die instanzbezogene Rechteprüfung bereit. Die Galerie prüft global auf `Role.ADMIN` / `Rang.MEMBER` und pro Album auf `AccessRole` (`OWNER`, `EDITOR`, `UPLOAD`). Das Rollen-Enum umfasst `VISITOR`, `USER`, `STRAFENWART`, `KASSENWART` und `ADMIN`.
- **Toast-Benachrichtigungen:** Erfolgs-, Fehler-, Warn- und Info-Meldungen laufen einheitlich über `NotificationHandler.{success,error,info,warning}(message, duration)` aus `@kc-fallum/frontend-lib`. Der Handler feuert ein `CustomEvent("show-notification")` auf `window` (`3000 ms` Standarddauer), das von `<notification-widget>` in der jeweiligen Root-App angezeigt wird.
