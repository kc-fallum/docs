---
title: Übersicht
description: Verantwortlichkeiten, Sessions, Google OAuth, OIDC-Provider, QuickMail-Sync und Konfiguration von backend-auth
sidebar_position: 1
---

# Auth Service (`backend-auth`)

`backend-auth` verwaltet Benutzerkonten, Authentifizierung, OIDC, Passkeys, API-Keys sowie die führenden Spieler-Stammdaten (PostgreSQL-Datenbank `auth`, intern Port `3000`).

## Entity-Bereiche

| Bereich | Aufgabe | Details |
|---|---|---|
| **Nutzer & Anmeldung** | Konten, lokale Registrierung/Login, Magic-Link, E-Mail-Verifizierung und Passwort-Reset | [Nutzer & Anmeldung](./nutzer.mdx) |
| **Spieler (Stammdaten)** | Führende Mitgliederdaten, Registrierungscodes, Google-Sheets-Erstimport und RabbitMQ-Sync | [Spieler](./spieler.mdx) |
| **WebAuthn / Passkeys** | Passwortlose FIDO2-Anmeldung über `@simplewebauthn/server` | [WebAuthn / Passkeys](./webauthn.mdx) |
| **API-Keys** | Gehashte Maschinen-Schlüssel, Berechtigungsmatrizen und 5-Minuten-JWT-Tausch | [API-Keys](./apikey.mdx) |

---

## Übergreifende Mechanismen

### Zustandslose JWT-Sessions (`SessionService`)

- Bei erfolgreicher Anmeldung signiert `SessionService` ein `30 Tage` gültiges **HS256-JWT** (`{ id, role, emailVerified, spieler: { id, rang, membership } }`) und setzt es im `httpOnly`-Cookie `auth_token` (`sameSite: lax`; in Produktion `secure: true` und Domain `.kcfallum.de`).
- Der Service nutzt keinen Redis-Session-Store. Beim Session-Check (`GET /session`) wird die JWT-Signatur geprüft, der aktuelle `User` samt `Spieler` aus PostgreSQL geladen und das Cookie rolling um weitere `30 Tage` verlängert.

### Google OAuth (`config/passport.config.ts` & `oauth.routes.ts`)

- Verwendet `passport-google-oauth20` (Scope `["profile", "email"]`).
- Schutz gegen OAuth-CSRF: Beim Start setzt der Endpunkt ein `oauth_csrf`-Cookie (`10 Min.`) mit einem Zufalls-Nonce und kodiert `{ code, nonce }` Base64URL-sicher in den OAuth-`state`.
- Bestehende Google-Konten werden direkt angemeldet; für eine Erstanmeldung über Google ist ein gültiger `registrierungscode` im `state` erforderlich.

### OpenID Connect Provider (`oidc-provider`, `src/config/oidc.config.ts`)

- Stellt unter `${SERVER_BASE_URL}/oidc` einen OIDC-Provider (`authorization_code` + `refresh_token`) bereit.
- **Interaktion:** Besteht noch keine Portal-Session, leitet `/oidc/login/:uid` auf `${SSO_BASE_URL}/users/login` weiter; danach prüft `OidcService` die Client-spezifische Berechtigung über `authPermissions`.
- **Scopes & Claims:** `openid` (`sub`), `email` (`email`, `email_verified`), `profile` (`username`, `role`, `spieler_id`).
- **Registrierter Client:** `beszel` (für [status.kcfallum.de](https://status.kcfallum.de/), erfordert die Berechtigung `status:view`).

### Cross-Device Socket.IO (`config/socket.config.ts`)

- Clients verbinden auf Raum `auth:<requestId>` (`SubscriptionType.AUTH`).
- Bestätigt der Benutzer auf einem zweiten Gerät eine E-Mail-Verifizierung (`EMAIL_VERIFIED`) oder einen Magic-Link (`MAGIC_LINK_VERIFIED`), benachrichtigt der Service das wartende Ursprungsgerät in Echtzeit. Beim Magic-Link überträgt das Event ein `5 Minuten` gültiges `exchangeToken`, das über `POST /exchange-token` in eine reguläre `30-Tage`-Session getauscht wird.

### QuickMail-Synchronisation (`src/client/quickmail.client.ts`)

- `QuickMailClient` verwaltet `@kcfallum.de`-Postfächer über `x-service-secret` am Worker `quickmail` (`create` / `update` / `delete`, Fehler werden protokolliert ohne den Auth-Ablauf zu blockieren):
  - **Anlage:** nach erfolgreicher E-Mail-Verifizierung, wenn `spieler.rang === "Mitglied"` (`Rang.MEMBER`), oder wenn ein Admin diesen Rang setzt.
  - **Aktualisierung:** bei Namens- oder Rollenänderung (Admin-Flag).
  - **Löschung:** bei Entzug von `Rang.MEMBER` oder Löschung des Spielers.

### Geburtstags-Cron (`src/db.ts`)

- Abonniert `cron.daily` über RabbitMQ, prüft bei allen Nutzern `spieler.geburtsdatum` gegen das Tagesdatum und sendet Treffer als `NotificationTypes.BIRTHDAY` an `notification.dispatch`.

---

## Konfiguration (Infisical `/auth`)

| Variable | Zweck |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_DATABASE` | Verbindung zur PostgreSQL-Datenbank `auth` |
| `JWT_SECRET` | HS256-Secret für Session-, Exchange- und API-Key-JWTs |
| `SERVICE_SECRET` | Internes Secret für `x-service-secret` und QuickMail-Sync |
| `RABBITMQ_URL` | Verbindung zum Message Broker (`profil.*`, `notification.send`, `cron.daily`, `notification.dispatch`) |
| `WEBAUTHN_RP_ID` | Relying-Party-Domain für Passkeys |
| `EMAIL_USER`, `COOKIE_DOMAIN`, `NODE_ENV` | Absender-/Kontaktadresse und Cookie-Flags |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` | Google OAuth 2.0 Credentials |
| `GOOGLE_SHEETS_ID` | Google-Sheet-ID für den einmaligen Spieler-Erstimport (`secrets/migration-account.json`) |
| `BESZEL_OIDC_CLIENT_SECRET`, `BESZEL_REDIRECT_URI` | Aktiviert den OIDC-Client `beszel` |
