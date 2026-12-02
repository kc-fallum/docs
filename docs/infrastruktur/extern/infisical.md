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

- `/auth`, `/core`, `/database`, `/email`, `/gameserver`, `/gateway`, `/google`, `/media`, `/monitoring`, `/public`, `/security`, `/service`, `/setting`, `/storage`, `/transaction`

Im Root-Pfad `/` liegen 5 direkte Schlüssel (`CLOUDFLARE_TUNNEL_TOKEN`, `GITHUB_TOKEN`, `JWT_SECRET`, `POSTMAN_API_KEY`, `TEST_AUTH_TOKEN`) sowie 42 Secret-Imports aus den Service-Ordnern. Dadurch versorgt ein einzelner Aufruf auf `/` das gesamte Docker-Compose-Setup mit allen benötigten Variablen.

## Zugriff & Automatisierung

### Machine Identities (CI/CD & Server)

Für automatisierte Zugriffe existieren 3 Machine Identities (Rolle `Viewer`):

- `github-action-prod`
- `github-action-stag`
- `github-action-dev`

Die GitHub-Actions-Templates (`workflows/`) nutzen diese Identities über `Infisical/secrets-action@v1.0.8` (`project-slug: kcfallum-hr-eg`), um Secrets beim Testen, Bauen und Deployen bereitzustellen.

### GitHub Secret Syncs

Für das Environment `dev` sind 8 aktive Secret Syncs über die `github-app`-Verbindung eingerichtet. Sie synchronisieren die Ordner `/auth`, `/core`, `/email`, `/gameserver`, `/gateway`, `/media`, `/setting` und `/transaction` automatisch in die jeweiligen Backend-Repositories (`kc-fallum/backend-*`).

### Betrieb auf dem Heimserver & lokal

Der Start von Docker Compose erfolgt über `infisical run`:

```bash
infisical run --env=prod -- docker compose -f docker-compose.prod.yml up -d
```

Werte bleiben dadurch ausschließlich im Speicher der laufenden Prozesse und werden nicht als `.env`-Dateien auf dem Dateisystem abgelegt.
