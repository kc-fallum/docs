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

Alle Secrets sind nach Dienst oder Themenbereich in 15 Ordner gegliedert:

- `/auth`, `/core`, `/database`, `/email`, `/gameserver`, `/gateway`, `/google`, `/media`, `/monitoring`, `/public`, `/security`, `/service`, `/setting`, `/storage`, `/transaction` (plus `/fallback` in `prod` für den Standby-Server)

Im Root-Pfad `/` liegen u. a. `CLOUDFLARE_TUNNEL_TOKEN`, `GITHUB_TOKEN`, `POSTMAN_API_KEY` und `TEST_AUTH_TOKEN` sowie Secret-Imports aus den Service-Ordnern (`JWT_SECRET` liegt in `/auth`). Dadurch versorgt ein einzelner Aufruf auf `/` das gesamte Docker-Compose-Setup des Primary-Servers mit allen benötigten Variablen.

## Zugriff & Automatisierung

### Machine Identities (CI/CD & Server)

Für automatisierte Zugriffe existieren projektbezogene Machine Identities (Rolle `Viewer`, Universal Auth):

- `github-action-prod`, `github-action-stag`, `github-action-dev` (CI/CD über `Infisical/secrets-action@v1.0.8`, `project-slug: kcfallum-hr-eg`)
- `server-deploy-prod` (Heimserver `deploy`, lädt `/`)
- `server-fallback-prod` (Standby-Server `fallback`, lädt `--path=/fallback`)

### GitHub Secret Syncs

Für das Environment `dev` sind 8 aktive Secret Syncs über die `github-app`-Verbindung eingerichtet. Sie synchronisieren die Ordner `/auth`, `/core`, `/email`, `/gameserver`, `/gateway`, `/media`, `/setting` und `/transaction` automatisch in die jeweiligen Backend-Repositories (`kc-fallum/backend-*`).

### Betrieb auf dem Heimserver & lokal

- **Lokal (Entwickler-PC):** Interaktiver Login über `infisical login`, anschließend `infisical run --env=dev -- ...`.
- **Server (`deploy` / `fallback`):** `infisical login --method=universal-auth` speichert keine dauerhafte Sitzung, sondern liefert ein kurzlebiges `INFISICAL_TOKEN`. Um das **Secret Zero** (`Client ID` & `Client Secret`) nicht als Klartext-`.env`-Datei auf dem Server zu hinterlegen, werden die Zugangsdaten einmalig per `systemd-creds encrypt` in `/etc/credstore.encrypted/` verschlüsselt und von `systemd` über `LoadCredentialEncrypted=` zur Laufzeit ausschließlich in den Arbeitsspeicher (`$CREDENTIALS_DIRECTORY`) der jeweiligen Unit entschlüsselt (siehe [Einrichtung & Start](../../setup/ablauf.md)).

Werte bleiben dadurch ausschließlich im Speicher der laufenden Prozesse und werden nicht als Klartext-`.env`-Dateien auf dem Dateisystem abgelegt.
