---
title: Schichtenmodell
description: Vier Schichten eines Backend-Microservices — DB, Entities, Routing und Services
sidebar_position: 1
---

# Schichtenmodell

Jeder fachliche Microservice arbeitet strikt unidirektional über vier klar getrennte Schichten:

```text
HTTP Request ─▶ Routing (Auth + Zod) ─▶ Service (Logik) ─▶ DB / GenericDAO ─▶ PostgreSQL
```

---

## 1. `DB` (`src/db.ts` & `TypeOrmGenericDAO`)

- **Aufgabe:** Baut die PostgreSQL-Verbindung über `initializeDatabase(...)` aus `@kc-fallum/backend-lib` auf, erzeugt für jede registrierte Entity ein `TypeOrmGenericDAO<T>`, hinterlegt diese auf `app.locals` und verdrahtet alle Service-Klassen per **Constructor Dependency Injection**.
- Direkte SQL- oder ungekapselte Repository-Zugriffe in Routen sind unzulässig – alle Datenbankoperationen laufen über das jeweilige `GenericDAO<T>`.

```ts
appDataSource = await initializeDatabase(
  app,
  [Beitrag, Spieler, Termin],
  dbConfig,
);

app.locals.beitragDAO = new TypeOrmGenericDAO(
  appDataSource.getRepository(Beitrag),
);
beitragService = new BeitragService(app.locals.beitragDAO);
```

---

## 2. `Entities` (`src/models/entities/*.entity.ts`)

- **Aufgabe:** Bilden das relationale Datenbankmodell über TypeORM ab. Jede Entity erbt von `BaseEntity` (`id` als UUID, `createdAt` und `updatedAt[]`-Historie).
- **Regel:** Entities dürfen **niemals direkt** als HTTP-Response ausgeliefert werden. Für jede Ausgabe wandelt der Router die Entity in ein explizites DTO (`*.dto.ts`) um.

```ts
@Entity("beitrag")
export class Beitrag extends BaseEntity {
  @Column({ type: "int" })
  monat!: number;

  @Column({ type: "int" })
  jahr!: number;

  @Column({ type: "decimal", precision: 10, scale: 2 })
  betrag!: number;

  @Column({ type: "timestamp", nullable: true })
  bezahlt?: Date | null;

  @ManyToOne(() => Spieler, (spieler) => spieler.beitrag, { nullable: true })
  spieler!: Spieler;
}
```

---

## 3. `Routing` (`src/routes/*.routes.ts`)

- **Aufgabe:** Nimmt HTTP-Requests entgegen, prüft Berechtigungen (`requirePermission`), validiert Eingaben über Zod 4 (`validate.params`, `validate.query`, `validate.body`), ruft den zuständigen Service auf, mappt das Ergebnis auf ein DTO und sendet eine einheitliche `ApiResponse`.
- Routen enthalten **keine** Geschäftslogik.

```ts
router.get(
  "/",
  requirePermission("beitrag", "view"),
  validate.query(getAllBeitragQuerySchema),
  async (req, res, next) => {
    try {
      const beitraege = await beitragService.getAll(filter, options);
      res.json({
        request: { queries: filter, options },
        data: beitraege.map((b) => BeitragDTO.Base.fromEntity(b)),
      });
    } catch (error) {
      next(error);
    }
  },
);
```

---

## 4. `Services` (`src/services/*.service.ts`)

- **Aufgabe:** Kapselt die gesamte Fachlogik: Filterbau, Duplikatsprüfungen, Transaktionen über mehrere Tabellen (`DataSource`), externe Client-Aufrufe (z. B. Google Sheets) und das Publizieren von RabbitMQ-Events (`MessageBroker`).
- **Testbarkeit:** Weil alle DAOs über den Konstruktor (`GenericDAO<T>`) injiziert werden, lassen sich Services in Unit-Tests vollständig mit `createMockDAO<T>()` (`@kc-fallum/backend-lib/testing`) ohne laufende Datenbank testen.

```ts
export class BeitragService {
  constructor(private beitragDAO: GenericDAO<Beitrag>) {}

  async getById(id: string): Promise<Beitrag> {
    const beitrag = await this.beitragDAO.findOne(
      { id },
      { relations: ["spieler"], deleted: true },
    );
    if (!beitrag) {
      throw new NotFoundError(errorMessages.GENERAL.NOT_FOUND("Beitrag"));
    }
    return beitrag;
  }
}
```
