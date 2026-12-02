---
title: Einrichtung & Start
description: Root-Repository klonen, PAT konfigurieren, Secrets über Infisical laden und Container mit Docker Compose starten
sidebar_position: 2
---

# Einrichtung & Start

## 1. Root-Repository ohne Submodules klonen

Für den Betrieb und das Starten der Container-Landschaft werden **keine Submodules** benötigt – sämtliche Services laufen als fertige Container-Images aus `ghcr.io/kc-fallum/*`.

```bash
git clone --no-recurse-submodules https://github.com/kc-fallum/root.git /opt/deployment/kcfallum
cd /opt/deployment/kcfallum
```

*(Für lokale Entwicklung an einzelnen Services lassen sich bei Bedarf gezielt einzelne Submodules nachladen: `git submodule update --init <pfad>`.)*

---

## 2. GitHub PAT einstellen

Für den Bezug der privaten Container-Images (`ghcr.io`) und der geteilten npm-Pakete (`@kc-fallum/*`) wird ein GitHub Personal Access Token (PAT) mit dem Scope `read:packages` benötigt.

**Docker Registry Login (`ghcr.io`):**

```bash
echo "<DEIN_GITHUB_PAT>" | docker login ghcr.io -u <GITHUB_USER> --password-stdin
```

**Für lokale Code-Entwicklung (`~/.npmrc`):**

```ini
@kc-fallum:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=<DEIN_GITHUB_PAT>
```

Hinterlege das Token zusätzlich als `GITHUB_TOKEN` in Infisical (`/`), damit automatische Pulls auf dem Server funktionieren.

---

## 3. Secrets über Infisical importieren und vergeben

Im produktiven Betrieb gibt es **keine `.env`-Dateien** auf der Festplatte. Alle Secrets werden zentral in Infisical verwaltet und beim Start über `infisical run` direkt in das Prozess-Environment geladen.

### Anmelden

- **Lokal (interaktiv):**
  ```bash
  infisical login
  ```
- **Server (Machine Identity via Universal Auth):**
  ```bash
  su - kcfallum -c "infisical login --method=universal-auth"
  ```
  *(Fragt interaktiv nach `Client ID` und `Client Secret`.)*

### Example-Env importieren und Secrets vergeben

Das Root-Repository enthält bereits die Projektverknüpfung `.infisical.yaml` (`project-id: 2149aa82-4f00-4284-a477-b52e6d0534e9`) sowie die Vorlage `.env.example`.

1. Bei einem neuen Projekt oder Environment im [Infisical Dashboard](https://app.infisical.com/organizations/d1a81b4c-8493-4263-8793-5cfb53d43df7/projects/secret-management/2149aa82-4f00-4284-a477-b52e6d0534e9/overview) die Datei `.env.example` importieren.
2. Alle leeren Pflicht-Secrets im jeweiligen Environment (`dev`, `staging`, `prod`) vergeben – u. a. `GITHUB_TOKEN`, `JWT_SECRET`, `SERVICE_SECRET`, `DB_PASSWORD`, `MINIO_ROOT_PASSWORD`, `CLOUDFLARE_TUNNEL_TOKEN` sowie die Google-, SMTP-/IMAP-, VAPID- und Gameserver-Secrets.

---

## 4. Über Docker Compose starten

### Produktion (`docker-compose.prod.yml`)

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
