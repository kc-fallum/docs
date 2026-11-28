---
title: Lokales Entwicklungs-Setup
description: Schritt-für-Schritt-Anleitung für die lokale Installation und das Bootstrapping aller Komponenten
sidebar_position: 1
---

# Lokales Entwicklungs-Setup

Dieser Leitfaden beschreibt die lokale Installation aller Komponenten auf dem Entwicklungsrechner.

---

## 1. Voraussetzungen

Folgende Softwarepakete müssen auf dem Entwicklungsrechner installiert sein:

* **Node.js:** Version 22 LTS oder Version 24
* **npm:** Version 10+
* **Docker & Docker Compose:** Docker Engine v26+
* **Git:** Version 2.40+ mit SSH-Schlüssel für GitHub
* **Infisical CLI:** Für die zentrale Secret-Verwaltung
* **Java 21 JDK:** (Optional, für Minecraft-Plugin-Builds)

---

## 2. Lokales Entwicklungs-Setup

### Schritt 1: Repository mit Submodulen klonen

```bash
git clone --recurse-submodules git@github.com:kc-fallum/root.git
cd root
```

### Schritt 2: GitHub Packages Authentifizierung (.npmrc)

Da die Pakete `@kc-fallum/*` in der GitHub Packages Registry liegen, muss ein GitHub Personal Access Token (PAT) mit dem Scope `read:packages` konfiguriert werden.

Erstelle oder bearbeite die globale Datei `~/.npmrc`:

```text
@kc-fallum:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=DEIN_GITHUB_PAT
```

### Schritt 3: Umgebungsvariablen (.env) laden

Die Umgebungsvariablen können direkt über Infisical synchronisiert oder aus der Vorlage kopiert werden:

```bash
# Über Infisical exportieren:
npm run env:dev

# Alternativ manuell aus der Vorlage:
cp .env.example .env
```

Passe in der `.env`-Datei lokale Werte wie `JWT_SECRET`, `DB_PASSWORD` und `MINIO_ROOT_PASSWORD` an.

### Schritt 4: Lokales Backend & Datenbanken starten

Die lokale Entwicklung nutzt `docker-compose.test.yml`. Dieser Stack startet PostgreSQL, RabbitMQ, Redis, MinIO, das Gateway sowie alle Microservices. Die Datenbank-Initialisierung erfolgt automatisch über das Skript in `scripts/boot-databases.sh`:

```bash
# Startet den gesamten Backend- und Datenbank-Stack
npm run start:backend
```

Die Dienste sind lokal unter folgenden Ports erreichbar:

| Dienst | Lokaler Port / URL |
|---|---|
| **API Gateway** | `http://localhost:3000` |
| **Swagger UI** | `http://localhost:3000/api-docs` |
| **PostgreSQL** | `127.0.0.1:5433` (User: `kegelclub_user`) |
| **RabbitMQ Management** | `http://localhost:15672` (User: `guest` / `guest`) |
| **MinIO Console** | `http://localhost:9001` |
| **Redis** | `127.0.0.1:6379` |

### Schritt 5: Frontends starten

Die Frontends können über Root-Skripte in parallelen Terminals gestartet werden:

```bash
# Startet alle Frontends gleichzeitig
npm run start

# Oder gezielt einzelne Frontends:
npm run start:client      # http://localhost:8080
npm run start:dashboard   # http://localhost:9090
npm run start:sso         # http://localhost:8000
npm run start:galerie     # http://localhost:7000
npm run start:gameserver  # http://localhost:6060
```
