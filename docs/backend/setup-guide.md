---
title: Setup-Guide für neue Backend-Services
description: Neuen Microservice aus backend-template erstellen, mit Infisical-Secrets starten, testen und über die Pipeline deployen
sidebar_position: 2
---

# Setup-Guide für neue Backend-Services

`backend/backend-template` ist eine Kopie des Aufbaus von `backend-setting` und `backend-transaction`. Es nutzt `@kc-fallum/backend-lib` und `@kc-fallum/shared` wie die bestehenden Services und folgt den Regeln aus [Schichtenmodell](./regeln/schichtenmodell.md), [Aufbau von index & app](./regeln/index-und-app.md) und [Route- & Service-Klassen](./regeln/route-und-service.md).

---

## 1. Service anlegen

1. Neues Repository `kc-fallum/backend-<name>` aus dem Template erzeugen und als Submodule unter `backend/backend-<name>` einbinden.
2. Platzhalter ersetzen:

```bash
cd backend/backend-<name>
node init.mjs billing-service "Billing Service"
```

| Platzhalter | Quelle | Verwendung |
|---|---|---|
| `{{SERVICE_NAME}}` | Eingabe, kebab-case | Compose-Servicename, Health-Check, Pipeline `service_name` |
| `{{SERVICE_TITLE}}` | Eingabe | Titel in Swagger und Pipeline |
| `{{SERVICE_DIR}}` | Ordnername | Pipeline `service_path` (`backend/<ordner>`) |

Das Skript braucht nur Node.js und löscht sich danach selbst. Der Ordnername muss dem Image-Namen in `docker-compose.prod.yml` entsprechen (`ghcr.io/kc-fallum/<ordner>`).

---

## 2. Secrets über Infisical

Es gibt keine `.env`-Dateien. Alle Variablen kommen aus [Infisical](../infrastruktur/extern/infisical.md):

1. In Infisical einen Ordner `/<name>` mit den Variablen des Services anlegen und in `/` importieren.
2. Lokal starten: `infisical run -- npm start`, Tests: `infisical run -- npm test`. Auch das Laden von `@kc-fallum/backend-lib` liest Variablen wie `AUTH_SERVER_URL`.
3. Den Ordner für das Environment `dev` per GitHub Secret Sync mit dem neuen Repository verbinden.

Der Service liest unter anderem `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_DATABASE`, `DB_SYNCHRONIZE`, `PORT`, `APP_VERSION`, `JWT_SECRET` und `SERVICE_SECRET` über `getEnv(...)`.

---

## 3. Aufbau

```text
src/
├── app.ts                  configureApp (Parser, Swagger-UI, /health, Routen, errorHandler) und start()
├── db.ts                   startDB: DataSource, DAOs, Services; liefert Aufräumfunktion
├── swagger.ts              Erzeugt src/swagger-output.json
├── middleware/             auth.middleware.ts (createAuthMiddleware)
├── models/
│   ├── entities/           TypeORM-Entities (extends BaseEntity)
│   ├── schemas/            Zod-Schemas (zod.*.ts)
│   └── dto/                DTOs mit fromEntity
├── routes/                 index.routes.ts (authenticate) + Domänen-Router
└── services/               Fachlogik mit GenericDAO per Konstruktor
test/                       *.spec.ts, Testdaten unter test/data
```

Fehler werden mit `NotFoundError`, `ConflictError`, `InvalidError` usw. aus `@kc-fallum/backend-lib` geworfen und vom `errorHandler` in HTTP-Antworten umgewandelt. Meldungen kommen aus `errorMessages` in `@kc-fallum/shared`.

---

## 4. Neue Ressource hinzufügen

1. Entity in `src/models/entities/` anlegen und in `initializeDB` (`src/db.ts`) in der Entity-Liste und als `TypeOrmGenericDAO` eintragen.
2. Zod-Schemas in `src/models/schemas/zod.<name>.ts`, DTO in `src/models/dto/`.
3. Service in `src/services/` und in `startDB` erzeugen.
4. Router in `src/routes/<name>.routes.ts` und in `index.routes.ts` einbinden.
5. Tests in `test/` (Service mit gestubbtem DAO, Schemas ohne Mocks) und `npm run swagger` ausführen.

---

## 5. Tests und Swagger

- `npm test` startet Mocha (`test/**/*.spec.ts`), `npm run test:coverage` misst die Abdeckung.
- `npm run swagger` schreibt `src/swagger-output.json`, die Datei wird committet und unter `/api-docs` ausgeliefert.
- API- und E2E-Tests laufen über die Postman-Collection im Repository `backend/postman`. Ihre UID trägt man in `.github/workflows/deploy.yml` als `collection_id` ein. Die Pipeline startet dann `docker-compose.test.yml` mit dem gebauten Image und führt `newman` gegen `http://127.0.0.1:3001` aus. Ist `collection_id` leer, werden die E2E-Tests übersprungen.

---

## 6. Deployment

- `.github/workflows/deploy.yml` ruft `kc-fallum/workflows/.github/workflows/backend-template.yml@main` auf. Die Pipeline lädt Secrets über Infisical, baut `dist` und das Image, testet und deployt per Docker Compose.
- Service in `docker-compose.prod.yml` (Image `ghcr.io/kc-fallum/<ordner>`) ergänzen und im [Gateway](./gateway/configuration.md) eine Route anlegen.
- Service in der [Backend-Übersicht](./overview.md) ergänzen.
- `package-lock.json` darf kein `"link": true` für `@kc-fallum/*` enthalten.

---

## 7. Checkliste

- [ ] `node init.mjs` ausgeführt, keine `{{...}}` mehr im Repository
- [ ] Infisical-Ordner, Import und GitHub Secret Sync eingerichtet
- [ ] `npm run lint`, `npm run tsc`, `npm test` laufen durch
- [ ] Beispiel-Entity und -Route durch eigene Fachlichkeit ersetzt
- [ ] Postman-Collection angelegt und `collection_id` gesetzt
- [ ] Compose-Eintrag, Gateway-Route und Doku ergänzt
