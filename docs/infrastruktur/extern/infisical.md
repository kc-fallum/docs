---
title: Infisical
description: Zentrale Secrets- und Konfigurationsverwaltung ohne produktive .env-Dateien
sidebar_position: 5
---

# Infisical

Dashboard: [Infisical Projekt `kcfallum`](https://app.infisical.com/organizations/d1a81b4c-8493-4263-8793-5cfb53d43df7/projects/secret-management/2149aa82-4f00-4284-a477-b52e6d0534e9/overview)

Infisical verwaltet zentral alle Secrets und Umgebungsvariablen der Plattform. Im produktiven Betrieb gibt es **keine `.env`-Dateien** auf dem Server – die Werte werden beim Start über die Infisical CLI bzw. in CI/CD über die Infisical GitHub Action direkt in die Prozessumgebung (RAM) geladen.

## Projektstruktur

| Eigenschaft | Wert |
|---|---|
| **Organisation** | `KCFallum` |
| **Projektname / Slug** | `kcfallum` / `kcfallum-hr-eg` |
| **Project ID** | `2149aa82-4f00-4284-a477-b52e6d0534e9` (verknüpft in `.infisical.yaml` im Root) |
| **Environments** | `dev` (Development), `staging` (Staging), `prod` (Production) |

### Ordneraufteilung

Alle Secrets sind nach Dienst oder Themenbereich in 15 Fach-Ordner gegliedert:

- `/auth`, `/core`, `/database`, `/email`, `/gameserver`, `/gateway`, `/google`, `/media`, `/monitoring`, `/public`, `/security`, `/service`, `/setting`, `/storage`, `/transaction`

In `prod` bündeln drei dedizierte Einstiegsordner (mit direkten 1.-Ebene-Secret-Imports) die jeweiligen Server-Rollen:

- **`/persistence`** (Oracle VPS `kcfallum`, `docker-compose.vps.yml`): Importiert `/database` und `/storage` plus `GITHUB_TOKEN`.
- **`/fallback`** (Fallback-Server `fallback`, `docker-compose.fallback.yml`): Importiert alle 13 Kern-Ordner (ohne `/gameserver` & `/monitoring`) plus server-spezifische Overrides (`ENABLE_CRON=false`, Beszel-Agent-Keys).
- **`/` bzw. `/deploy`** (Heimserver `deploy`, `docker-compose.prod.yml`): Importiert alle 15 Fach-Ordner plus `CLOUDFLARE_TUNNEL_TOKEN`, `CLOUDFLARE_BASE_TUNNEL_TOKEN`, `ENABLE_CRON=true` und `GITHUB_TOKEN`.

## Zugriff & Automatisierung

### Machine Identities (CI/CD & Server)

Für automatisierte Zugriffe existieren projektbezogene Machine Identities (Rolle `Viewer`, Universal Auth; das Infisical Free Tier erlaubt maximal 5 Machine Identities pro Organisation):

- `github-action-prod`, `github-action-stag`, `github-action-dev` (CI/CD über `Infisical/secrets-action@v1.0.8`, `project-slug: kcfallum-hr-eg`)
- `server-deploy-prod` (Heimserver `deploy`)
- `server-fallback-prod` (Standby-Server `fallback` sowie über ein separates Client Secret auch der Oracle VPS `kcfallum` mit `--path=/persistence`)

### GitHub Secret Syncs

Für das Environment `dev` sind 8 aktive Secret Syncs über die `github-app`-Verbindung eingerichtet. Sie synchronisieren die Ordner `/auth`, `/core`, `/email`, `/gameserver`, `/gateway`, `/media`, `/setting` und `/transaction` automatisch in die jeweiligen Backend-Repositories (`kc-fallum/backend-*`).

### Betrieb auf den Servern & lokal

- **Lokal (Entwickler-PC):** Interaktiver Login über `infisical login`, anschließend `infisical run --env=dev -- ...`.
- **Server (`deploy` / `fallback`, Debian 12/13):** `infisical login --method=universal-auth` speichert keine dauerhafte Sitzung, sondern liefert ein kurzlebiges `INFISICAL_TOKEN`. Das **Secret Zero** (`Client ID` & `Client Secret`) wird per `systemd-creds encrypt` in `/etc/credstore.encrypted/` verschlüsselt und über `LoadCredentialEncrypted=` zur Laufzeit ausschließlich in den RAM (`$CREDENTIALS_DIRECTORY`) der Unit entschlüsselt (siehe [Einrichtung & Start](../../setup/ablauf.md)).
- **Oracle VPS (`kcfallum`, Ubuntu 22.04 / systemd 249):** Da `systemd-creds` erst ab systemd 250 verfügbar ist, werden `Client ID` & `Client Secret` als `root`-only-Dateien (`chmod 600`) in `/etc/credstore/` abgelegt und per `LoadCredential=` in den RAM der Unit übergeben. Bei `infisical run` mit Machine Identity wird `--projectId=2149aa82-4f00-4284-a477-b52e6d0534e9` explizit übergeben.

Werte bleiben dadurch ausschließlich im Speicher der laufenden Prozesse und werden nicht als Klartext-`.env`-Dateien auf dem Dateisystem abgelegt.
