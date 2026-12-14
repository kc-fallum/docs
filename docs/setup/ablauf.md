---
title: Einrichtung & Start
description: Infisical Machine Identity einrichten, Root-Repository klonen, Docker-Registry anmelden und Container starten
sidebar_position: 2
---

# Einrichtung & Start

Im produktiven Betrieb gibt es **keine Klartext-`.env`-Dateien** auf der Festplatte. Sämtliche Anwendungs-Secrets – inklusive `GITHUB_TOKEN` zum Klonen des privaten Root-Repositories und für `ghcr.io` – kommen direkt aus **Infisical**. Deshalb wird Infisical auf einem neuen Server **als erster Schritt** eingerichtet, noch vor `git clone` und `docker login`.

---

## 1. Infisical-Zugriff einrichten

### Server (`deploy` / `fallback`) – Machine Identity via `systemd-creds`

Auf Servern wird **nicht** interaktiv im Browser angemeldet, sondern über eine eigene **Machine Identity** (`Universal Auth`: `server-deploy-prod` auf `deploy`, `server-fallback-prod` auf `fallback`, Rolle `Viewer`).

> [!IMPORTANT]
> `infisical login --method=universal-auth` speichert **keine** dauerhafte Sitzung auf der Festplatte, sondern gibt ein kurzlebiges Access-Token aus (`--silent --plain`). Um das sogenannte **Secret Zero** (`Client ID` & `Client Secret`) dennoch nicht als Klartext-`.env`-Datei auf der Platte abzulegen, verschlüsselt **systemd** (`systemd-creds`, auf Debian 12/13 nativ enthalten) die Zugangsdaten mit dem Host-Schlüssel bzw. TPM2. Systemd entschlüsselt sie zur Laufzeit ausschließlich in den Arbeitsspeicher (`$CREDENTIALS_DIRECTORY` im `tmpfs`) der jeweiligen Service-Unit.

Einmalig als `root` (oder mit `sudo`) die Zugangsdaten der Machine Identity verschlüsselt ablegen:

```bash
sudo mkdir -p /etc/credstore.encrypted
sudo chmod 700 /etc/credstore.encrypted

printf '%s' '<INFISICAL_CLIENT_ID>' | sudo systemd-creds encrypt --name=infisical-client-id - /etc/credstore.encrypted/infisical-client-id.cred
printf '%s' '<INFISICAL_CLIENT_SECRET>' | sudo systemd-creds encrypt --name=infisical-client-secret - /etc/credstore.encrypted/infisical-client-secret.cred
```

> [!TIP]
> Für die einmalige Ersteinrichtung in der aktuellen Shell (Schritte 2 & 3) lässt sich das kurzlebige Token direkt im RAM der aktuellen Shell erzeugen – ohne eine Datei anzulegen:
>
> ```bash
> read -r -p "Client ID: " INFISICAL_UNIVERSAL_AUTH_CLIENT_ID
> read -r -s -p "Client Secret: " INFISICAL_UNIVERSAL_AUTH_CLIENT_SECRET; echo
> export INFISICAL_UNIVERSAL_AUTH_CLIENT_ID INFISICAL_UNIVERSAL_AUTH_CLIENT_SECRET
> export INFISICAL_TOKEN=$(infisical login --method=universal-auth --silent --plain)
> unset INFISICAL_UNIVERSAL_AUTH_CLIENT_ID INFISICAL_UNIVERSAL_AUTH_CLIENT_SECRET
> ```
>
> Nach dem Ausloggen aus der Shell ist das Token automatisch aus dem Speicher verschwunden.

> [!NOTE]
> **Ubuntu 22.04 (Oracle VPS `kcfallum`):** Da Ubuntu 22.04 noch `systemd 249` ohne `systemd-creds` einsetzt, werden `Client ID` und `Client Secret` dort als `root`-only-Dateien (`chmod 600`) unter `/etc/credstore/` abgelegt und in der Unit per `LoadCredential=` geladen.

### Lokal (Entwicklungsrechner)

Auf dem eigenen Entwickler-PC genügt der interaktive Login im Browser:

```bash
infisical login
```

---

## 2. Deploy-Bundle (Tarball) laden & Docker Login (`ghcr.io`)

Für den Server-Betrieb wird das Root-Repository **nicht** geklont — auf den Servern wird kein `git` und kein Submodule-Stand benötigt. Stattdessen baut der Workflow `.github/workflows/deploy-bundle.yml` bei jeder Änderung an den Compose-Dateien oder Skripten automatisch das Archiv **`deploy-bundle.tar.gz`** im Rolling Release **`deploy-latest`** (`docker-compose.*.yml`, `.infisical.yaml`, `scripts/*.sh` inkl. Ausführungsrechten).

Da `.infisical.yaml` vor dem ersten Download noch nicht lokal liegt (und Machine Identities bei `infisical run` die Project ID explizit benötigen), wird `--projectId=2149aa82-4f00-4284-a477-b52e6d0534e9` angegeben. Nutze `--path=/deploy` (bzw. `/`) auf `deploy`, `--path=/fallback` auf `fallback` und `--path=/persistence` auf dem Oracle VPS `kcfallum`:

```bash
# deploy: "/deploy" (oder "/") | fallback: "/fallback" | Oracle VPS: "/persistence"
INFISICAL_PATH="/deploy"

sudo mkdir -p /opt/deployment/kcfallum && sudo chown "$USER:$USER" /opt/deployment/kcfallum

# 1. Aktuelles deploy-bundle.tar.gz aus dem privaten GitHub-Release laden & entpacken
infisical run --env=prod --path="$INFISICAL_PATH" --projectId=2149aa82-4f00-4284-a477-b52e6d0534e9 -- \
  sh -eu -c '
    ASSET_URL="$(curl -fsSL -H "Authorization: Bearer ${GITHUB_TOKEN}" -H "Accept: application/vnd.github+json" \
      https://api.github.com/repos/kc-fallum/root/releases/tags/deploy-latest \
      | python3 -c "import sys,json; print(next(a[\"url\"] for a in json.load(sys.stdin)[\"assets\"] if a[\"name\"]==\"deploy-bundle.tar.gz\"))")"
    curl -fsSL -H "Authorization: Bearer ${GITHUB_TOKEN}" -H "Accept: application/octet-stream" "$ASSET_URL" \
      | tar -xz -C /opt/deployment/kcfallum
  '

# 2. Docker-Registry-Login bei ghcr.io (nur auf deploy & fallback nötig)
infisical run --env=prod --path="$INFISICAL_PATH" --projectId=2149aa82-4f00-4284-a477-b52e6d0534e9 -- \
  sh -c 'echo "$GITHUB_TOKEN" | docker login ghcr.io -u token --password-stdin'

cd /opt/deployment/kcfallum
```

> [!NOTE]
> Da das Token ausschließlich im RAM an `curl` übergeben wird, bleiben weder `.git`-Daten noch Zugangsdaten auf der Festplatte zurück. Bei jedem Start oder Update zieht `kcfallum.service` automatisch das aktuelle `deploy-bundle.tar.gz`.

### Für lokale Code-Entwicklung (`~/.npmrc` & Submodules)

Für die lokale Entwicklung an den Repositories oder geteilten npm-Paketen (`@kc-fallum/*`) wird ein persönlicher GitHub PAT mit `read:packages` benötigt:

```ini
@kc-fallum:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=<DEIN_GITHUB_PAT>
```

Einzelne Submodules lassen sich bei Bedarf gezielt nachladen: `git submodule update --init <pfad>`.

---

## 3. Secrets im Infisical Dashboard verwalten (bei neuem Environment)

Das Root-Repository enthält die Projektverknüpfung `.infisical.yaml` (`project-id: 2149aa82-4f00-4284-a477-b52e6d0534e9`) sowie die Vorlage `.env.example`.

1. Bei einem neuen Projekt oder Environment im [Infisical Dashboard](https://app.infisical.com/organizations/d1a81b4c-8493-4263-8793-5cfb53d43df7/projects/secret-management/2149aa82-4f00-4284-a477-b52e6d0534e9/overview) die Datei `.env.example` importieren.
2. Alle leeren Pflicht-Secrets im jeweiligen Environment (`dev`, `staging`, `prod`) vergeben – u. a. `GITHUB_TOKEN`, `JWT_SECRET`, `SERVICE_SECRET`, `DB_PASSWORD`, `MINIO_ROOT_PASSWORD`, `CLOUDFLARE_TUNNEL_TOKEN` sowie die Google-, SMTP-/IMAP-, VAPID- und Gameserver-Secrets.

---

## 4. Über Docker Compose starten

### Produktion (`docker-compose.prod.yml`)

Für den dauerhaften Server-Betrieb erfolgt der Start über den Systemd-Service (`kcfallum.service`, siehe [Deployment (Primary Server)](./deployment.md) bzw. [Fallback Server (Standby)](./fallback.md)). Für einen manuellen Testlauf in der aktuellen Shell (mit gesetztem `$INFISICAL_TOKEN`):

```bash
infisical run --env=prod -- docker compose -f docker-compose.prod.yml pull
infisical run --env=prod -- docker compose -f docker-compose.prod.yml up -d
```

Docker zieht alle benötigten Images automatisch aus `ghcr.io/kc-fallum/*` (`pull_policy: always`). Beim ersten Start legen `db-boot` die 5 PostgreSQL-Datenbanken und `minio-init` die beiden S3-Buckets selbstständig an.

**Funktionsprüfung:**

- Container-Status prüfen:
  ```bash
  docker compose -f docker-compose.prod.yml ps
  ```
- Aggregierten Health-Check prüfen: `https://api.kcfallum.de/health` (Gateway und alle 7 Backend-Services müssen `ok: true` liefern).

### Lokale Entwicklung (`docker-compose.test.yml`)

```bash
npm run start:backend
```

Das Root-Script führt `infisical run -- docker compose -f docker-compose.test.yml up -d --build` aus.

| Dienst | Lokaler Port / URL |
|---|---|
| **API Gateway** | `http://localhost:3000` |
| **Swagger UI** | `http://localhost:3000/api-docs` |
| **PostgreSQL** | `127.0.0.1:5433` |
| **Redis** | `127.0.0.1:6379` |
| **RabbitMQ Management** | `http://localhost:15672` (`guest` / `guest`) |
| **MinIO S3 / Console** | `http://localhost:9000` / `http://localhost:9001` |
| **Frontends (Vite)** | Portal `8080`, Dashboard `9090`, SSO `8000`, Galerie `7000`, Gameserver `6060` |

---

## Weiterführende Server-Konfiguration

Für den dauerhaften Server-Betrieb mit Systemd und optionaler Replikation folge der jeweiligen Betriebs-Seite:

- [Deployment (Primary Server)](./deployment.md)
- [Fallback Server (Standby)](./fallback.md)
