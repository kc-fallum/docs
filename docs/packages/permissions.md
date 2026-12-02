---
title: Permissions & Auth
description: Rollen- und Prädikatmodell in shared, 3-Stufen-Auth im Backend und Rechteprüfung im Frontend
sidebar_position: 7
---

# Permissions & Auth

Berechtigungen werden einmalig in `@kc-fallum/shared` definiert und identisch sowohl in den Backend-Middlewares (`@kc-fallum/backend-lib`) als auch in den Frontend-Oberflächen (`@kc-fallum/frontend-lib`) ausgewertet.

---

## 1. Rollen- und Prädikatmodell (`@kc-fallum/shared`)

### Rollen & Status

- **Rollen (`Role`):** `ADMIN` (`"Admin"`), `KASSENWART` (`"Kassenwart"`), `STRAFENWART` (`"Strafenwart"`), `USER` (`"Spieler"`), `VISITOR` (`"Besucher"`).
- **Vereinsstatus (`Rang`):** `MEMBER`, `GUEST`, `VISITOR`.

### Domänen-Matrizen statt flacher Scope-Strings

Jeder Fachbereich definiert über `createPermissionChecker(rolesConfig)` eine typisierte Matrix aus `Resource → Action`. Jeder Eintrag ist entweder ein `boolean` oder ein Prädikat `(user, data?) => boolean` für kontextabhängige Prüfungen (z. B. Eigentümer- oder Rang-Checks).

`requiresData(user, resource, action)` erkennt dabei anhand der Prädikat-Signatur automatisch, ob vor der Auswertung ein konkretes Datenobjekt geladen werden muss.

| Checker (`@kc-fallum/shared/permissions`) | Zuständigkeitsbereich |
|---|---|
| `corePermissions` | Termine, Absagen, Strafen, Strafenkatalog, Beiträge, Kasse |
| `authPermissions` | Benutzerkonten, Rollen, Registrierungscodes, API-Keys |
| `clientPermissions` | Zugriff auf die Frontends (`main` [Portal], `dashboard`, `gameserver`, `email`, `galerie`) |
| `emailPermissions` | Versand und Support-Postfächer |
| `gameserverPermissions` | Minecraft-Server anhand 4-stufiger Rechte (`Banned < Visitor < Member < Operator`) |
| `mediaPermissions` | Alben und Bilder anhand objektbezogener `AccessRole` |
| `settingPermissions` | Design-, Katalog- und System-Einstellungen |
| `transactionPermissions` | Kassenbuchungen und Belege |

---

## 2. Backend-Authentifizierung (`createAuthMiddleware`)

`createAuthMiddleware(config)` (`@kc-fallum/backend-lib`) prüft eingehende HTTP-Requests in drei Stufen:

```mermaid
flowchart TD
    Req["Eingehender Request"] --> S{"x-service-secret?"}
    S -->|"gültig"| Admin["Synthetischer Admin-Kontext"]
    S -->|"ungültig"| R403["403 Forbidden"]
    S -->|"nicht gesetzt"| K{"x-api-key?"}
    K -->|"vorhanden"| Exchange["sessionClient.getToken(apiKey) -> 5-Min-JWT"]
    Exchange -->|"gültig"| KeyCtx["res.locals.apiKey + Besitzer-User"]
    Exchange -->|"ungültig"| R403
    K -->|"nicht gesetzt"| J{"JWT Cookie / Bearer?"}
    J -->|"gültig"| UserCtx["res.locals.user"]
    J -->|"fehlt"| R401["401 Unauthorized"]
    J -->|"ungültig"| R403
```

1. **`x-service-secret`:** Ausschließlich für interne Service-zu-Service-Kommunikation gedacht. **Wichtige Sicherheitsgrenze:** `backend-gateway` entfernt jeden eingehenden `x-service-secret`-Header vor dem Weiterleiten (`proxyReq.removeHeader("x-service-secret")`), sodass externe Clients diesen Pfad niemals erreichen können.
2. **`x-api-key`:** Tauscht den Schlüssel über `sessionClient.getToken(apiKey)` gegen ein kurzlebiges JWT (`5 Min.`), lädt `res.locals.apiKey` sowie den Besitzer und prüft die Scopes pro Bereich (`core`, `auth`, `transaction`, `gameserver`, `media`). Ein API-Key kann niemals mehr Rechte ausüben als sein Besitzer selbst.
3. **User-JWT:** Liest das Cookie `auth_token` oder den Header `Authorization: Bearer <token>`.

---

## 3. Durchsetzung im Backend (`createPermissionMiddleware`)

- **`requirePermission(resource, action, getData?)`:** Routen-Middleware zur Rechteprüfung.
  - Falls `getData(req, res)` angegeben ist, wird zuerst die Ziel-Entität geladen.
  - Verlangt das Prädikat ein Datenobjekt (`requiresData === true`), aber die Route liefert kein `getData`, bricht die Middleware sofort mit **HTTP `500`** ab (Schutz vor Fehlkonfiguration).
  - Bei Verweigerung antwortet die Middleware mit **HTTP `403`** (oder **`401`**, falls kein Benutzer vorliegt).
- **`checkPermission(user, resource, action, data?)`:** Synchrone Hilfsfunktion für bedingte Prüfungen innerhalb von Service-Methoden.

---

## 4. Prüfung im Frontend (`authHandler` & `@kc-fallum/shared`)

- **Grobe Rollenhierarchie:** `authHandler.hasRole(requiredRole)` prüft die lineare Rangfolge `VISITOR (-1) < USER (0) < STRAFENWART (1) < KASSENWART (2) < ADMIN (3)`.
- **Granulare & objektbezogene Rechte:** UI-Komponenten importieren dieselben Checker aus `@kc-fallum/shared` (re-exportiert über `@kc-fallum/frontend-lib`) und prüfen direkt gegen `authHandler.user`:

```ts
const canEdit = corePermissions.hasPermission(
  authHandler.user,
  "termin",
  "update",
  termin,
);
const canOpenDashboard = clientPermissions.hasPermission(
  authHandler.user,
  "dashboard",
  "view",
);
```
