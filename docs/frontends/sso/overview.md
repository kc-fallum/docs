---
title: Übersicht
description: Session-Weiche, redirect_uri-Handling, Routen und Hilfsservices des SSO-Frontends (frontend-sso)
sidebar_position: 1
---

# SSO (`frontend-sso`)

Das **SSO**-Frontend bildet die zentrale Anmelde-, Registrierungs- und Verifizierungs-Oberfläche unter `https://auth.kcfallum.de` (Compose-Service `sso`, Nginx und Vite-Dev-Server Port `8000`). Technisch basiert es auf **Lit 3**, `@lit-labs/router` und `@simplewebauthn/browser`; auf `@lit/task` und TanStack Query verzichtet es bewusst zugunsten direkter Aufrufe auf `authClient`, `emailClient`, `sessionClient` und `webauthnClient`.

---

## Session-Weiche & `redirect_uri` (`src/components/app/app.ts`)

- **Automatischer Redirect für eingeloggte Nutzer (`getAuth`):** Beim Aufruf von `/users/login`, `/users/register` oder `/users/reset` sichert `<app-root>` zunächst einen optionalen `?redirect_uri=...`-Parameter im `sessionStorage` (`auth_redirect_uri`) und prüft über `authClient.session.validateToken()`, ob bereits eine gültige Sitzung vorliegt. Ist das der Fall, leitet die Anwendung sofort zur Ziel-URL weiter (Fallback: `CLIENT_BASE_URL`).
- **Fallback-Route (`/*`):** Unbekannte Pfade lösen ebenfalls `getAuth()` aus und leiten nicht angemeldete Besucher auf `/users/login` weiter.
- **Globales Feedback:** `<notification-widget>` hängt zentral in `<app-root>`.

---

## Routen-Übersicht

| Pfad | Query-Parameter | Verarbeitung / Komponente |
|---|---|---|
| `/users/login` | `redirect_uri`, `error` | Lazy-Load `<login-page>` ([Anmelde- & Registrierungsabläufe](./flows.md#1-anmeldung-userslogin-login-page)) |
| `/users/register` | `code`, `redirect_uri` | Lazy-Load `<register-page>` ([Anmelde- & Registrierungsabläufe](./flows.md#2-registrierung-usersregister-register-page)) |
| `/users/reset` | `token`, `redirect_uri` | Lazy-Load `<reset-page>` ([Anmelde- & Registrierungsabläufe](./flows.md#3-passwort-reset-usersreset-reset-page)) |
| `/verify-email` | `token`, `requestId` | Ruft `emailClient.verifyEmail({ token, requestId })` direkt in der Route auf, setzt `RegistrationHandler.reset()` zurück, zeigt einen Toast und navigiert auf `/`. Ohne `token` erscheint `<error-widget>`. |
| `/verify-magic-link` | `token`, `requestId` | Prüft in `enter()` `authClient.email.verifyMagicLink({ token, requestId })` und leitet anschließend an `redirect_uri` / `CLIENT_BASE_URL` weiter (bei Fehler auf `/users/login?error=magic_link_invalid`). |

---

## Services & Hilfsklassen

| Datei | Klasse | Aufgabe |
|---|---|---|
| `src/services/auth-flow.service.ts` | `AuthFlowService` | Kapselt `requestPasswordReset()`, `sendMagicLink()`, `verifyCode()`, `finalizeLogin()` sowie `listenForMagicLink()` (WebSocket via `AuthSocketService` → wartet auf `SocketEvent.MAGIC_LINK_VERIFIED` und tauscht das `exchangeToken`). |
| `src/services/event.service.ts` | `EventService` | Versendet einheitlich `CustomEvent`s (`bubbles: true`, `composed: true`) aus Formular-Widgets über Shadow-DOM-Grenzen hinweg. |
| `src/utils/registration.utils.ts` | `RegistrationHandler` | Hält den mehrstufigen Registrierungsstatus (`code`, `credentials`, optional `verify`, `passkey`) samt Schritt-Validierung und Vor-/Zurück-Navigation. |
| `src/utils/auth.utils.ts` | `AuthUtils` | Wertet OAuth-Fehlercodes im URL-Hash (`#error=server_error \| oauth_failed \| authentication_failed \| user_not_found`) per `NotificationHandler` aus und bereinigt den Hash via `history.replaceState`. |
