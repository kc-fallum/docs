---
title: Spieler
description: Mitglieder-Stammdaten, Query-Invalidierung, mobile Profilkarten und Registrierungscode-QR-Dialog im Dashboard
sidebar_position: 8
---

# Spieler (`/user`, `<spieler-page>`)

- **Dateien:** `src/components/pages/spieler/spieler.page.ts`, `spieler.form.ts`, `src/services/spieler.service.ts`, `src/components/widgets/profile-card/profile-card.widget.ts`, `src/components/pages/user/user.page.ts`
- **Einbindung & Rechte:** Eingehängt als Standard-Tab im Wrapper `<user-page>` unter `/user` (`authPermissions("nutzer", "view")`). Neuanlage über `spieler:create` im Header/FAB; Bearbeiten über `spieler:update`, Einladungscodes über `nutzer:registrierungscode`, Löschen über `spieler:delete`.

---

## Funktionsweise

- **Datenabruf & Echtzeit-Sync:** Einzige Dashboard-Seite mit `createQueryController` (`spielerQueries.all()`, `@tanstack/lit-query`) statt `@lit/task`; abonniert zusätzlich `socketService.subscribe()` zur automatischen Invalidierung des Query-Keys `["spieler"]`.
- **Suche & Ansichten:** Filtert clientseitig nach `name`, `id` und `registrierungscode` und sortiert alphabetisch:
  - *Desktop:* `<table-widget variant="card">` mit Avatar, Name, `Rang`, `Beitragspflicht`, Aktiv-Status, Erstellungsdatum, klickbarem Registrierungscode (kopiert den Registrierungslink direkt in die Zwischenablage) und `<context-menu-widget>`.
  - *Mobil:* Liste aus `<profile-card-widget>`-Karten (`Status`, `Rang`, `Beitrag`).
- **Formulare (`SpielerFormService`):**
  - *Erstellen / Bearbeiten:* `ModalForm` für Name, `Rang`, Geburtsdatum, `Beitragspflicht` und `Aktiv` (`SpielerService.create` / `update`).
  - *Registrierungscode & QR-Code (`openRegistrationCodeForm`):* Erzeugt bei fehlendem Code auf Bestätigung einen neuen 8-stelligen Code (`generateRegistrationCode`), zeigt `${SSO_BASE_URL}/users/register?code=${code}` als `300 px`-QR-Code (`QRCode.toDataURL`) samt Kopier-Button und erlaubt das Löschen des Codes (`removeRegistrationCode`).
