---
title: Schichtenmodell & Element-Aufbau
description: Schichtenstruktur zwischen @kc-fallum/components und den Frontends sowie typische Dateiaufteilung einer Page
sidebar_position: 1
---

# Schichtenmodell & Element-Aufbau

Die Oberfläche teilt sich vertikal in wiederverwendbare Bausteine aus `@kc-fallum/components` und anwendungsspezifische Logik in den fünf Frontends:

```mermaid
flowchart TB
    P["Pages (src/components/pages/) — Routing, Daten-Orchestrierung, Berechtigungen"] --> W["Widgets (src/components/widgets/ & @kc-fallum/components/widget)"]
    P --> SF["Services & Forms (*.service.ts / *.form.ts) — Clients, Mutationen, ModalForm"]
    W --> C["Composites (@kc-fallum/components/compositores) — BaseWidget, Inputs, Charts, Tabellen"]
    SF --> LIB["@kc-fallum/frontend-lib — API-Clients, AuthHandler, NotificationHandler"]
```

---

## Die vier Verantwortungsbereiche

1. **Composites (`packages/frontend/components/src/components/compositores/`):**
   Grundlegende, fachneutrale UI-Elemente auf Basis von `BaseWidget` — darunter Formular-Inputs (`button`, `text`, `select`, `dropdown`, `toggle`, `upload`, `color-picker`, `icon-picker`), Bars (`action`, `progress`, `search`), Charts (`area`, `bar`, `line`, `pie`, `radar`), Container (`calendar`, `carousel`, `checklist`, `draggable-list`, `pagination`, `stepper`, `tabs`), Listen-Items (`accordion`, `card`, `list`) und Tabellen.
2. **Widgets (`packages/frontend/components/src/components/widget/` & app-lokale `src/components/widgets/`):**
   Größere Layout- und Fach-Widgets ohne eigenes Routing: Layout-Rahmen (`page-layout`, `sidebar-widget`, `footer-widget`, `tool-bar`), Zustands-Widgets (`skeleton-widget`, `loading-widget`, `error-widget`), Dateimanager/Editor (`file-manager`, `file-editor`) sowie app-spezifische Karten wie das Kassen- oder Nächster-Termin-Widget im Portal.
3. **Pages (`src/components/pages/<bereich>/`):**
   URL-Einstiegspunkte einer Anwendung. Sie laden Daten asynchron, prüfen Berechtigungen, rendern Widgets und reichen Nutzeraktionen an Services oder Dialog-Handler weiter. Umfangreiche Seiten lagern Teilansichten in `sections/*.section.ts` (z. B. Dashboard-Einstellungen, Gameserver-Einstellungen) oder co-located Teilkomponenten (`account/*.ts` im Portal) aus.
4. **Services & Forms (`*.service.ts` / `*.form.ts`):**
   Kapseln Schreibvorgänge, Lösch-Bestätigungen (`MessageForm.delete`) und Toast-Feedback (`NotificationHandler`) getrennt vom Rendering.

---

## Dateiaufbau pro Page / Element

| Datei | Aufgabe & Konvention |
|---|---|
| `<name>.page.ts` | Custom Element (`@customElement("<name>-page")`), bindet Layout, Datenlade-Logik (`Task` / QueryController) und Event-Handler zusammen. |
| `<name>.page.css` | Ausgelagertes Shadow-DOM-Stylesheet, eingebunden über `?inline`. |
| `<name>.form.ts` | Dialog-Handler auf Basis von `ModalForm` / `MessageForm` aus `@kc-fallum/components`. Werte aus Formularen werden über **`result.formValues`** als positionales Array (`[feld0, feld1, ...]`) ausgelesen. |
| `<name>.service.ts` | Fachlicher Service (im Dashboard oft von `CrudService` abgeleitet + `SocketController` via `watch()`). Je nach App zentral unter `src/services/` (`frontend-dashboard`, `frontend-sso`) oder direkt im Page-Ordner (`frontend-gameserver`). |

### Abweichungen pro Anwendung

- **Portal (`frontend-client`):** Verzichtet bewusst auf separate `*.service.ts`- und `*.form.ts`-Dateien und kombiniert stattdessen Query-Controller (`createQueryController`) bzw. `@lit/task` direkt mit Client-Aufrufen und spezialisierten Sub-Widgets.
- **Galerie (`frontend-media`):** Basiert auf **React 19** mit Funktionskomponenten unter `src/pages/` und `src/components/` sowie statischen `*Form.ts`-Klassen (`AlbumForm.ts`, `PicturePageForm.ts`). Custom Elements aus `@kc-fallum/components` (`<page-layout>`, `<skeleton-widget>`, `<error-widget>`, `<card-item>`, `<context-menu-widget>`) werden direkt als native Web Components im JSX gerendert (`src/custom-elements.d.ts`).
