---
title: Übersicht & Schutzmechanismen
description: Das API-Gateway als zustandsloser Weiterleitungs- und Schutzservice
sidebar_position: 1
---

# Gateway (`backend-gateway`)

`backend-gateway` ist ein zustandsloser **Weiterleitungs- und Schutzservice** ohne eigene Datenbank. Es bildet den einzigen öffentlichen Einstiegspunkt (`api.kcfallum.de`, intern Port `3000`) für alle HTTP-, OIDC- und Socket.IO-Anfragen an das Backend.

---

## Aufgaben

- **Weiterleitung im internen Netz:** Leitet API-, OIDC- und WebSocket-Anfragen an die jeweiligen Container-Services weiter (`auth`, `core`, `transaction`, `media`, `setting`, `email`, `gameservice`).
- **Cookie-Vereinheitlichung:** Schreibt Cookie-Domains in Produktion und Staging auf `.kcfallum.de` (`path: /`) um, damit Anmeldungen vom SSO-Portal über alle Vereins-Subdomains hinweg gelten.
- **Socket.IO-Routing:** Verteilt HTTP-Polling und WebSocket-Upgrades dynamisch anhand der Anfrageparameter (`requestId` bzw. `/ws/auth` → `auth-service`, `targetId` bzw. `gameserver` → `gameserver-service`, Standard → `core-service`).
- **Header-Abschirmung:** Entfernt vor jeder Weiterleitung den internen Header `x-service-secret`, sodass externe Aufrufer diesen Vertrauenspfad niemals fälschen können.
- **Zentrale Übersichtspunkte:** Aggregiert unter `GET /health` den Zustand aller sieben nachgelagerten Services und stellt unter `/api-docs` die Swagger-UI bereit.

---

## Schutzmechanismen (`securityMiddleware`)

Jede eingehende Anfrage durchläuft am Gateway eine feste Kette aus vier Schutzschichten:

```mermaid
flowchart LR
    Req["Anfrage"] --> CORS["1. CORS"]
    CORS --> Helmet["2. Helmet & CSP"]
    Helmet --> CSRF["3. CSRF-Schutz"]
    CSRF --> Limit["4. Speed- & Rate-Limiter (Prod)"]
    Limit --> Proxy["Weiterleitung (ohne x-service-secret)"]
```

### 1. CORS (`config/cors.config.ts`)

- Beschränkt Browser-Anfragen im Produktionsbetrieb auf die erlaubten Ursprünge (`CORS_ORIGIN`).
- Lässt Cookies (`credentials: true`) sowie die Standard- und CSRF-Header zu und cached Preflights (`OPTIONS`) 24 Stunden.

### 2. Security-Header & CSP (`helmet` + `config/csp.config.ts`)

- Setzt HSTS (`maxAge: 31536000`, `includeSubDomains`, `preload`), `noSniff`, `xssFilter`, `Referrer-Policy: strict-origin-when-cross-origin` und deaktiviert DNS-Prefetch.
- Aktiviert außerhalb von `NODE_ENV=development` eine Content Security Policy (`cspDirectives`), die unter anderem WebSockets (`wss://kcfallum.de`, `wss://api.kcfallum.de`) sowie Google Sign-In (`accounts.google.com`) zulässt.

### 3. CSRF-Schutz (`src/middleware/csrf.middleware.ts`)

- Stellt automatisch ein lesbares Cookie `XSRF-TOKEN` (`httpOnly: false`, `sameSite: lax`) für das Double-Submit-Verfahren aus.
- **Ausnahmen:** Sichere Methoden (`GET`, `HEAD`, `OPTIONS`) sowie reine API-Aufrufe mit `x-api-key` oder `Authorization`-Header (ohne `auth_token`-Cookie) passieren ohne Prüfung.
- **Prüfung schreibender Browser-Anfragen:**
  - `Sec-Fetch-Site: cross-site` wird mit HTTP `403` blockiert.
  - Ein gesetzter `Origin`-Header wird gegen `isOriginAllowed()` geprüft.
  - Sendet der Client `X-CSRF-Token` oder `X-XSRF-Token`, muss der Wert exakt mit dem Cookie `XSRF-TOKEN` übereinstimmen.

### 4. Drosselung & Rate-Limiting (`src/middleware/rate-limit.middleware.ts`)

- **Global (aktiv bei `NODE_ENV=production`):**
  - `speedLimiter`: verzögert ab `500` Anfragen pro `15 Minuten` und IP linear um jeweils `100 ms`.
  - `rateLimiter`: begrenzt auf maximal `2000` Anfragen pro `15 Minuten` und IP.
- **Sensible Auth-Aktionen (immer aktiv):**
  - Login: `5` Fehlversuche pro `15 Minuten` (`skipSuccessfulRequests: true`)
  - Registrierung: `3` Versuche pro Stunde
  - Passwort-Reset: `3` Versuche pro Stunde
  - E-Mail-Verifizierung: `5` Versuche pro Stunde

Weiter zur Einrichtung: [Konfiguration](./configuration.md).
