---
title: Google & GitHub
description: Google OAuth, Google Sheets API, GitHub Registries und lokale GitHub Actions Runner
sidebar_position: 6
---

# Google & GitHub

## Google

Dashboards: [Google Cloud Console](https://console.cloud.google.com/) · [KCFallum Google Sheet](https://docs.google.com/spreadsheets/d/1Ij_4jjcp4_kXf1N79O2Y5JFSa_ti17KyqDIFEfUgEbg/edit?gid=457915754#gid=457915754)

- **Google OAuth:** Ermöglicht die Anmeldung per Google-Konto im SSO-Portal (`frontend-sso`) sowie per Google One Tap im Mitglieder-Portal (`frontend-client`). Die Verarbeitung übernimmt `backend-auth` (`passport-google-oauth20`) mit den Zugangsdaten aus Infisical (`/google`: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`).
- **Google Sheets API:** Über `@googleapis/sheets` und einen Service-Account (`secrets/migration-account.json`, `GOOGLE_SHEETS_ID`) erfolgt der Abgleich mit der Vereins-Tabelle (u. a. über Domain-Events wie `strafe.*`, `beitrag.*` und `transaction.*` in `backend-google` sowie den Initial-Import in `backend-auth`).

---

## GitHub

Dashboard: [GitHub Organization `kc-fallum`](https://github.com/kc-fallum)

### Source & Version Control

Alle Submodule sowie das Container-Repository `kc-fallum/root` werden in der GitHub-Organisation `kc-fallum` verwaltet (inkl. getrennter Repositories für jedes Minecraft-Bedrock-Addon und `kc-fallum/package-minecraft`).

### Registries & GitHub Pages

- **GitHub Packages (npm & Maven):**
  - **5 `@kc-fallum/*`-npm-Pakete** (`https://npm.pkg.github.com`): `@kc-fallum/shared`, `@kc-fallum/backend-lib`, `@kc-fallum/frontend-lib`, `@kc-fallum/components` sowie **`@kc-fallum/minecraft`** (`kc-fallum/package-minecraft`) als zentrale Single Source of Truth für Minecraft-JSON-Schemas, generierte TypeScript-Interfaces und Zod-Schemas.
  - **Java-Maven-Paket:** `de.kcfallum:lib` (`https://maven.pkg.github.com/kc-fallum/minecraft-plugin-library`), das beim Build per `jsonschema2pojo` automatisch Java-Klassen aus den Schemas von `@kc-fallum/minecraft` erzeugt.
- **GitHub Container Registry (GHCR):** Speichert alle gebauten Backend- und Frontend-Container-Images unter `ghcr.io/kc-fallum/<ordnername>:<sha|latest>`.
- **GitHub Pages:** Hostet diese Dokumentation (`https://kc-fallum.github.io/docs/`) sowie die Storyboard-Komponenten (`https://kc-fallum.github.io/components/`).

### CI/CD mit lokalen GitHub Actions Runnern

Die zentralen Pipeline-Templates liegen in `kc-fallum/workflows` (`package-template.yml`, `backend-template.yml`, `frontend-template.yml`, `minecraft-template.yml`):

- **Selbst gehostete Runner:** Produktive Builds und Deployments laufen auf **lokalen GitHub Actions Runnern** (`[self-hosted, backend]`, `[self-hosted, frontend]`) direkt auf dem Heimserver `deploy`.
- **Backends (`backend-template.yml`):** `npm ci` → `lint` → **`fallow health --score --min-score 85`** (Code-Qualitäts-Gate ohne Churn-Hotspot-Abzug) → `build` → Docker-Build/Push nach GHCR → `docker compose pull` & `up -d`.
- **Frontends (`frontend-template.yml`):** Nutzt **Vite+ (`vp`)** mit `vp install` → `vp check` (Format, Lint, Types) → `npx playwright install chromium` → `vp test --run` → `vp build` → Docker-Build/Push nach GHCR → Deploy.
- **Minecraft-Plugins (`minecraft-template.yml`):** Lädt für `plugin_name: api` automatisch die Schemas aus `@kc-fallum/minecraft`, generiert die Java-POJOs via Gradle (`-PschemaDir=...`) und veröffentlicht `de.kcfallum:lib` bzw. deployt die Plugin-JARs.
- **Ausnahmen:** Reine GitHub-Pages-Deployments (`docs` und `components` Storybook) sowie die Worker-Checks für `quickmail` laufen auf `ubuntu-latest`.
