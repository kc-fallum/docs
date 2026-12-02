---
title: Anmeldung, Registrierung & Passwort-Reset
description: Abläufe und Widget-Aufbau von Login, Passkey-Autofill, Magic Link, mehrstufiger Registrierung und Passwort-Reset
sidebar_position: 2
---

# Anmeldung, Registrierung & Passwort-Reset

Alle drei Seiten teilen das gemeinsame Layout (`src/components/pages/auth.page.css`) samt Schritt-Header und schalten ihre Unterformulare unter `src/components/widgets/` per Zustand um.

---

## 1. Anmeldung (`/users/login`, `<login-page>`)

`src/components/pages/login/login.page.ts` verwaltet drei Ansichten (`"login"` | `"email-request"` | `"verify"`):

- **Zugangsdaten (`<login-form-widget>`):** Anmeldung mit Benutzername/E-Mail und Passwort über `authHandler.signIn()`. Bei ungültigen Eingaben markiert `showHint` die Felder ohne Seitenwechsel.
- **Passkey-Autofill (Conditional Mediation):** Beim Einbinden der Seite prüft `initConditionalPasskey()` auf `PublicKeyCredential.isConditionalMediationAvailable()`, lädt `webauthnClient.getAuthenticationOptions("")` und startet `startAuthentication({ useBrowserAutofill: true })` (gekoppelt an `autocomplete="username webauthn"`). Wird die Seite verlassen, bricht ein `AbortController` die laufende Abfrage ab.
- **Google OAuth:** Klick auf den Google-Button stößt `sessionClient.oAuth()` an; mögliche Rücksprung-Fehler im `#error=`-Hash verarbeitet `AuthUtils.handleOAuthHashError()`.
- **Passwortlos per Magic Link (`<reset-form-widget mode="login">` → `<magic-link-verify-widget>`):** Sendet über `AuthFlowService.sendMagicLink()` eine E-Mail und lauscht per `AuthSocketService` auf die Bestätigung von einem anderen Gerät (`exchangeToken()` → Redirect) oder unterstützt den direkten Klick auf `/verify-magic-link`.
- **Rechtliches im Footer:** Buttons für *Impressum* (`<impressum-widget>`) und *Datenschutz* (`<datenschutz-widget>`) öffnen jeweils ein `MessageForm`.

---

## 2. Registrierung (`/users/register`, `<register-page>`)

`src/components/pages/register/register.page.ts` führt durch bis zu vier Schritte (`RegistrationHandler`):

1. **Einladungscode (`code`, `<register-code-form-widget>`):** Erwartet den 8-stelligen alphanumerischen Registrierungscode im `<otp-input>` (wird `?code=...` aus einem Dashboard-QR-Code übergeben, ist das Feld vorbelegt) und prüft ihn via `authClient.session.validateRegistrationCode()`.
2. **Kontodaten (`credentials`, `<register-credentials-form-widget>`):** Erfasst Benutzername, Passwort und optionale E-Mail-Adresse und legt das Konto über `authClient.session.signUp()` an (`isAccountCreated` verhindert Doppelanlagen bei späteren Korrekturen). Alternativ startet der Google-Button die OAuth-Registrierung mit hinterlegtem Code (`authClient.session.oAuth(code)`).
3. **E-Mail-Bestätigung (`verify`, `<register-verify-form-widget>`):** Wird nur betreten, wenn im vorigen Schritt eine E-Mail angegeben wurde. Erlaubt sowohl die Eingabe des 6-stelligen numerischen Codes (`authClient.email.verifyEmail`) als auch das Bestätigen auf einem zweiten Gerät per `AuthSocketService` (`SocketEvent.EMAIL_VERIFIED`).
4. **Passkey optional (`passkey`, `<register-passkey-form-widget>`):** Bietet `webauthnClient.registerPasskey(username)` oder den direkten Abschluss auf `auth_redirect_uri` bzw. `/`.

---

## 3. Passwort-Reset (`/users/reset`, `<reset-page>`)

`src/components/pages/reset/reset.page.ts` unterstützt drei Zustände (`"request"` | `"verify"` | `"set-password"`):

- **Ohne `?token=...` (`request` / `verify`):** `<reset-form-widget mode="reset">` fordert über `AuthFlowService.requestPasswordReset()` eine Reset-E-Mail an (mit Rückkehr nach `/users/login`) oder wechselt alternativ über `sendMagicLink()` in die Warteansicht (`<magic-link-verify-widget>`).
- **Mit `?token=...` (`set-password`):** Stammt der Aufruf aus einer Reset-E-Mail oder einem vom Admin im Dashboard erzeugten 24-Std.-Reset-QR-Code, öffnet sofort `<password-form-widget>` und speichert das neue Passwort per `authClient.email.resetPassword({ token, newPassword })` mit anschließender Weiterleitung auf `/users/login`.
