---
title: Übersicht
description: Verantwortlichkeiten, Fachbereiche, Scheduler, RabbitMQ-Consumer und Google-Sheets-Abgleich in backend-core
sidebar_position: 1
---

# Core Service (`backend-core`)

`backend-core` bildet die fachliche Kerndomäne des Kegelclubs ab (PostgreSQL-Datenbank `kegelclub`, intern Port `3000`). Jeder Fachbereich ist rund um sein zentrales Entity strukturiert:

## Fachbereiche

| Bereich | Aufgabe | Details |
|---|---|---|
| **Termin & Anwesenheit** | Kegeltermine planen, Teilnehmerliste und Kegelreihenfolge pflegen, Termin per Pumpenkönig abschließen | [Termin & Anwesenheit](./termin.mdx) |
| **Strafen & Katalog** | Strafenkatalog inklusive dynamischer Typen verwalten, Spieler-Strafen verbuchen, zusammenführen und bezahlen | [Strafen & Katalog](./strafen.mdx) |
| **Beitrag** | Monatliche Mitgliedsbeiträge erfassen, als bezahlt markieren und Standardbetrag pflegen | [Beitrag](./beitrag.mdx) |
| **Kasse** | Kassen- und Spieler-Auswertungen über Strafen, Beiträge und externe Transaktionen aggregieren | [Kasse](./kasse.mdx) |
| **Spieler (Replikat)** | Lokales Soft-Delete-Replikat der Spieler-Stammdaten aus `backend-auth` | [Spieler](./spieler.mdx) |

---

## Übergreifende Mechanismen

### Zeitsteuerung (`SchedulingService`)

- Verwendet einen eigenen, driftfreien `setTimeout`-Scheduler (kein `node-cron`), der exakt bis zur nächsten Zielzeit berechnet.
- Publiziert zwei zentrale Taktgeber an RabbitMQ:
  - `cron.hourly` (stündlich zur Minute `0`)
  - `cron.daily` (täglich um `08:00` Uhr)

### RabbitMQ-Consumer (`src/consumers/core.consumer.ts`)

- **Spieler-Synchronisation:** Empfängt `profil.created`, `profil.updated` und `profil.deleted` von `backend-auth` und pflegt das lokale `Spieler`-Replikat.
- **Benachrichtigungs-Trigger auf `cron.hourly`:** Sendet Aufträge an `notification.dispatch` (weiterverarbeitet durch `backend-email`):
  1. **Termin-Erinnerung:** `~3 Tage` (`71–73 Std.`) vor dem nächsten Termin (`NotificationTypes.TERMIN`).
  2. **Offene Strafen:** `~1 Std.` (`0,5–1,5 Std.`) vor dem nächsten Termin für jeden Spieler mit unbezahlten Strafen (`NotificationTypes.STRAFEN`).
  3. **Monatsbeitrags-Erinnerung:** Am letzten Kalendertag des Monats um `00:00` Uhr (`NotificationTypes.MEMBERSHIP`).
  *(Hinweis: Alle drei Trigger prüfen vorab, ob ein zukünftiger Termin existiert; ohne nächsten Termin werden auch die beiden anderen Erinnerungen übersprungen.)*

### Socket.IO (`config/socket.config.ts`)

- Authentifiziert Verbindungen über `socketAuthMiddleware` und erlaubt Abonnements auf den Raum `domain` (`SubscriptionType.DOMAIN`) mit `termin:view`-Berechtigung.
- Sendet pro verbundenem Socket berechtigungsgeprüfte Events: `TERMIN_CLOSED`, `STRAFE_CREATED/UPDATED/DELETED` und `KATALOG_CREATED/UPDATED/DELETED`.

### Google-Sheets-Migration & Sync (`google.service.ts` / `google.client.ts`)

- **Initiale Migration beim Start (`MigrationService.init()`):** Füllt leere Tabellen einmalig mit den `53` vordefinierten Katalog-Einträgen, bestehenden Monatsbeiträgen sowie historischen Terminen/Strafen (`12/2023` bis `12/2026`). Währenddessen unterdrückt `strafenService.isMigrating = true` Rückschreibungen ins Sheet.
- **Laufender Rück-Sync:** Schreibt Änderungen an Beiträgen (`data_beitrag_monat`), debouncte (`2000 ms`) Strafen-Stände (`data_beitrag_stafen`) sowie abgeschlossene Termine (`TT-MM-JJJJ`) zurück in das Google Sheet.

---

## Konfiguration & Grenzen

### Standard-Pagination (`config/limit.config.ts`) & Cache

| Bereich | Standard-Limit | Besonderheit |
|---|---|---|
| Termine | `90` | Redis-Cache (`300 s`), `kasse` Termin-Auswertung max. `100` |
| Strafen | `160` | Redis-Cache (`300 s`) |
| Strafenkatalog | `90` | Kein Cache |
| Beitrag | `160` | Maximal `1000` pro Abfrage |

### Umgebungsvariablen (Infisical `/core`)

| Variable | Zweck |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_DATABASE` | Verbindung zur PostgreSQL-Datenbank `kegelclub` |
| `REDIS_URL` | Redis-Cache für Termin- und Kassenabfragen (`300 s` TTL) |
| `RABBITMQ_URL` | Verbindung zum Message Broker für `profil.*`, `cron.*` und `notification.dispatch` |
| `TRANSACTION_SERVER_URL` | Interne URL zu `backend-transaction` für `KasseTotal` |
| `JWT_SECRET`, `SERVICE_SECRET` | Authentifizierung von Clients und internen Services (`x-service-secret`) |
| `GOOGLE_SHEETS_ID` | ID des Vereins-Google-Sheets (Credentials über `secrets/migration-account.json`) |
