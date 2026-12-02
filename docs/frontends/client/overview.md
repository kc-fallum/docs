---
title: Übersicht
description: Architektur, Public/Private-Weiche, Navigation, WebPush Service Worker und Routen des Portals (frontend-client)
sidebar_position: 1
---

# Portal (`frontend-client`)

Das **Portal** ist die Hauptanwendung unter `https://kcfallum.de` (Compose-Service `client`, intern und im Vite-Dev-Server auf Port `8080`, Nginx SPA-Fallback via `try_files $uri $uri/ /index.html`). Sie vereint die öffentliche Vereinsvorstellung für nicht angemeldete Besucher mit dem geschützten Mitgliederbereich.

Im Unterschied zu Dashboard und Gameserver verzichtet `frontend-client` auf separate `*.service.ts`- und `*.form.ts`-Schichten: Seiten greifen direkt auf `createQueryController` (`@tanstack/lit-query`), `@lit/task` sowie `@kc-fallum/frontend-lib`-Clients zu und delegieren komplexe Teilansichten an eigene Widgets unter `src/components/widgets/`.

---

## App-Shell & Public/Private-Weiche (`src/components/app/`)

- **Initialisierung (`src/index.ts`, `app.ts` `<app-root>`):** Beim Start lädt `loadSavedTheme()` und `initApp()`, während `<app-root>` parallel `authHandler.initPromise` sowie `appearanceClient.getSettings()` (`appearanceContext`, Fallback-Club `"KCFallum"`) abwartet. Bis zum Abschluss von `isAuthReady` erscheint ein Vollbild-Splash mit `<logo-widget>`.
- **Authentifizierungs-Weiche:**
  - **Nicht angemeldet:** `<app-root-public>` (`public.app.ts`) initialisiert einmalig Google One Tap (`ux_mode: "redirect"`, Ziel `${API_BASE_URL}/auth/google`) und zeigt die öffentliche Landing-Page ohne Zwangs-Redirect auf das SSO-Portal.
  - **Angemeldet:** `<app-root-private>` (`private.app.ts`) lädt per Lazy-Import die geschützten Seiten inklusive `<app-header>` und `<app-navigation>`.
  - **Sitzung abgelaufen (`unauthorized`):** Ein globales `window`-Event öffnet ein `ModalForm` (*„Sitzung abgelaufen“*) und leitet auf Bestätigung an `${SSO_BASE_URL}/users/login?redirect_uri=...` weiter.
  - **`/dashboard/:path*`:** Prüft `clientPermissions: dashboard:view` und leitet per `window.location.replace` ins Dashboard (bzw. bei fehlender Anmeldung zuerst über das SSO-Portal) weiter.

---

## Navigation, Cross-App-Links & Footer

- **Desktop-Header (`<app-header>`, `src/components/widgets/header/header.app.ts`):** Fixierte Leiste mit Vereinslogo, Clubnamen, Navigationslinks aus `src/navigation.config.ts` (`Home`, `Ranking`, `Termine`, `Katalog`, `Profil` — jeweils per `corePermissions` bzw. `authPermissions` gefiltert), optionalem *Dashboard*-Button (`clientPermissions: dashboard:view`) und `<avatar-widget>` → `/account`.
- **Mobile Navigation & Kompass-FAB (`<app-navigation>`, `src/components/widgets/navigation/navigation.app.ts`):** Unter `1024 px` wird die Bottom-Navigation eingeblendet. Zusätzlich öffnet das `<tab-widget>` (*Kompass*) externe App-Links je nach `clientPermissions` (`galerie:view`, `gameserver:view`, `email:view`, `dashboard:view`).
- **Footer (`<app-footer>`, `src/components/widgets/footer/footer.app.ts`):** Öffnet *Impressum* (`<impressum-widget>`), *Datenschutz* (`<datenschutz-widget>`) und *Kontakt* (`<contact-widget>`) in `MessageForm`-Dialogen und verlinkt extern auf PayPal (`https://paypal.kcfallum.de`), Gameserver, Galerie und die API-Dokumentation (`${SERVER_BASE_URL}/api-docs/`).

---

## WebPush Service Worker & Offline-Queue

- **`public/sw.js`:** Wird in `src/index.ts` registriert (`navigator.serviceWorker.register("/sw.js")`) und behandelt ausschließlich WebPush-Events (`push` → `showNotification()`, `notificationclick` → vorhandenes Fenster navigieren oder neu öffnen, `pushsubscriptionchange`-Log). Offline-Asset-Caching (`fetch`-Handler) oder ein Web-App-Manifest sind nicht vorhanden.
- **Offline-Queue:** `initApp()` aus `@kc-fallum/frontend-lib` fängt schreibende Anfragen bei HTTP `401` über `offlineService` im `localStorage` (`kc_queued_requests`) ab und spielt sie nach erneuter Anmeldung automatisch ab.

---

## Routen-Übersicht

| Pfad | Modus / Recht | Element | Beschreibung |
|---|---|---|---|
| `/` | Öffentlich (unauth.) | `<landing-page>` | [Startseite & Öffentlicher Bereich](./start-und-oeffentlich.md) |
| `/` | Privat (`core: termin:view`, sonst → `/account`) | `<home-page>` | [Startseite & Öffentlicher Bereich](./start-und-oeffentlich.md) |
| `/about` | Privat (`core: katalog:view`) | `<about-page>` | [Startseite & Öffentlicher Bereich](./start-und-oeffentlich.md) |
| `/termin` | Privat (`core: termin:view`) | `<termin-page>` | [Termine & Ranking](./termine-und-ranking.md) |
| `/ranking`, `/ranking/year/:year` | Privat (`core: kasse:view`) | `<ranking-page>` | [Termine & Ranking](./termine-und-ranking.md) |
| `/ranking/termin/:termin` | Privat (`core: termin:view`, Gast-Objektcheck) | `<ranking-page>` | [Termine & Ranking](./termine-und-ranking.md) |
| `/katalog` | Privat (`core: katalog:view`) | `<katalog-page>` | [Katalog & Spielerprofil](./katalog-und-profil.md) |
| `/profile`, `/profile/:id` | Privat (`auth: spieler:view`) | `<profile-page>` | [Katalog & Spielerprofil](./katalog-und-profil.md) |
| `/account` | Privat (jeder angemeldete Nutzer) | `<account-page>` | [Account & Einstellungen](./account.md) |

---

## Build-Umgebungsvariablen (`.env`)

`vite.config.ts` setzt `envDir` auf das Projektverzeichnis des Portals und liest drei Katalog-UUIDs für die Startseiten-Auswertungen:

| Variable | Verwendung |
|---|---|
| `VITE_PUMPEN_KATALOG_ID` | Ermittelt die „Pumpen“-Strafen im Widget `<last-termin-widget>` |
| `VITE_RUNDE_KATALOG_ID` | Zählt Runden-Strafen in `<home-page>` / `<last-termin-widget>` |
| `VITE_KLINGEL_KATALOG_ID` | Zählt Klingel-Strafen in `<home-page>` / `<last-termin-widget>` |
