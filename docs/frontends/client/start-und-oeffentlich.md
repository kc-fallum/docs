---
title: Startseite & Öffentlicher Bereich
description: Öffentliche Landing-Page, Über-uns-Ansicht und private Startseite mit Next-Termin-, Last-Termin- und Anwesenheits-Widget
sidebar_position: 2
---

# Startseite & Öffentlicher Bereich

## Öffentliche Landing-Page (`/`, `<landing-page>`)

`src/components/pages/landing/landing.page.ts` läuft ausschließlich in `<app-root-public>`, wenn kein Benutzer angemeldet ist:

- **Wartungsmodus:** Ist das globale `maintenance`-Flag aus `@kc-fallum/frontend-lib` aktiv, öffnet `connectedCallback()` automatisch ein Hinweis-Modal (`MessageForm`) und blendet die schwebende Navigationsleiste aus.
- **Inhalt & Aktionen:** Bettet direkt `<about-page>` ein und legt darüber eine ausblendbare Navigationsleiste mit *Anmelden* / *Registrieren* (Weiterleitung per `window.location.replace` auf `${SSO_BASE_URL}/users/login` bzw. `/users/register` mit `redirect_uri`) sowie *Kontakt* (`<contact-widget>`).

---

## Über den Verein (`/about`, `<about-page>`)

`src/components/pages/about/about.page.ts` wird sowohl auf der öffentlichen Landing-Page eingebettet als auch privat unter `/about` geroutet (`corePermissions: katalog:view`):

- Zeigt Vereinslogo (`<logo-widget>`), kurzen Vorstellungstext und eine gruppierte Übersicht aller Einträge aus `katalogClient.getAllKatalog()` über `@lit/task` (`<card-item variant="ghost">` je Strafe/Spiel inklusive Betrag bei `> 0 €`).

---

## Private Startseite (`/`, `<home-page>`)

`src/components/pages/homepage/home.page.ts` erfordert `corePermissions: termin:view` (fehlt das Recht, leitet der Router auf `/account` weiter). Die Seite lädt acht Abfragen über `createQueryController` (`@tanstack/lit-query` + `queryClient`):

- `terminQueries.next()` und `terminQueries.last()`
- `terminQueries.all({ simple: true })` sowie spielerbezogen `terminQueries.all({ spieler, simple: true })`
- `kasseQueries.spieler()` (Gesamtstand) und `kasseQueries.spieler({ spieler, bezahlt: false })` (offene Strafen)
- `beitragQueries.all({ jahr, monat })` (aktueller Monat)
- `strafeQueries.all({ katalog: [VITE_RUNDE_KATALOG_ID, VITE_KLINGEL_KATALOG_ID], simple: true })`

Auf dieser Basis rendert die Startseite drei App-Widgets (`src/components/widgets/`):

| Widget | Datei | Aufgaben & Interaktionen |
|---|---|---|
| `<next-termin-widget>` | `widgets/nextTermin/next-termin.widget.ts` | Nächster Termin mit `<timer-widget>`-Countdown (Sekundentakt per `setInterval`), direkter Zusage (*Daumen hoch*), Absage mit Pflichtbegründung bis `200` Zeichen (*Daumen runter*), iCal-Einzelexport (`ICalHandler.exportSingleTermin`) und aufklappbarer Teilnehmerliste. Mutationen über `terminClient.add/removeSpielerToTermin` invalidieren `["termin", "next"]` und `["termin", "all"]`. |
| `<last-termin-widget>` | `widgets/lastTermin/last-termin.widget.ts` | Status-Kacheln für eigene offene Strafen, aktuellen Monatsbeitrag (bei `membership`) und eigene Pumpen am letzten Termin (`VITE_PUMPEN_KATALOG_ID`). Darunter ein 2-Slide-`<carousel-widget>`: (1) Tabelle *Letzter Termin* mit Pumpenkönig-Krone, Strafen, Beitragsstatus und Link auf `/ranking/termin/:id`; (2) *Gesamtstand* inklusive aggregierter `runden`-/`klingel`-Werte. |
| `<attendance-widget>` | `widgets/attendance/attendance.widget.ts` | Berechnet den prozentualen Anteil besuchter Termine an allen Terminen und stellt ihn über `<progress-bar>` dar. |
