---
title: Route- & Service-Klassen
description: Verbindliche Muster für Express-5-Router, Zod-Validierung, Constructor DI, Transaktionen und Fehlerbehandlung
sidebar_position: 3
---

# Route- & Service-Klassen

## Regeln für Route-Klassen (`src/routes/*.routes.ts`)

1. **Feste Middleware-Reihenfolge je Endpunkt:**
   `requirePermission(resource, action, getData?)` → `validate.{params, query, body}(schema)` → Async-Handler.
2. **Filter-Whitelisting & Limit-Deckelung:**
   `allowedFilterFields` im `QueryOptions`-Objekt explizit definieren und `limit` immer gegen ein Service-Maximum (`MAX_*_LIMIT`) deckeln, damit Clients keine beliebigen Datenbank-Spalten filtern oder unbegrenzte Datensätze abrufen können.
3. **Antwortformat & DTOs:**
   Rückgaben immer über typisierte DTOs (`*DTO.Base.fromEntity` / `*DTO.Simple.fromEntity`) in einer `ApiResponse` serialisieren – niemals rohe TypeORM-Entities.
4. **Fehlerweitergabe:**
   Aufgetretene Fehler werden über `next(error)` (oder in Express 5 per `throw`) an den zentralen `errorHandler` durchgereicht. Keine eigenen ad-hoc JSON-Fehlerformate in den Routen bauen.
5. **Keine Fachlogik:**
   Routen lesen nur validierte Parameter aus, prüfen ggf. abgeleitete Vorbedingungen (z. B. Gäste-Sperre) und delegieren vollständig an den Service.

---

## Regeln für Service-Klassen (`src/services/*.service.ts`)

1. **Constructor Dependency Injection:**
   Alle `GenericDAO<T>`-Abhängigkeiten, Hilfsservices und die TypeORM-`DataSource` werden über den Konstruktor übergeben. Dadurch lassen sich Services in Unit-Tests direkt mit `createMockDAO<T>()` instanziieren.
2. **Typisierte Fehler & zentrale Meldungen:**
   Bei fachlichen Fehlern immer die Fehlerklassen aus `@kc-fallum/backend-lib` (`NotFoundError`, `ConflictError`, `InvalidError`, `OperationFailedError`) zusammen mit `errorMessages` aus `@kc-fallum/shared` werfen.
3. **Explizite Relationen & Soft-Deletes:**
   Benötigte Verknüpfungen (`options.relations = ["spieler"]`) und der Umgang mit weich gelöschten Datensätzen (`options.deleted`) müssen am DAO-Aufruf explizit gesetzt werden.
4. **Transaktionen bei mehrstufigen Schreibvorgängen:**
   Änderungen über mehrere Tabellen (z. B. Termin abschließen, Anwesenheiten verbuchen und Strafen anlegen) laufen zwingend innerhalb einer TypeORM-Transaktion (`dataSource.transaction(...)` bzw. `QueryRunner`).
5. **Passwörter & Tokens:**
   Einmal-Tokens, Reset-Tokens und API-Keys werden ausschließlich als SHA-256-Hash (`cryptoUtils.hashToken`) gespeichert, Passwörter ausschließlich mit `bcrypt` (`cryptoUtils.hashPassword`, `12` Runden).
