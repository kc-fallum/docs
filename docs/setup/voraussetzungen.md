---
title: Voraussetzungen & Basis-Setup
description: Benötigte Software, Server-Vorbereitung und Installation aller Systemabhängigkeiten
sidebar_position: 1
---

# Voraussetzungen & Basis-Setup

## Benötigte Software

| Komponente | Zweck | Erforderlich für |
|---|---|---|
| **Git (`2.40+`)** | Klonen des Root-Repositories | Server & lokal |
| **Docker Engine & Docker Compose (`v26+`)** | Image-basierter Container-Betrieb | Server & lokal |
| **Infisical CLI** | Injektion aller Secrets zur Laufzeit ohne `.env`-Dateien | Server & lokal |
| **GitHub PAT (`read:packages`)** | Pull der Images aus `ghcr.io` und `@kc-fallum/*`-Pakete | Server & lokal |
| **Tailscale** | Privates WireGuard-Netz & Tailscale SSH | Server-Betrieb |
| **Node.js `22`/`24` & npm `10+`** | Lokale Entwicklung an Frontends, Backends und Packages | Nur Code-Entwicklung |
| **Java `21`/`25` JDK** | Lokale Gradle-Builds der Minecraft-Plugins | Nur Plugin-Entwicklung |

---

## Lokale Entwicklung (Windows / macOS / Linux)

Für den lokalen Betrieb der Container-Umgebung werden benötigt:

1. **Docker Desktop** (Windows/macOS) bzw. **Docker Engine** mit Compose-Plugin (Linux).
2. **Git** und die **Infisical CLI** (Installationsanleitung unter `infisical.com/docs/cli/overview`).
3. **Node.js `22` oder `24`** inklusive `npm`, falls an Frontend-, Backend- oder Package-Code gearbeitet wird.

---

## Server-Vorbereitung (Heimserver `deploy`)

### 1. BIOS

- **Auto-Power-On:** `Restore on AC Power Loss` auf `Power On` stellen, damit der Server nach einem Stromausfall selbstständig neu startet.
- **Netzwerk:** Server per LAN-Kabel an den Router anschließen (kein WLAN).
- **Energieverwaltung:** Automatischen Sleep-, Suspend- oder Shutdown-Modus deaktivieren.

### 2. Betriebssystem

Debian oder Ubuntu Server per USB-Stick installieren (`OpenSSH Server` und `Guided storage configuration` aktivieren):

- **Benutzer:** `kcfallum`
- **Hostname:** `deploy` (bzw. `fallback` bei einem optionalen Standby-Server; nachträglich per `sudo hostnamectl set-hostname <name>`)

### 3. Basis-Pakete, Docker, Tailscale & Infisical installieren

Vorab bereithalten:
- **Tailscale:** Eigener **One-Time** Pre-Auth Key (`tskey-auth-...`) pro Server (keinen wiederverwendbaren Key zwischen `deploy` und `fallback` teilen)
- **Infisical:** Eigene Machine Identity pro Server (`server-deploy-prod` für `deploy`, `server-fallback-prod` für `fallback`; jeweils Universal Auth mit `Client ID` & `Client Secret`)

Auf dem Server als `root` (oder über `sudo bash`) ausführen:

```bash
#!/bin/bash
set -e

apt-get update && apt-get upgrade -y
apt-get install -y curl wget git rsync lsyncd htop ufw ca-certificates gnupg

# Docker Engine installieren
curl -fsSL https://get.docker.com -o /tmp/get-docker.sh
sh /tmp/get-docker.sh
usermod -aG docker kcfallum

# Tailscale inkl. Tailscale SSH einbinden
curl -fsSL https://tailscale.com/install.sh | sh
tailscale up --authkey="tskey-auth-HIER_EINFUEGEN" --hostname="$(hostname)" --ssh

# Infisical CLI installieren
curl -1sLf 'https://artifacts.infisical.com/setup.deb.sh' | bash
apt-get update && apt-get install -y infisical

# Deployment-Verzeichnis vorbereiten
mkdir -p /opt/deployment/kcfallum/{data/core,data/setting,secrets,backups,scripts}
chown -R kcfallum:kcfallum /opt/deployment
```

> [!NOTE]
> Durch `--ssh` ist Tailscale SSH direkt aktiv. Administrativer Zugriff auf den Server ist anschließend innerhalb des Tailnets ohne Router-Portfreigabe per `ssh kcfallum@deploy` (bzw. `ssh kcfallum@fallback`) möglich.

Weiter mit [Einrichtung & Start](./ablauf.md).
