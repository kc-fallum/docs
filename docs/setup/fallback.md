---
title: Primary & Fallback Server Setup
description: Schritt-für-Schritt-Anleitung für das Setup des Primary- und Fallback-Servers mit Tailscale, Infisical, Replikation und Zero-Touch Failover
sidebar_position: 2
---

# Setup-Guide: Primary & Fallback Server

## 0. Vorbereitung
Vor dem Aufsetzen des Servers brauchst du folgende Tokens, die dir vorher mitgeteilt wurden:

* **Tailscale:** Pre-Auth Key
* **Infisical:** Machine Identity (Universal Auth: `Client ID` & `Client Secret`)

---

## 1. BIOS
Bevor wir mit der Software starten, stelle im BIOS folgendes ein:

* **a. Auto-Power-On:** Stelle "Restore on AC Power Loss" auf "Power On" (damit der Server nach einem Stromausfall automatisch startet und den alten Stand wiederherstellt).
* **b. Netzwerk:** Schließe den Server über ein LAN-Kabel an den Router an, nutze kein WLAN.
* **c. Energie:** Deaktiviere automatische Sleep-, Suspend- oder Shutdown-Einstellungen.

---

## 2. Betriebssystem
Installiere Ubuntu Server oder ein Debian Image via USB-Stick auf deinem Server. Starte den Server anschließend und verbinde diesen mit Monitor und Tastatur.

Aktiviere im Setup-Guide:
* Install OpenSSH Server
* Aktiviere Guided storage configuration
* **Namensgebung:**
  * **a. Primary Server:**
    * Benutzer: `kcfallum`
    * Server / Hostname: `deploy`
  * **b. Fallback Server:**
    * Benutzer: `kcfallum`
    * Server / Hostname: `fallback`
    * *(oder per CLI nachträglich: `sudo hostnamectl set-hostname fallback`)*

Ist das Setup erfolgreich abgeschlossen, verbinde dich über das zugewiesene Netz von deinem PC via SSH:
```bash
ssh kcfallum@192.168.178.xxx
```

---

## 3. Software

### a. Abhängigkeiten installieren
Führe folgendes Skript als `root` (oder via `sudo bash`) aus:

```bash
#!/bin/bash
set -e

echo "=== [1/5] Hostname setzen ==="
# Auf dem Primary: hostnamectl set-hostname deploy
# Auf dem Fallback: hostnamectl set-hostname fallback
hostnamectl set-hostname $(hostname)

echo "=== [2/5] Basispakete installieren ==="
apt-get update && apt-get upgrade -y
apt-get install -y curl wget git rsync lsyncd htop ufw ca-certificates gnupg

echo "=== [3/5] Docker Engine installieren ==="
curl -fsSL https://get.docker.com -o /tmp/get-docker.sh
sh /tmp/get-docker.sh
usermod -aG docker kcfallum

echo "=== [4/5] Tailscale via Pre-Auth Key einbinden ==="
curl -fsSL https://tailscale.com/install.sh | sh
# Ersetze tskey-auth-xxx mit deinem generierten Tailscale-Key
tailscale up --authkey="tskey-auth-HIER_TAILSCALE_KEY_EINFÜGEN" --hostname=$(hostname) --ssh

echo "=== [5/5] Infisical CLI installieren (Offizielles CDN) ==="
curl -1sLf 'https://artifacts.infisical.com/setup.deb.sh' | bash
apt-get update && apt-get install -y infisical

# Verzeichnisstruktur anlegen
mkdir -p /opt/deployment/kcfallum/{data/core,data/setting,secrets,backups,scripts}
chown -R kcfallum:kcfallum /opt/deployment
```

> **Tailscale SSH:**  
> Durch das Flag `--ssh` wird Tailscale SSH direkt im WireGuard-Kernel aktiviert.  
> Egal wo du auf der Welt bist (im Urlaub, im Zug, am Handy oder Laptop): Solange du die Tailscale-App an hast, kommst du mit:  
> ```bash
> ssh kcfallum@deploy
> ssh kcfallum@fallback
> ```  
> sofort auf beide Server – ohne offene Ports am Router, ohne DynDNS und ohne SSH-Keys verwalten zu müssen.

### b. Infisical Machine Identity anmelden (Einmalig als User kcfallum)
Melde die Machine Identity einmalig interaktiv an (keine hardgecodeten Tokens in Dateien oder Services):

```bash
su - kcfallum -c "infisical login --method=universal-auth"
```
*(Infisical fragt dich interaktiv nach deiner `Client ID` und deinem `Client Secret`)*.

### c. Container-Konfiguration laden (GitOps)
Lade über Infisical das Root-Repo ohne Submodule herunter:

```bash
su - kcfallum -c "infisical run --projectId=2149aa82-4f00-4284-a477-b52e6d0534e9 --env=prod -- sh -c 'git clone --no-recurse-submodules --depth 1 https://\${GITHUB_TOKEN}@github.com/kc-fallum/root.git /opt/deployment/kcfallum'"
```

---

## 4. Systemservice (`kcfallum.service`)

Erstelle die Datei `/etc/systemd/system/kcfallum.service`.  

### Option A: Wenn du den Primary-Server erstellst (`deploy`):
```ini
[Unit]
Description=kcfallum GitOps Primary Application via Infisical
Requires=docker.service tailscaled.service
After=docker.service tailscaled.service network-online.target

[Service]
Type=oneshot
RemainAfterExit=yes
WorkingDirectory=/opt/deployment/kcfallum
User=kcfallum
Group=kcfallum

# 1. Neuesten Stand aus Git holen (ohne Submodule)
ExecStartPre=/usr/bin/git -C /opt/deployment/kcfallum pull origin main

# 2. Login bei ghcr.io mit Token aus Infisical
ExecStartPre=/usr/bin/infisical run --env=prod -- sh -c 'echo "$GITHUB_TOKEN" | /usr/bin/docker login ghcr.io -u kcfallum --password-stdin'

# 3. Neueste Container-Images pullen
ExecStartPre=/usr/bin/infisical run --env=prod -- /usr/bin/docker compose -f docker-compose.prod.yml pull

# 4. Container-Stack starten (Secrets nur im RAM)
ExecStart=/usr/bin/infisical run --env=prod -- /usr/bin/docker compose -f docker-compose.prod.yml up -d

# Stoppen
ExecStop=/usr/bin/docker compose -f docker-compose.prod.yml down

[Install]
WantedBy=multi-user.target
```

### Option B: Wenn du den Fallback-Server erstellst (`fallback`):
```ini
[Unit]
Description=kcfallum GitOps Fallback Application via Infisical
Requires=docker.service tailscaled.service
After=docker.service tailscaled.service network-online.target

[Service]
Type=oneshot
RemainAfterExit=yes
WorkingDirectory=/opt/deployment/kcfallum
User=kcfallum
Group=kcfallum

# 1. Neuesten Stand aus Git holen (ohne Submodule)
ExecStartPre=/usr/bin/git -C /opt/deployment/kcfallum pull origin main

# 2. Login bei ghcr.io mit Token aus Infisical
ExecStartPre=/usr/bin/infisical run --env=prod -- sh -c 'echo "$GITHUB_TOKEN" | /usr/bin/docker login ghcr.io -u kcfallum --password-stdin'

# 3. Neueste Container-Images pullen
ExecStartPre=/usr/bin/infisical run --env=prod -- /usr/bin/docker compose -f docker-compose.fallback.yml pull

# 4. Container-Stack starten (Secrets nur im RAM)
ExecStart=/usr/bin/infisical run --env=prod -- /usr/bin/docker compose -f docker-compose.fallback.yml up -d

# Stoppen
ExecStop=/usr/bin/docker compose -f docker-compose.fallback.yml down

[Install]
WantedBy=multi-user.target
```

---
Dienst aktivieren und starten:
```bash
sudo systemctl daemon-reload
sudo systemctl enable --now kcfallum.service
```

### Image Updates laden auf den Fallback Server
Damit der Fallback-Server immer dieselben aktuellen Images hat wie der Primary, werden um 4 Uhr Nachts immer die neuen Versionen geladen. Das gibt genug Zeit für ein Rollback, sollte mal ein kaputtes image zum primary gepusht werden. 
```bash
# Fügt einen täglichen Cronjob um 04:00 Uhr hinzu
(crontab -u kcfallum -l 2>/dev/null; echo "0 4 * * * cd /opt/deployment/kcfallum && git pull origin main && infisical run --env=prod -- docker compose -f docker-compose.fallback.yml pull") | crontab -u kcfallum -
```

---

## 5. Daten-Synchronisation

### a. Datenbank

> **Wichtig – Portfreigabe & Absicherung für die Replikation:**  
> Damit der Fallback-Server per `pg_basebackup -h deploy -p 5432` replizieren kann, muss auf dem Primary VPS (`deploy`) in `docker-compose.prod.yml` bei `postgres-db` der Port freigegeben werden:
> ```yaml
>   postgres-db:
>     ...
>     ports:
>       - "5432:5432"
> ```
> **Sicherheit (Kein offenes Scheunentor ins Internet!):**  
> Auf dem Primary VPS dürfen wir Port 5432 niemals ungeschützt für die ganze Welt öffnen (`0.0.0.0:5432`). Wir sichern den VPS mit UFW ab, sodass Port 5432 **ausschließlich über das sichere Tailscale-Mesh** erreichbar ist:
> ```bash
> # Auf dem Primary VPS (deploy): Port 5432 NUR über Tailscale erlauben
> sudo ufw allow in on tailscale0 to any port 5432
> sudo ufw enable
> ```
> *(Auf deinem Fallback-Homeserver ist der Port hinter dem Heim-Router sowieso nicht von außen erreichbar).*

#### Option A: Wenn du den Primary-Server erstellst:
Auf dem Primary (`deploy`): Replikations-User mit dem Passwort aus Infisical anlegen:
```bash
su - kcfallum -c "infisical run --env=prod -- sh -c 'docker exec -i kcfallum-db psql -U \${DB_USER} -d postgres -c \"CREATE ROLE replicator WITH REPLICATION LOGIN PASSWORD '\''\${REPLICATION_PASSWORD}'\'';\"'"
```

#### Option B: Wenn du den Fallback-Server erstellst:
Den initialen Standby-Klon über Tailscale ziehen:
```bash
su - kcfallum -c "infisical run --env=prod -- sh -c 'docker run --rm \
  -e PGPASSWORD=\$REPLICATION_PASSWORD \
  -v kcfallum_postgres_data:/var/lib/postgresql/data \
  postgres:16-alpine \
  pg_basebackup -h deploy -p 5432 -U replicator -D /var/lib/postgresql/data -Fp -Xs -P -R'"
```
*(Ab diesem Moment streamt Postgres alle Schreiboperationen vom Primary in Echtzeit auf den Fallback)*.

---

### b. S3 Buckets (MinIO Media-Spiegelung)

Auf dem Primary (`deploy`) spiegelt ein Systemd-Dienst den Media-Bucket kontinuierlich über Tailscale an den Fallback-Server:

Erstelle auf `deploy` die Datei `/etc/systemd/system/minio-media-sync.service`:

```ini
[Unit]
Description=MinIO Realtime Media Bucket Mirror to Fallback
After=network.target tailscaled.service

[Service]
Type=simple
User=kcfallum
Restart=always
RestartSec=5
ExecStart=/usr/bin/infisical run --env=prod -- sh -c '\
  mc alias set prod http://localhost:9000 "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD"; \
  mc alias set fallback http://fallback:9000 "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD"; \
  exec mc mirror --watch --remove prod/kcfallum-media fallback/kcfallum-media'

[Install]
WantedBy=multi-user.target
```

Aktivieren auf `deploy`:
```bash
sudo systemctl daemon-reload && sudo systemctl enable --now minio-media-sync
```

---

### c. Konfigurationsdateien synchronisieren

In `/etc/lsyncd/lsyncd.conf.lua` auf dem Primary (`deploy`):

```lua
settings {
    logfile = "/var/log/lsyncd/lsyncd.log",
    statusFile = "/var/log/lsyncd/lsyncd.status",
    statusInterval = 10,
    maxProcesses = 2
}

sync {
    default.rsyncssh,
    source = "/opt/deployment/kcfallum/data",
    host = "fallback",
    targetdir = "/opt/deployment/kcfallum/data",
    rsync = {
        archive = true,
        compress = true
    }
}
```

Aktivieren auf `deploy`:
```bash
sudo systemctl daemon-reload && sudo systemctl enable --now lsyncd
```

---

## 6. Cloudflare Failover & Traffic-Routing

Da beide Server über isolierte Cloudflare-Tunnels angebunden sind, ist **kein einziges Gerät aus dem Heimnetzwerk exponiert** und es sind **keine Portweiterleitungen am Router** nötig.

### a. Tunnel-Token
Erstelle im Cloudflare Zero Trust Dashboard zwei Tunnels:
* Primary Server: `kcfallum-tunnel-prod` &rarr; Token in Infisical als `CLOUDFLARE_TUNNEL_TOKEN`
* Fallback Server: `kcfallum-tunnel-fallback` &rarr; Token in Infisical als `CLOUDFLARE_FALLBACK_TUNNEL_TOKEN`

### b. Cloudflare Load Balancer konfigurieren
1. **Pools anlegen:**
   * **Pool 1 (Primary):** Ziel `kcfallum-tunnel-prod` (Priority: 1, Weight: 1.0)
   * **Pool 2 (Fallback):** Ziel `kcfallum-tunnel-fallback` (Priority: 2, Backup-Pool)
2. **Health Check Monitor einrichten:**
   * **Pfad:** `GET https://api.kcfallum.de/health` (liefert HTTP 200 vom Gateway)
   * **Intervall:** `15 Sekunden`
   * **Consecutive Failures:** `4`
   * **Ergebnis:** Nach 4 &times; 15 s = 60 Sekunden Gesamtausfallzeit schwenkt Cloudflare alle Hostnames (`app`, `auth`, `api`, `dashboard`, `media`) vollautomatisch auf den Fallback-Server um.

---

## 7. Status & Funktionsprüfung

Führe diese schnellen Checks durch, um zu prüfen, ob das Setup erfolgreich war:

### a. Container-Status prüfen
* **Auf dem Primary (`deploy`):**
  ```bash
  docker compose -f /opt/deployment/kcfallum/docker-compose.prod.yml ps
  ```
* **Auf dem Fallback (`fallback`):**
  ```bash
  docker compose -f /opt/deployment/kcfallum/docker-compose.fallback.yml ps
  ```
*(Alle Container sollten den Status `Up` bzw. `healthy` haben)*.

### b. Postgres Replikations-Status prüfen
* **Auf dem Primary (`deploy`):**
  ```bash
  docker exec -it kcfallum-db psql -U kegelclub_user -d postgres -c "SELECT client_addr, state, sync_state FROM pg_stat_replication;"
  ```
  *(Zeigt den Fallback-Server als aktiven Replikations-Client an)*.

* **Auf dem Fallback (`fallback`):**
  ```bash
  docker exec -it kcfallum-db psql -U kegelclub_user -d postgres -c "SELECT pg_is_in_recovery();"
  ```
  *(Muss `t` für `true` zurückgeben &rarr; Postgres läuft erfolgreich als replizierender Hot-Standby)*.

---

## 8. Vollautomatisches Failover & Promotion (Zero-Touch)

Sollte der Primary-Server dauerhaft ausfallen, schwenkt Cloudflare den Traffic automatisch nach 60 Sekunden um.  
Damit du im Ernstfall **nicht zu Hause sein musst** und der Fallback-Server den Betrieb völlig selbstständig inklusive Schreibrechten übernimmt:

1. **Cloudflare:** Schwenkt den Traffic nach 60 Sekunden Ausfallzeit automatisch auf den Fallback-Server.
2. **Auto-Promote-Dienst auf dem Fallback:** Überwacht den Primary (`deploy`) über Tailscale. Wenn der Primary für 90 Sekunden nicht antwortet, befördert der Dienst Postgres **vollautomatisch** von *Standby (Read-Only)* auf *Primary (Read-Write)*!

### a. Auto-Promote-Skript (`/opt/deployment/kcfallum/scripts/auto-promote.sh`):

> **Hinweis:** Das Skript liegt direkt im Git-Repository im Ordner `scripts/auto-promote.sh`. Nach dem Git-Checkout muss es lediglich ausführbar gemacht werden:
> ```bash
> sudo chmod +x /opt/deployment/kcfallum/scripts/auto-promote.sh
> sudo chown kcfallum:kcfallum /opt/deployment/kcfallum/scripts/auto-promote.sh
> ```

Alternativ kann das Skript wie folgt angelegt werden:

```bash
cat << 'EOF' | sudo tee /opt/deployment/kcfallum/scripts/auto-promote.sh > /dev/null
#!/bin/bash
# Überwacht den Primary über Tailscale und promotet Postgres automatisch bei Ausfall
FAILURES=0
THRESHOLD=6  # 6 * 15s = 90 Sekunden Downtime

echo "[AUTO-PROMOTE] Überwachungsdienst gestartet..."

while true; do
  # Prüfen, ob Postgres auf diesem Fallback noch im Standby-Modus ist
  IS_STANDBY=$(docker exec kcfallum-db psql -U kegelclub_user -d postgres -tAc "SELECT pg_is_in_recovery();" 2>/dev/null)

  # Wenn Postgres bereits auf Read-Write geschaltet ist, beende den Dienst erfolgreich
  if [ "$IS_STANDBY" == "f" ]; then
    echo "[AUTO-PROMOTE] Postgres ist bereits im Read-Write Modus. Dienst beendet."
    exit 0
  fi

  # Prüfe Erreichbarkeit des Primarys über Tailscale (Ping & Postgres-Port 5432)
  if tailscale ping -c 1 deploy >/dev/null 2>&1 || nc -z -w 3 deploy 5432 2>/dev/null; then
    FAILURES=0
  else
    FAILURES=$((FAILURES + 1))
    echo "[AUTO-PROMOTE] Primary nicht erreichbar ($FAILURES/$THRESHOLD)..."

    # Nach 90 Sekunden (6 Fehlversuche):
    if [ $FAILURES -ge $THRESHOLD ]; then
      echo "[AUTO-PROMOTE] Primary seit 90s offline! Befördere Postgres automatisch auf Read-Write..."
      docker exec kcfallum-db su-exec postgres pg_ctl promote -D /var/lib/postgresql/data
      echo "[AUTO-PROMOTE] Erfolgreich! Fallback ist nun die aktive Read-Write Datenbank."
      exit 0
    fi
  fi

  sleep 15
done
EOF

sudo chmod +x /opt/deployment/kcfallum/scripts/auto-promote.sh
sudo chown kcfallum:kcfallum /opt/deployment/kcfallum/scripts/auto-promote.sh
```

### b. Systemd-Dienst für Auto-Promote erstellen (`/etc/systemd/system/kcfallum-auto-promote.service`):

```ini
[Unit]
Description=kcfallum Automated Database Failover Promotion
After=kcfallum.service tailscaled.service docker.service
Requires=kcfallum.service

[Service]
Type=simple
User=root
Restart=on-failure
RestartSec=10
ExecStart=/opt/deployment/kcfallum/scripts/auto-promote.sh

[Install]
WantedBy=multi-user.target
```

Aktivieren auf dem Fallback (`fallback`):
```bash
sudo systemctl daemon-reload
sudo systemctl enable --now kcfallum-auto-promote.service
```

---

### c. Manuelles Notfall-Kommando (Optional)
Falls du den Server jemals manuell sofort auf Read-Write schalten möchtest:
```bash
docker exec kcfallum-db su-exec postgres pg_ctl promote -D /var/lib/postgresql/data
```
