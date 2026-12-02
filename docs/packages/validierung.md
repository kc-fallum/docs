---
title: Eingabevalidierung
description: Durchgängige Validierung über VALIDATION_CONFIG, Zod 4 im Backend und Form-Associated Custom Elements im Frontend
sidebar_position: 4
---

# Eingabevalidierung

Validierungsregeln werden einmalig in `@kc-fallum/shared` definiert und sowohl bei HTTP-Eingängen im Backend als auch live in den Formularfeldern des Frontends ausgewertet.

---

## 1. Zentrale Regeln in `@kc-fallum/shared`

### `VALIDATION_CONFIG` (`validation.config.ts`)

| Bereich | Regel / Grenzwerte |
|---|---|
| `USERNAME` | `3–30` Zeichen, alphanumerisch, keine Leerzeichen |
| `PASSWORD` | `8–128` Zeichen, mind. Großbuchstabe, Kleinbuchstabe, Ziffer und Sonderzeichen |
| `NAME` | Erlaubt deutsche Umlaute, `ß`, Bindestrich und Leerzeichen (keine doppelten Leerzeichen) |
| `EMAIL` | E-Mail-Formatprüfung und Maximallänge |
| `REGISTRIERUNGSCODE` | `5–8` Zeichen |
| `CLUB_NAME` | `1–100` Zeichen |
| `GENERIC_STRING` | `SHORT_MAX: 100`, `DEFAULT_MAX: 255`, `TEXT_MAX: 2000` |

### Datei-Uploads (`upload.config.ts`)

- **`MAX_FILE_SIZE`:** `10 MB` (Dokumente/Belege), **`MAX_AVATAR_FILE_SIZE`:** `2 MB`
- **`ALLOWED_MIME_TYPES`:** `application/pdf`, `text/html`
- **`ALLOWED_IMAGE_MIME_TYPES`:** `image/jpeg`, `image/png`, `image/webp`

Alle zugehörigen deutschen Fehlermeldungen stammen aus `VALIDATION_MESSAGES` (`validation-messages.config.ts`).

---

## 2. Backend-Validierung (`@kc-fallum/backend-lib`)

### Middleware `validate.{body, query, params}`

Express-Routen validieren Eingaben deklarativ über `validate.body(schema)`, `validate.query(schema)` und `validate.params(schema)` auf Basis von **Zod 4** (`schema.parseAsync`).

- **Express-5-Verhalten:** Da `req.query` und `req.params` in Express 5 als Getter implementiert sind, schreibt die Middleware transformierte Werte per `Object.defineProperty` wieder auf `req` zurück.
- **Fehlerbehandlung:** Bei ungültigen Eingaben wandelt `convertZodError` den `ZodError` in eine `ValidationError` (HTTP `422`) mit dem ersten betroffenen Feldpfad und den gesammelten Fehlermeldungen um.

```ts
router.put(
  "/:id",
  validate.params(uuidParamSchema),
  validate.body(updateTerminSchema),
  controller.update,
);
```

### Wiederverwendbare Zod-Bausteine (`models/schemas/zod.*.ts`)

| Datei | Exportierte Bausteine (Auswahl) |
|---|---|
| `zod.auth.ts` | `usernameSchema`, `passwordSchema`, `emailSchema`, `registrationCodeValueSchema`, `registrationCodeSchema` |
| `zod.common.ts` | `uuidSchema`, `uuidArraySchema`, `singleOrArrayUuidSchema`, `coercedBooleanSchema`, `paginationQuerySchema`, `uuidParamSchema` |
| `zod.date.ts` | `dateStringSchema` (`ISO datetime` oder `date`), `monthNumberSchema`, `yearNumberSchema` |
| `zod.format.ts` | `hexColorCodeSchema` |
| `zod.number.ts` | `positiveAmountSchema` |
| `zod.text.ts` | `shortTextSchema`, `nonEmptyTextSchema` |

Alle Auth- und Text-Schemas greifen intern direkt auf `VALIDATION_CONFIG` und `VALIDATION_MESSAGES` zurück.

---

## 3. Frontend-Validierung (`@kc-fallum/components`)

Im Frontend ist `<text-input>` ein **Form-Associated Custom Element** (`static formAssociated = true` mit `ElementInternals`):

- **Typisierte Eingaben & Regeln:** Unterstützt `type="email" | "username" | "name" | "password"` sowie das Property `requirements` (`min`, `max`, `step`, `minlength`, `maxlength`, `pattern`, `required`).
- **Live-Auswertung gegen `VALIDATION_CONFIG`:** Bei jeder Eingabe prüft das Feld die Kriterien, stellt erfüllte und offene Regeln über `<checklist-widget>` dar, aktualisiert `internals.setValidity(...)` sowie das Host-Attribut `invalid` und sendet `{ value, valid }` über das Event `"value-changed"`.
- **Integration in Formulare:** `ModalForm` übernimmt Zahlen-Constraints (`min`, `max`, `step`) direkt in `numberSteper(...)`. Komplexere Validierungen mit `<text-input type="...">` lassen sich per `.slot(html`...`)` in `<form-widget>` einhängen und direkt über `result.data` (`FormData`) auslesen.
