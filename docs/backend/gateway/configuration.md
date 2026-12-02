---
title: Konfiguration
description: Konfigurationsdateien und Umgebungsvariablen zur Steuerung der Schutz- und Weiterleitungsregeln im Gateway
sidebar_position: 2
---

# Gateway: Konfiguration

Alle Schutzmechanismen werden über drei dedizierte Konfigurationsmodule und die Umgebungsvariablen in Infisical (`/gateway`) gesteuert.

---

## 1. CORS einstellen (`config/cors.config.ts`)

- **Zulässige Frontends:** Alle produktiven Frontend-Domains werden kommagetrennt in der Infisical-Variable `CORS_ORIGIN` gepflegt.
- **Subdomain-Regel (`isOriginAllowed`):** In Produktion akzeptiert das Gateway alle Ursprünge aus `CORS_ORIGIN` sowie automatisch jede Subdomain unter `.kcfallum.de`. Außerhalb von `production` (lokale Entwicklung) sind alle Ursprünge erlaubt.
- **Erlaubte / freigegebene Header:** Neue benutzerdefinierte Request-Header müssen in `allowedHeaders`, lesbare Response-Header (wie `X-RateLimit-*`) in `exposedHeaders` eingetragen werden.

---

## 2. Content-Security-Policy pflegen (`config/csp.config.ts`)

- `CORS_ORIGIN` wird automatisch in `connectSrc` und `frameAncestors` übernommen.
- Werden im Frontend neue externe Dienste eingebunden (z. B. ein externer CDN, OAuth-Anbieter oder Bild-Host), müssen deren Ursprünge in den passenden Direktiven ergänzt werden:
  - `connectSrc` für API-, Fetch- und WebSocket-Ziele
  - `imgSrc` für externe Bildquellen
  - `scriptSrc` / `scriptSrcElem` und `styleSrc` für externe Skripte/Styles
  - `frameSrc` / `frameAncestors` für eingebettete Frames
- Bei `NODE_ENV=development` ist die CSP komplett deaktiviert.

---

## 3. Rate-Limits & Proxy-Vertrauen (`src/middleware/rate-limit.middleware.ts` & `src/app.ts`)

- **Auth-Limits:** Fensterdauer (`windowMs`) und Maximalzahl (`max`) für Login, Registrierung und Passwort-Reset liegen im `RATE_LIMIT`-Objekt; E-Mail-Verifizierung direkt im `emailVerificationRateLimiter`.
- **Globale Grenzen:** `speedLimiter` (`delayAfter: 500`) und `rateLimiter` (`max: 2000`) greifen ausschließlich bei `NODE_ENV=production`.
- **Proxy-Vertrauen:** In `src/app.ts` muss `app.set("trust proxy", 1)` gesetzt bleiben, damit Express hinter dem Cloudflare Tunnel die echte Client-IP (`X-Forwarded-For`) für Rate-Limits auswertet und nicht alle Nutzer unter der Tunnel-IP drosselt.

---

## 4. CSRF- & Cookie-Verhalten (`src/middleware/csrf.middleware.ts` & `src/routes/index.routes.ts`)

- **`NODE_ENV` (`production` / `staging`):** Aktiviert automatisches Domain-Rewriting der Cookies auf `.kcfallum.de` und erzwingt `secure: true` auf dem `XSRF-TOKEN`-Cookie.
- **`COOKIE_DOMAIN` & `COOKIE_SECURE`:** Steuern außerhalb von Produktion/Staging (z. B. lokal auf `localhost`), auf welche Domain das CSRF-Cookie gebunden wird und ob HTTPS erforderlich ist.

---

## 5. Umgebungsvariablen (Infisical `/gateway`)

| Variable | Zweck |
|---|---|
| `PORT` | Interner HTTP-Port des Gateways (Standard: `3000`) |
| `NODE_ENV` | Laufzeitumgebung (`development`, `staging`, `production`) — steuert CSP, Rate-Limits und Cookie-Flags |
| `APP_VERSION` | Build-/Commit-Version für die Ausgabe in `GET /health` |
| `CORS_ORIGIN` | Kommagetrennte Liste erlaubter Frontend-Ursprünge |
| `COOKIE_DOMAIN` | Ziel-Domain für Cookies (`localhost` lokal, `.kcfallum.de` in Produktion) |
| `COOKIE_SECURE` | Erzwingt `Secure`-Flag bei Cookies (`true`/`false`) |
| `AUTH_SERVER_URL` | Interne Basis-URL zu `backend-auth` |
| `CORE_SERVER_URL` | Interne Basis-URL zu `backend-core` |
| `TRANSACTION_SERVER_URL` | Interne Basis-URL zu `backend-transaction` |
| `MEDIA_SERVER_URL` | Interne Basis-URL zu `backend-media` |
| `SETTINGS_SERVER_URL` | Interne Basis-URL zu `backend-setting` |
| `GAMESERVER_SERVER_URL` | Interne Basis-URL zu `backend-gameservice` |
| `EMAIL_SERVER_URL` | Interne Basis-URL zu `backend-email` |
