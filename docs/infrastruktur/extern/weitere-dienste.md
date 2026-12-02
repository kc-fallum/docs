---
title: Google & GitHub
description: Google OAuth, Google Sheets API, GitHub Registries und lokale GitHub Actions Runner
sidebar_position: 6
---

# Google & GitHub

## Google

Dashboards: [Google Cloud Console](https://console.cloud.google.com/) · [KCFallum Google Sheet](https://docs.google.com/spreadsheets/d/1Ij_4jjcp4_kXf1N79O2Y5JFSa_ti17KyqDIFEfUgEbg/edit?gid=457915754#gid=457915754)

- **Google OAuth:** Ermöglicht die Anmeldung per Google-Konto im SSO-Portal (`frontend-sso`) sowie per Google One Tap im Mitglieder-Portal (`frontend-client`). Die Verarbeitung übernimmt `backend-auth` (`passport-google-oauth20`) mit den Zugangsdaten aus Infisical (`/google`: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`).
- **Google Sheets API:** Über `@googleapis/sheets` und einen Service-Account (`secrets/migration-account.json`, `GOOGLE_SHEETS_ID`) gleichen drei Services Daten mit der Vereins-Tabelle ab:
  - `backend-auth`: Initialer Import von Spieler-Stammdaten.
  - `backend-core`: Abgleich von Terminen, Anwesenheiten und Strafen.
  - `backend-transaction`: Abgleich von Finanzbuchungen.

---

## GitHub

Dashboard: [GitHub Organization `kc-fallum`](https://github.com/kc-fallum)

### Source & Version Control

Alle 25 Submodule sowie das Container-Repository `kc-fallum/root` werden in der GitHub-Organisation `kc-fallum` verwaltet.

### Registries & GitHub Pages

- **GitHub Packages (npm & Maven):** Stellt die vier `@kc-fallum/*`-npm-Pakete (`https://npm.pkg.github.com`) sowie das Java-Plugin-Paket `de.kcfallum:lib` (`https://maven.pkg.github.com/kc-fallum/minecraft-library`) bereit.
- **GitHub Container Registry (GHCR):** Speichert alle gebauten Backend- und Frontend-Container-Images unter `ghcr.io/kc-fallum/<ordnername>:<sha|latest>`.
- **GitHub Pages:** Hostet diese Dokumentation (`https://kc-fallum.github.io/docs/`) sowie die Storyboard-Komponenten (`https://kc-fallum.github.io/components/`).

### CI/CD mit lokalen GitHub Actions Runnern

Die zentralen Pipeline-Templates liegen in `kc-fallum/workflows` (`package-template.yml`, `backend-template.yml`, `frontend-template.yml`, `minecraft-template.yml`).

- **Selbst gehostete Runner:** Produktive Builds und Deployments laufen auf **lokalen GitHub Actions Runnern** (`[self-hosted, backend]`, `[self-hosted, frontend]`) direkt auf dem Heimserver `deploy`.
- **Ablauf:** Nach `npm ci`, Lint, Test und Build pusht der Runner das neue Image nach GHCR (bzw. veröffentlicht das npm-Paket/JAR), lädt die Produktions-Secrets über Infisical und aktualisiert den betroffenen Dienst direkt in `/opt/deployment/kcfallum` per `docker compose pull` und `up -d`.
- **Ausnahmen:** Reine GitHub-Pages-Deployments (`docs` und `components` Storybook) sowie die Worker-Checks für `quickmail` laufen auf `ubuntu-latest`.
