---
title: Pakete & Ordneraufbau
description: Architektonische Aufteilung der fünf @kc-fallum/*-Pakete, ihre Ordnerstruktur und Querschnitts-Bausteine
sidebar_position: 2
---

# Pakete & Ordneraufbau

## Abhängigkeitsgraph

```mermaid
flowchart TD
    Shared["@kc-fallum/shared"]
    Minecraft["@kc-fallum/minecraft"]
    BackendLib["@kc-fallum/backend-lib"]
    FrontendLib["@kc-fallum/frontend-lib"]
    Components["@kc-fallum/components"]
    Backend["Backend Services & Runtime"]
    Frontend["Frontend Anwendungen"]
    Plugins["Minecraft Java Plugins"]

    Shared --> BackendLib
    Shared --> FrontendLib
    Shared --> Components
    FrontendLib -.->|"peer (routerContext)"| Components
    Components --> FrontendLib
    BackendLib --> Backend
    Minecraft --> Backend
    Minecraft --> Frontend
    Minecraft -.->|"schemas/* (jsonschema2pojo)"| Plugins
    FrontendLib --> Frontend
    Components --> Frontend
```

### Begründung der Aufteilung

- **`@kc-fallum/shared`** enthält nur umgebungsunabhängige Verträge (Validierung, Berechtigungen, Meldungen, Socket-Typen, Basis-Clients). Die einzige Runtime-Abhängigkeit ist `@simplewebauthn/types`.
- **`@kc-fallum/minecraft`** ist die zentrale Single Source of Truth für alle Minecraft-Modelle, JSON-Schemas (`schemas/*`), generierten TypeScript-Typen, DTOs und Broker-Routen (ersetzt das frühere `lib/shared/schema`).
- **`@kc-fallum/backend-lib`** kapselt serverseitige Infrastruktur (Express-Middlewares, TypeORM, Redis, RabbitMQ), damit keine Node- oder Datenbank-Abhängigkeiten in Browser-Bundles gelangen.
- **`@kc-fallum/frontend-lib`** bündelt die konkreten API-Clients, TanStack Query, Session-/Offline-State, Benachrichtigungen und die gemeinsame Vite-Konfiguration.
- **`@kc-fallum/components`** trennt UI-Bausteine und Design-Tokens sauber von der Anwendungslogik und ermöglicht das eigenständige Storybook unter [kc-fallum.github.io/components](https://kc-fallum.github.io/components/).

*(Hinweis: Datenmodelle und DTOs werden hier nicht einzeln dokumentiert, da sie direkt über die Backend-Entities und die Swagger-Spezifikation abgebildet sind.)*

---

## 1. `@kc-fallum/shared` (`packages/shared/shared-library`)

```text
src/
├── messages.config.ts              # successMessages und errorMessages je Domäne
├── validation.config.ts            # VALIDATION_CONFIG (Längen, Regex-Muster, Defaults)
├── validation-messages.config.ts   # VALIDATION_MESSAGES (deutsche Template-Meldungen)
├── upload.config.ts                # Dateigrößen-Limits und erlaubte MIME-Typen
├── config/
│   ├── config.ts                   # Umgebungs-Erkennung (prod/staging/test) & Base-URLs
│   ├── client.config.ts            # ClientOptions, Query-Serialisierung, Response-Parser
│   └── message-broker.config.ts    # MESSAGE_BROKER_ROUTES (Events & RPC)
├── permissions/                    # 8 Domänen-Checker (auth, client, core, email, gameserver, media, setting, transaction)
├── socket/                         # SubscriptionType, SocketEvent und Event-Interfaces
├── clients/                        # Abstrakter HttpClient + 24 Domänen-Clients
└── utils/                          # Reine Hilfsfunktionen (Datum, Env, Levenshtein, Version, Crafthead)
```

---

## 2. `@kc-fallum/backend-lib` (`packages/backend/backend-library`)

Exportiert `.` sowie `./testing` (`@kc-fallum/backend-lib/testing`) und re-exportiert TypeORM-Dekoratoren sowie die Clients aus `@kc-fallum/shared`.

```text
src/
├── middleware/
│   ├── auth.middleware.ts          # Authenticate (Service-Secret, API-Key, JWT), Socket-Auth, requirePermission
│   ├── error.middleware.ts         # Zentraler Express-errorHandler
│   └── validation.middleware.ts    # validate.body / .query / .params (Zod 4)
├── client/
│   ├── message.broker.ts           # MessageBroker (RabbitMQ Pub/Sub & RPC via amqplib)
│   ├── cache.service.ts            # CacheService (fail-open Redis JSON-Cache)
│   └── *.client.ts                 # Interne Service-Clients mit x-service-secret (avatar, document, settings, termin)
├── models/
│   ├── entities/entity.ts          # BaseEntity (UUID, createdAt, updatedAt-Historie)
│   ├── generic.dao.ts              # GenericDAO<T> Schnittstelle
│   ├── orm.generic.dao.ts          # TypeOrmGenericDAO<T> Implementierung
│   └── schemas/
│       ├── errors.ts               # Typisierte Fehlerklassen (InvalidError, ValidationError, NotFoundError, ...)
│       └── zod.*.ts                # Wiederverwendbare Zod-4-Schemas (auth, common, date, format, number, text)
├── config/
│   ├── auth.config.ts              # Cookie-/XSRF-Namen, JWT- & API-Key-Konfiguration
│   ├── appearance.config.ts        # Startup-Loader mit Retry & Backoff
│   ├── client.config.ts            # 22 vorkonfigurierte Backend-Client-Singletons
│   └── google.config.ts            # Google-Sheets-Konfiguration
├── testing/                        # createMockDAO / MockDAO & expectThrowsAsync
└── utils/                          # initializeDatabase(), startHttpServer(), cryptoUtils (bcrypt & SHA-256)
```

---

## 3. `@kc-fallum/frontend-lib` (`packages/frontend/frontend-library`)

Exportiert `.` (`./lib/index.js`, inklusive Re-Export von `@kc-fallum/shared`) sowie `./vite-config`.

```text
src/
├── app/
│   ├── app-init.ts                 # initApp(): Offline-Interceptor, Auth-Init, Theme-Sync, 401-Logout
│   ├── router.ts                   # Router auf Basis von @lit-labs/router + ContextProvider(routerContext)
│   └── theme.ts                    # loadSavedTheme() & applyTheme()
├── clients/                        # Vorkonfigurierte Client-Singletons & TanStack-Query-Factories (*Queries)
├── config/
│   └── vite.base.config.ts         # baseViteConfig (envDir, resolve.dedupe, manualChunks)
├── handler/
│   ├── api.handler.ts              # createQueryBuilder() für TanStack Query
│   ├── notification.handler.ts     # NotificationHandler (window CustomEvent "show-notification")
│   ├── push.handler.ts             # PushHandler (VAPID WebPush)
│   └── state.handler.ts            # AuthHandler / authHandler Singleton
├── service/
│   └── offline.service.ts          # Offline-Queue für fehlgeschlagene Schreib-Requests in localStorage
└── utils/                          # socketService, AuthSocketService, Currency/iCal/Clipboard/Theme-Utils
```

---

## 4. `@kc-fallum/components` (`packages/frontend/components`)

Exportiert `.`, rund 50 granulare Komponenten-Subpaths sowie die zentralen CSS-Einstiegspunkte (`variables.css`, `icons.css`, `root.css`, `style.css`). Visuelle Beispiele stehen im [Storyboard Components](https://kc-fallum.github.io/components/).

```text
src/
├── variables.css / root.css        # Design-Tokens (Spacing, Farben, Radien, Breakpoints) & Global-Reset
├── assets/                         # FontAwesome Icons & Webfonts (icons.css)
├── context/router.context.ts       # IRouter-Schnittstelle & routerContext (@lit/context)
├── controllers/shortcut.controller.ts # ShortcutController (globale Tastaturkürzel mit Input-Schutz)
├── types/form.types.ts             # InputType, FormItem, FormResult & Options-Interfaces
└── components/
    ├── compositores/               # Wiederverwendbare Bausteine (BaseWidget, BaseInput, form/, table/, chart/, bar/, container/, item/, layout/, shortcut/)
    └── widget/                     # Seiten- und Bereichs-Widgets (<page-layout>, <skeleton-widget>, <error-widget>, <sidebar-widget>, <file-editor>, <file-manager>, ...)
```

---

## 5. `@kc-fallum/minecraft` (`lib/shared/minecraft-library`)

Exportiert `.` (`./dist/index.js`) sowie `./schemas/*` (`./schemas/*`) für die Java-POJO-Generierung in den Minecraft-Plugins.

```text
├── schemas/                        # JSON-Schemas (Single Source of Truth für TS & Java)
├── scripts/generate-ts.mjs         # Generiert src/generated/models.ts aus schemas/
└── src/
    ├── config/
    │   ├── broker.routes.ts        # RabbitMQ-Routen für Runtime & Plugins
    │   └── system.config.ts        # SYSTEM_CONTAINERS & isSystemContainer()
    ├── dto/                        # InstanceDTO, RuntimeDTO
    ├── generated/models.ts         # Generierte TypeScript-Interfaces & Enums
    ├── schemas/zod.runtime.ts      # Zod-4-Validierungsschemas für Runtime-Requests
    └── utils/minecraft.utils.ts    # Gemeinsame Minecraft-Hilfsfunktionen
```

---

## Weitere Querschnitts-Bausteine im Überblick

| Baustein | Paket | Architektur-Aufgabe |
|---|---|---|
| **`CacheService`** | `@kc-fallum/backend-lib` | Fail-open Redis-JSON-Cache (`300 s` Standard-TTL); fällt Redis aus, degradieren Zugriffe automatisch auf Cache-Miss ohne Service-Absturz. |
| **`BaseEntity` & `TypeOrmGenericDAO`** | `@kc-fallum/backend-lib` | Einheitliche UUID-IDs, Audit-Zeitstempel (`createdAt` / `updatedAt[]`), Filter-Feld-Whitelisting und Limit-Deckelung (`max. 1000`). |
| **`initApp` & `Router`** | `@kc-fallum/frontend-lib` | Zentrale App-Initialisierung und Bereitstellung von `routerContext` via `@lit/context`, sodass Widgets ohne harte Kopplung navigieren können. |
| **`baseViteConfig`** | `@kc-fallum/frontend-lib/vite-config` | Erzwingt `resolve.dedupe` für `lit`, `@lit/context`, `@tanstack/*` und `@kc-fallum/*`, damit Kontext-Tokens und Singletons im Bundle eindeutig bleiben. |
| **`<page-layout>` & `<table-widget>`** | `@kc-fallum/components` | Standard-Seitenrahmen (Desktop-Header-Actions vs. Mobile-FAB) sowie Light-DOM-Tabelle mit automatischer mobiler `<list-item>`-Darstellung über `MobileSlotRole`. |
| **`testing`** | `@kc-fallum/backend-lib/testing` | Stellt `createMockDAO<T>()` (typisierte Sinon-Stubs) und `expectThrowsAsync()` für isolierte Backend-Tests bereit. |
| **`schemas/*` & `models.ts`** | `@kc-fallum/minecraft` | Gemeinsame Minecraft-JSON-Schemas als Single Source of Truth für TypeScript (`json-schema-to-typescript`) und Java (`jsonschema2pojo`). |
