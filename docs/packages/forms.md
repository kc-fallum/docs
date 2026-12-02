---
title: Forms (ModalForm & MessageForm)
description: Zentrales Dialog-Management mit FormService, ModalForm-Builder und MessageForm-Löschworkflow
sidebar_position: 5
---

# Forms (`ModalForm` & `MessageForm`)

Alle modalen Formulare und Bestätigungsdialoge stammen aus `@kc-fallum/components` und basieren auf `<form-widget>`, `FormService`, `ModalForm` und `MessageForm`.

## Architektur & Lifecycle (`FormService` & `<form-widget>`)

- **`FormService` (Singleton):** Verwaltet alle aktiven Modale zentral. Beim Öffnen eines Dialogs schließt `registerModal()` zuerst alle bereits geöffneten Instanzen (`closeAll()`), sodass immer höchstens ein `<form-widget>` gleichzeitig im `document.body` hängt.
- **`<form-widget>`:** Rendert auf Basis des nativen HTML-`<dialog>` (`showModal()`, `closedby="any"`), schließt bei Backdrop-Klick oder `Escape` als Abbruch, unterstützt `Enter` zum Absenden über `<shortcut-widget>` und löst `show()` Promise-basiert auf.

## Gemeinsame Builder-Methoden (`BaseFormBuilder`)

Sowohl `ModalForm` als auch `MessageForm` erben dieselben Basismethoden:

| Methode | Zweck |
|---|---|
| `.title(text)` | Setzt den Dialogtitel |
| `.body(text)` | Untertitel (`modal`) bzw. Haupttext (`message`) |
| `.slot(html\`...\`)` | Hängt ein eigenes Lit-Template in `<form id="slot-form">` ein (Werte kommen als `FormData` in `result.data`) |
| `.canceled(label?)` | Setzt den Abbrechen-Button (inkl. Ausblenden bei leerem Aufruf je nach Variante) |
| `.submit(label?)` | Setzt den Bestätigungs-Button |
| `.close()` | Schließt den Dialog programmatisch |

---

## `ModalForm` (Eingabeformulare)

`ModalForm` verwendet standardmäßig die Buttons `Abbrechen` und `Speichern` und stellt eine verkettbare Builder-API für Standard-Eingabefelder bereit:

| Methode | Rückgabewert in `formValues` | Aufgabe |
|---|---|---|
| `.textfield(label, value?, placeholder?)` | `string` | Einzeiliges Textfeld (`<text-input variant="text">`) |
| `.numberSteper(label, value?, placeholder?, options?)` | `number` | Zahlenfeld (`<text-input variant="number">`) inkl. `min`/`max`/`step` |
| `.dropdown(label, items, options?)` | `number` | Auswahlmenü (`<dropdown-input>`, liefert gewählten Index) |
| `.textArea(label, value?, placeholder?, options?)` | `string` | Mehrzeiliges Textfeld |
| `.toggle(label, value?)` | `boolean` | Checkbox / Schalter (`<toggle-input variant="checkbox">`) |
| `.calendar(label, value?, mode?)` | `Date` | Datums-/Zeitauswahl (`"date" \| "time" \| "datetime"`) |
| `.slider(label, value?, options?)` | `number` | Schieberegler (`<slider-input>`) |
| `.button(label, onClick?)` | — | Zusätzlicher Aktionsbutton innerhalb des Formulars |
| `.group(...childModalForms)` | Werte der Kindfelder in Reihenfolge | Ordnet Felder aus Kind-`ModalForm`-Instanzen nebeneinander in einer `.form-row` an |

`show(): Promise<FormResult>` weist beim Öffnen jedem Feld seinen sequenziellen Index zu und liefert `{ canceled, formValues?, data?, error? }`:

```ts
const nameGroup = new ModalForm()
  .textfield("Vorname", "")
  .textfield("Nachname", "");

const result = await new ModalForm()
  .title("Spieler anlegen")
  .group(nameGroup)
  .numberSteper("Startguthaben", 0, 0, { min: 0, step: 0.5 })
  .toggle("Aktiv", true)
  .show();

if (result.canceled || !result.formValues) return;
const [vorname, nachname, guthaben, aktiv] = result.formValues as [
  string,
  string,
  number,
  boolean,
];
```

---

## `MessageForm` (Bestätigungen & Lösch-Workflow)

`MessageForm` nutzt die Variante `"message"` ohne vorangelegte Buttons (Schaltflächen werden explizit über `.canceled()` / `.submit()` gesetzt).

Für wiederkehrende Löschabfragen stellt `MessageForm.delete(...)` einen vollständigen Standard-Ablauf bereit – inklusive Bestätigungsdialog, Ausführung der Löschfunktion und anschließendem `NotificationHandler.success` bzw. `.error`:

```ts
await MessageForm.delete(
  "Termin löschen",
  termin.name,
  termin.id,
  (id) => terminClient.deleteTermin(id),
  "Termin wurde gelöscht.",
);
```
