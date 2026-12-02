---
title: Übersicht
description: Globales Erscheinungsbild (variables.css), persönliche Benutzereinstellungen, WebPush und Benachrichtigungs-Routing in backend-setting
sidebar_position: 1
---

# Settings Service (`backend-setting`)

`backend-setting` bündelt drei Aufgaben auf Port `3000` (Routen unter `/` und `/setting` gemountet, PostgreSQL-Datenbank `settings`):

1. **Globales Erscheinungsbild:** Vereinsname, Logo-Referenz und das dynamisch generierte Stylesheet `variables.css`.
2. **Persönliche Benutzereinstellungen & WebPush:** Farbschema, Benachrichtigungspräferenzen und Browser-Push-Subscriptions (`Setting` & `User`).
3. **Benachrichtigungs-Routing:** Zentraler RabbitMQ-Consumer, der eingehende `notification.dispatch`-Ereignisse anhand der Benutzereinstellungen filtert und als E-Mail- oder Push-Auftrag auf `notification.send` verteilt.

## Bereiche

| Bereich | Aufgabe | Details |
|---|---|---|
| **Globales Erscheinungsbild** | Dateibasierte Theme-Konfiguration, `variables.css`, Logo-Upload (`backend-media`) und `appearance.updated` | *(auf dieser Seite)* |
| **Benutzereinstellungen & Routing** | Entities `Setting` und `User`, WebPush-API unter `/user` und RabbitMQ-Verteilerlogik | [Benutzereinstellungen & Routing](./einstellungen.mdx) |

---

## Globales Erscheinungsbild (`config/appearance.config.ts`, `src/routes/appearance.routes.ts`)

### Dateibasierte Speicherung

Im Gegensatz zu persönlichen Benutzereinstellungen liegt die globale Erscheinungsbild-Konfiguration (`club`, Logo-IDs und `cssVariables` für `light`/`dark`) **nicht** in PostgreSQL, sondern in der lokalen JSON-Datei `data/appearance-config.json`. Fehlt die Datei beim Start oder schlägt das Parsen fehl, greift `loadConfig()` auf die fest einprogrammierten Standardwerte (`appearanceConfigDefaults`, Vereinsname `"KCFallum"`) zurück.

*Hinweis aus `docker-compose.prod.yml`:* Für den Container `settings-service` ist derzeit kein persistentes Docker-Volume auf `data/` gemountet — nach einem Container-Neubau startet der Service daher mit den Standardwerten, sofern kein Volume ergänzt wird.

### Dynamisches Stylesheet (`GET /variables.css`)

- `generateThemeCSS()` liefert `:root, [data-theme="light"]` sowie `[data-theme="dark"]` mit `Content-Type: text/css` und `Cache-Control: no-cache`.
- Alle Schlüssel aus `CSSVariables` werden per `toKebab()` von camelCase in CSS Custom Properties (`--color-...`) umgewandelt und mit `!important` ausgegeben.
- **Automatische Textkontraste:** Die drei Variablen `colorTextPrimary`, `colorTextDefault` und `colorTextSecondary` stehen bewusst **nicht** in `ALLOWED_CSS_VARIABLES`, lassen sich nicht über `PATCH /colors` überschreiben und werden immer als `contrast-color(var(--color-background)) !important;` erzeugt.

### Änderungen & Validierung (`settings:update`)

Schreibende Endpunkte erfordern `authenticate` sowie `requirePermission("settings", "update")` und speichern über `saveAppearanceConfig()`, das anschließend `appearance.updated` am RabbitMQ-Broker veröffentlicht:

- **`POST /club` (`updateclubSchema`):** Prüft Mindest-/Maximallänge und Zeichen des Vereinsnamens gegen `VALIDATION_CONFIG.CLUB_NAME` und antwortet mit `requiresRestart: true`.
- **`PATCH /colors` (`updateColorsSchema`):** Prüft `theme` (`"light"` | `"dark"`), die Whitelist `ALLOWED_CSS_VARIABLES` sowie einen gültigen Hex- (`#RGB`, `#RRGGBB`, `#RRGGBBAA`) oder `rgb()`/`rgba()`-Farbwert und antwortet mit `requiresRestart: false`.
- **`POST /logo` (`config/upload.config.ts`, `validateLogoUpload`):** Nimmt über Multer (`memoryStorage`, Feld `"logo"`, max. 1 Datei bis `MAX_AVATAR_FILE_SIZE`) ein JPEG, PNG oder WebP entgegen, löscht best-effort eine zuvor gesetzte `logoDocumentId` und lädt das neue Logo per `documentClient.upload()` in `backend-media` hoch.

---

## Konfiguration (Infisical / Compose-Environment)

| Variable | Zweck |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_DATABASE` | Verbindung zur PostgreSQL-Datenbank `settings` |
| `JWT_SECRET` | Verifikation eingehender Benutzer-JWTs (`authenticate`) |
| `SERVICE_SECRET` | Internes Shared Secret für `x-service-secret` |
| `RABBITMQ_URL` | Verbindung zum Message Broker (`profile.created`, `profile.deleted`, `notification.dispatch`, `notification.send`, `appearance.updated`) |
| `VAPID_PUBLIC_KEY` | Öffentlicher VAPID-Schlüssel für Browser-WebPush (ohne Auth unter `GET /user/vapid-public-key`; liefert HTTP `503`, wenn nicht gesetzt) |
| `AUTH_SERVER_URL` | URL des Auth-Service in der Compose-Konfiguration |
| `PORT`, `NODE_ENV`, `APP_VERSION` | HTTP-Port (`3000`), `synchronize`-Modus außerhalb `production` und Build-Version |
