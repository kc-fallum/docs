---
title: CSS, Design-Tokens & Theming
description: Separate CSS-Dateien (?inline), verbindliche Design-Tokens in variables.css, Breakpoints und Runtime-Theming
sidebar_position: 3
---

# CSS, Design-Tokens & Theming

## Separate CSS-Dateien statt Inline-CSS

- **Keine `css\`...\``-Blöcke in Frontend-Apps:** Alle fünf Web-Anwendungen lagern Styles vollständig in eigene `*.css`-Dateien aus und importieren diese in Lit-Komponenten per `?inline` (`import styles from "./element.css?inline"`).
- **Transformation durch `vite-lit-css-plugin.ts`:** Die vier Lit-Frontends enthalten ein lokales Vite-Plugin, das `.css?inline`-Imports unter `/components/` und `@kc-fallum/components` beim Build in ein Lit-`CSSResult`-Objekt umwandelt. Innerhalb von `@kc-fallum/components` sowie für reguläre CSS-Strings greift `unsafeCSS(...)`; zudem injiziert `BaseWidget.styles` automatisch `variables.css` und `icons.css` in den Shadow DOM jedes Widgets.
- **Tailwind CSS v4:** `@tailwindcss/vite` ist in allen Frontends registriert, wird aber nur punktuell (`@import "tailwindcss";` in einzelnen Stylesheets im Portal und in `@kc-fallum/components`) genutzt. Der Standard über die Anwendungen hinweg ist reines CSS auf Token-Basis.

---

## Verbindliches Design-Token-System (`variables.css`)

Die zentrale Token-Quelle ist `packages/frontend/components/src/variables.css` (exportiert als `@kc-fallum/components/variables.css`).

> [!WARNING]
> **Keine hartcodierten Pixelwerte oder Hex-Farben im Komponenten-CSS.**
> Abstände, Schriftgrößen, Radien, Schatten, Z-Index-Ebenen und Farben müssen über die Custom Properties aus `variables.css` bezogen werden, damit Responsivität, Dark/Light-Mode und dynamisches Vereins-Theming durchgängig funktionieren.

### Token-Übersicht

| Kategorie | Tokens (`variables.css`) | Hinweise |
|---|---|---|
| **Abstände (4px-Raster)** | `--space-1` (`0.25rem`) bis `--space-6`, `--space-8`, `--space-10`, `--space-12`, `--space-16` (`4rem`), `--touch-target-min` (`3rem`) | Skalieren auf Tablet/Mobile automatisch über Media Queries mit. |
| **Typografie** | `--text-xs` (`0.75rem`) bis `--text-3xl` (`3rem`); `--font-regular` (`400`) bis `--font-bold` (`700`); `--leading-tight` / `--leading-normal` / `--leading-relaxed` | `clamp()`- bzw. Viewport-Anpassung unter `63.9375em` und `47.9375em`. |
| **Radien & Rahmen** | `--radius-sm` bis `--radius-xxl` (`1rem`), `--radius-full` (`9999px`), `--border-width` (`1px`) | Einheitliche Rundungen für Buttons, Karten, Modals und Badges. |
| **Schatten** | `--shadow-sm`, `--shadow-md`, `--shadow-lg`, `--shadow-xl` | Abgestuft je Elevation-Ebene. |
| **Z-Index-Ebenen** | `--z-dropdown` (`900`), `--z-fixed` (`1000`), `--z-modal` (`1050`), `--z-notification` (`1100`), `--z-overlay` (`1200`), `--z-layout` (`2000`) | Verhindert Überdeckungen zwischen Sidebar, Modals und Toast-Notifications. |
| **Layout** | `--header-height` (`4rem` / mobil `3.5rem`), `--footer-height` (`4rem` / mobil `3.5rem`), `--content-max-width` (`75rem` / Tablet `64rem` / mobil `stretch`) | Gesteuert von `<page-layout>`. |
| **Marken- & Statusfarben** | `--color-identity`, `--color-identity-highlight`, `--color-identity-shadow`, `--color-success`, `--color-error`, `--color-warning`, `--color-info` | Definiert pro `[data-theme="light"]` und `[data-theme="dark"]`. |
| **Flächen, Text & UI** | `--color-background`, `--color-raised-bg`, `--color-super-raised-bg`, `--surface-1`..`--surface-5`, `--color-text-primary`/`default`/`secondary`/`inverse`, `--color-button-bg`, `--color-border`, `--color-divider*`, `--color-hover`/`focus`/`active`/`link*`, `--color-gray-50..950`, `--color-green-50..950` | Durchgehend zwischen Light- und Dark-Palette umgeschaltet. |

### Breakpoints in `variables.css`

- **Tablet:** `@media (max-width: 63.9375em)` (≤ 1023 px)
- **Mobile:** `@media (max-width: 47.9375em)` (≤ 767 px)
- **Small Mobile:** `@media (max-width: 39.9375em)` (< 640 px)

---

## Dynamisches Runtime-Theming

1. **Globale Vereinsfarben vom `backend-setting`:** Jede `index.html` aller fünf Frontends lädt:
   ```html
   <link rel="stylesheet" href="https://api.kcfallum.de/api/v1/setting/variables.css" />
   ```
   `backend-setting` liefert darin die gespeicherten Vereinsfarben mit `!important` sowie automatisch kontrastberechnete Textfarben (`contrast-color(var(--color-background))`) aus.
2. **Hell-/Dunkelmodus (`@kc-fallum/frontend-lib/src/app/theme.ts`):** `loadSavedTheme()` und `applyTheme("dark" | "light")` verwalten `localStorage("theme")` (Fallback `prefers-color-scheme: dark`) und setzen `data-theme` auf `document.documentElement`. Nach erfolgreicher Anmeldung übernimmt `initApp()` zusätzlich die persönliche Theme-Einstellung aus `appearanceClient.getUserSettings()`.
