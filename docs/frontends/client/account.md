---
title: Account & Einstellungen
description: Persönlicher Kontobereich mit Profilbild-Upload, Theme, Passkeys, WebPush und Kontolöschung
sidebar_position: 5
---

# Account & Einstellungen

## Account-Übersicht (`/account`, `<account-page>`)

`src/components/pages/account/account.page.ts` ist für jeden angemeldeten Benutzer ohne zusätzliche Rollenprüfung erreichbar (zugleich Fallback-Ziel, falls einem Nutzer für `/` das Recht `termin:view` fehlt). Die Seite abonniert `authHandler.onAuthStateChange`, lädt die persönlichen Einstellungen über `appearanceClient.getUserSettings()` und stellt das aktuelle Konto über `userContext` (`account.context.ts`) für acht vertikale Teilkomponenten bereit:

| Komponente | Datei | Funktion & Schnittstellen |
|---|---|---|
| `<account-header>` | `account.header.ts` | Zeigt `<avatar-widget>`, Benutzernamen, E-Mail und Anmeldeweg (`Google` / `Lokal`). Klick auf das Avatar öffnet ein `ModalForm` mit `<upload-input>` (`accept=".png,.jpg,.jpeg"`, max. `5 MB`); beim Speichern lädt `<account-page>` über `avatarClient.upload()`, verknüpft per `spielerClient.updateSpieler()`, invalidiert `["media", "avatars"]` und erneuert die Session via `authHandler.validateToken()`. |
| `<account-theme-toggle>` | `account.theme.ts` | Schaltet direkt zwischen `Hell` und `Dunkel` via `applyTheme()` um und persistiert die Wahl über `appearanceClient.updateUserSettings({ theme })`. |
| `<account-user-form>` | `account.user.ts` | Bearbeitet `username` (`VALIDATION_CONFIG.USERNAME`) und `email`. Bei nicht-lokalen (`GOOGLE`) Konten sind die Felder gesperrt. Für lokale Konten blendet bei geänderter oder unbestätigter E-Mail ein *Verifizieren*-Button `authClient.email.sendVerification({ email })` ein. |
| `<account-player-form>` | `account.spieler.ts` | Nur sichtbar, wenn `user.spieler` verknüpft ist. Teilt `spieler.name` in Vor- und Nachname (`minlength: 2`) samt optionalem Geburtsdatum und speichert Änderungen über `spielerClient.updateSpieler()`. |
| `<account-password-form>` | `account.password.ts` | Nur bei `AuthProvider.LOCAL` sichtbar; ohne hinterlegte E-Mail erscheint ein Warnhinweis und das Formular bleibt gesperrt. Prüft `VALIDATION_CONFIG.PASSWORD` und sendet über `authClient.account.changePassword()`. |
| `<account-passkey-form>` | `account.passkey.ts` | Lädt registrierte Passkeys über `@lit/task` (`authClient.webauthn.getPasskeys()`), unterstützt das Hinzufügen (`registerPasskey`) sowie das Löschen (`deletePasskey`). |
| `<account-notification-toggle>` | `account.messages.ts` | Kanalwahl zwischen *Aus* (`PushHandler.unsubscribe()`), *Browser* (`PushHandler.subscribe()` mit VAPID-Key aus `appearanceClient.getVapidPublicKey()` und Speicherung via `savePushSubscription()`) sowie *Email* (nur sichtbar bei `emailVerified === true`). Kategorie-Schalter (`<toggle-input variant="switch">`) steuern `strafen`, `termin` sowie für `Mitglied`er `membership` und `birthday`. |
| `<account-danger-zone>` | `account.session.ts` | Bietet trotz Dateinamen keine Session-Übersicht, sondern *Account löschen* (`MessageForm`-Warnung zu Medien, Servern und Postfach → `authClient.account.deleteAccount()`) sowie *Abmelden* (`authHandler.signOut()`). |
