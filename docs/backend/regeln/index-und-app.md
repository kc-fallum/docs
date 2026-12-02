---
title: Aufbau von index & app
description: Verbindliche Trennung zwischen Prozess-Einstieg (app.ts), Datenbank-Bootstrap (db.ts) und Routen-Index (index.routes.ts)
sidebar_position: 2
---

# Aufbau von `index` & `app`

Jeder Microservice trennt die HTTP-Konfiguration strikt vom Datenbank-Bootstrap und vom zentralen Routen-Index. Dadurch bleiben Startreihenfolge, Fehlerbehandlung und Authentifizierung in allen Diensten identisch.

---

## 1. Prozess-Einstiegspunkt (`src/app.ts`)

Das erste Import-Statement in `src/app.ts` ist immer `import "reflect-metadata";` (erforderlich für TypeORM-Dekoratoren).

### Reihenfolge in `configureApp(app)`

1. Body-Parser mit Größenlimit (`express.json({ limit: "16kb" })`, `express.urlencoded({ extended: true, limit: "16kb" })`)
2. `cookieParser()`
3. Swagger-UI unter `/api-docs` (`swagger-output.json`)
4. Standardisierter Health-Check unter `GET /health` (`status`, `service`, `version`, `timestamp`, `uptime`)
5. Zentraler Routen-Index: `app.use("/", routes)`
6. Zentraler `errorHandler` aus `@kc-fallum/backend-lib` als allerletzte Middleware

### Start-Sequenz in `start()`

1. `configureApp(app)`
2. `await startDB(app)`
3. Optionale Initial-Migration im `try/catch` (ein Migrationsfehler darf den HTTP-Server nicht blockieren)
4. `startHttpServer(app, port, configureSocket?)`

```ts
import "reflect-metadata";
import express, { Express } from "express";
import cookieParser from "cookie-parser";
import startDB from "./db.js";
import routes from "./routes/index.routes.js";
import { errorHandler, getEnv, startHttpServer } from "@kc-fallum/backend-lib";

function configureApp(app: Express) {
  app.use(express.json({ limit: "16kb" }));
  app.use(express.urlencoded({ extended: true, limit: "16kb" }));
  app.use(cookieParser());

  app.get("/health", (_req, res) => {
    res.json({
      status: "OK",
      service: "example-server",
      version: getEnv("APP_VERSION", false) || "unknown",
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    });
  });

  app.use("/", routes);
  app.use(errorHandler);
}

const app = express();

export async function start() {
  configureApp(app);
  await startDB(app);
  startHttpServer(app, Number(getEnv("PORT", false)) || 3000);
}

start();
```

---

## 2. Datenbank-, Service- & Broker-Bootstrap (`src/db.ts`)

`startDB(app)` kapselt die vollständige Initialisierung:

1. Verbindet PostgreSQL über `initializeDatabase(app, entities, dbConfig)` (`synchronize` ist außerhalb von `production` aktiviert).
2. Registriert je Entity ein `TypeOrmGenericDAO` unter `app.locals`.
3. Instanziiert alle Services mit ihren benötigten DAOs und Sub-Services und exportiert sie.
4. Verbindet den `MessageBroker` samt RabbitMQ-Consumern innerhalb eines `try/catch`, sodass der Service auch dann weiter startet, wenn RabbitMQ kurzzeitig nicht erreichbar ist.

---

## 3. Zentraler Routen-Index (`src/routes/index.routes.ts`)

`index.routes.ts` bündelt alle Domänen-Router und steuert die globale Authentifizierungs-Schranke zentral:

- **Gemischt / teilweise öffentlich:** Router wie `/katalog` steuern `authenticate` pro Einzelroute selbst.
- **Geschützte Domänen:** Werden pauschal mit `authenticate` eingebunden, sodass die Teil-Router direkt mit `requirePermission(...)` und `validate.*` beginnen können.

```ts
import express from "express";
import { authenticate } from "../middleware/auth.middleware.js";
import katalogRoutes from "./katalog.routes.js";
import terminRoutes from "./termin.routes.js";
import beitragRoutes from "./beitrag.routes.js";

const router = express.Router();

router.use("/katalog", katalogRoutes);
router.use("/termin", authenticate, terminRoutes);
router.use("/beitrag", authenticate, beitragRoutes);

export default router;
```
