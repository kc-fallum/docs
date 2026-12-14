---
title: Fallback Server (Active-Active)
description: Stateless Active-Active-Betrieb mit docker-compose.fallback.yml, Oracle-VPS Primary (PostgreSQL + MinIO über Tailscale), Upstash Redis und Tunnel-Replica
sidebar_position: 4
---

# Fallback Server (Active-Active)

`deploy` und `fallback` betreiben die Kern-Vereinsdienste im **stateless Active-Active-Modus**:

- **Gemeinsamer Daten-Primary über Tailscale:** PostgreSQL 16 und MinIO (`kcfallum-media`) laufen zentral auf dem **Oracle VPS `kcfallum`** (`100.100.250.80:5432` bzw. `9000`, `DB_SSL=false`, Transportverschlüsselung über Tailscale); der Cache läuft auf **Upstash Redis** (`eu-central-1` Frankfurt, `rediss://`).
- **Echtes Active-Active-Failover (0 s Downtime):** Beide Server starten `cloudflared` gleichzeitig mit demselben `CLOUDFLARE_TUNNEL_TOKEN` (`kcfallum_PROD`). Fällt ein Anwendungs-Node aus, leitet Cloudflare Anfragen automatisch und unterbrechungsfrei an den anderen weiter — **ohne** Split-Brain und **ohne** manuelles Failback.
- **Lokale Dienste nur auf `deploy`:** Minecraft-Cluster, `gameserver-service`, `beszel`-Hub, lokales MinIO (Minecraft-Restic-Backups & `kcfallum-media-mirror`) sowie die Read-Only-Datenbank-Replica (`kcfallum-db-replica`, `kcfallum-db-backup`) laufen nur auf `deploy`. Web-Zugänge (`game.kcfallum.de`, `status.kcfallum.de`) laufen über `kcfallum_HOME`.

Die gemeinsamen Grundlagen müssen vorab abgeschlossen sein:

- [Voraussetzungen & Basis-Setup](./voraussetzungen.md) (Hostname `fallback`, eigener One-Time Tailscale Auth-Key)
- [Einrichtung & Start](./ablauf.md) (`systemd-creds` für `server-fallback-prod`, `deploy-bundle.tar.gz` mit `--path=/fallback`, Docker Login)

---

## Infisical-Zugriff für den Fallback-Server (`/fallback`)

Der Fallback-Server nutzt eine eigene Infisical Machine Identity (**`server-fallback-prod`**, `Universal Auth`, Rolle `Viewer`), deren Zugangsdaten verschlüsselt via `systemd-creds` in `/etc/credstore.encrypted/` liegen (keine Klartext-`.env`-Datei auf dem Server).

1. Im Infisical-Projekt `kcfallum` (`Production`) den Ordner `/fallback` anlegen und per **Secret Import** die benötigten Kern-Ordner verknüpfen (`/auth`, `/core`, `/database`, `/email`, `/gateway`, `/google`, `/media`, `/public`, `/security`, `/service`, `/setting`, `/storage`, `/transaction`).
2. Direkt in `/fallback` hinterlegen bzw. überschreiben:
   - `CLOUDFLARE_TUNNEL_TOKEN` (Token des gemeinsamen Tunnels `kcfallum_PROD`)
   - `ENABLE_CRON=false` (verhindert doppelte stündliche/tägliche Cron-Events neben `deploy`)
   - `BESZEL_AGENT_KEY` und `BESZEL_AGENT_TOKEN` (für das Monitoring in `https://status.kcfallum.de/`)
   - `GITHUB_TOKEN` (eigener `read:packages`-PAT für `fallback`)
3. Alle Start- und Pull-Befehle nutzen `--env=prod --path=/fallback`.

---

## Systemd-Service (`kcfallum.service`) & nächtliches Image-Update

Erstelle auf `fallback` `/etc/systemd/system/kcfallum.service`:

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
LoadCredentialEncrypted=infisical-client-id:/etc/credstore.encrypted/infisical-client-id.cred
LoadCredentialEncrypted=infisical-client-secret:/etc/credstore.encrypted/infisical-client-secret.cred

ExecStart=/bin/sh -eu -c '\
  export INFISICAL_UNIVERSAL_AUTH_CLIENT_ID="$(cat "$CREDENTIALS_DIRECTORY/infisical-client-id")"; \
  export INFISICAL_UNIVERSAL_AUTH_CLIENT_SECRET="$(cat "$CREDENTIALS_DIRECTORY/infisical-client-secret")"; \
  export INFISICAL_TOKEN="$(/usr/bin/infisical login --method=universal-auth --silent --plain)"; \
  unset INFISICAL_UNIVERSAL_AUTH_CLIENT_ID INFISICAL_UNIVERSAL_AUTH_CLIENT_SECRET; \
  /usr/bin/infisical run --env=prod --path=/fallback --projectId=2149aa82-4f00-4284-a477-b52e6d0534e9 -- /bin/sh -eu -c '\'' \
    ASSET_URL="$(/usr/bin/curl -fsSL -H "Authorization: Bearer $${GITHUB_TOKEN}" -H "Accept: application/vnd.github+json" https://api.github.com/repos/kc-fallum/root/releases/tags/deploy-latest | /usr/bin/python3 -c "import sys,json; print(next(a[\"url\"] for a in json.load(sys.stdin)[\"assets\"] if a[\"name\"]==\"deploy-bundle.tar.gz\"))")"; \
    /usr/bin/curl -fsSL -H "Authorization: Bearer $${GITHUB_TOKEN}" -H "Accept: application/octet-stream" "$$ASSET_URL" | /usr/bin/tar -xz -C /opt/deployment/kcfallum; \
    printf "%%s" "$${GITHUB_TOKEN}" | /usr/bin/docker login ghcr.io -u token --password-stdin; \
    /usr/bin/docker compose -f docker-compose.fallback.yml pull; \
    /usr/bin/docker compose -f docker-compose.fallback.yml up -d \
  '\'''

ExecStop=/usr/bin/docker compose -f docker-compose.fallback.yml down

[Install]
WantedBy=multi-user.target
```

Aktivieren:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now kcfallum.service
```

### Nächtliches Image-Update per Systemd-Timer

Da `cron` keinen Zugriff auf `LoadCredentialEncrypted=` hat, erfolgt das nächtliche Image-Update um `04:00` Uhr über ein Systemd-Unit-Paar:

1. `/etc/systemd/system/kcfallum-pull.service`:
   ```ini
   [Unit]
   Description=kcfallum Fallback Nightly Image Update via Infisical
   After=docker.service network-online.target

   [Service]
   Type=oneshot
   WorkingDirectory=/opt/deployment/kcfallum
   User=kcfallum
   Group=kcfallum
   LoadCredentialEncrypted=infisical-client-id:/etc/credstore.encrypted/infisical-client-id.cred
   LoadCredentialEncrypted=infisical-client-secret:/etc/credstore.encrypted/infisical-client-secret.cred
   ExecStart=/bin/sh -eu -c '\
     export INFISICAL_UNIVERSAL_AUTH_CLIENT_ID="$(cat "$CREDENTIALS_DIRECTORY/infisical-client-id")"; \
     export INFISICAL_UNIVERSAL_AUTH_CLIENT_SECRET="$(cat "$CREDENTIALS_DIRECTORY/infisical-client-secret")"; \
     export INFISICAL_TOKEN="$(/usr/bin/infisical login --method=universal-auth --silent --plain)"; \
     unset INFISICAL_UNIVERSAL_AUTH_CLIENT_ID INFISICAL_UNIVERSAL_AUTH_CLIENT_SECRET; \
     /usr/bin/infisical run --env=prod --path=/fallback --projectId=2149aa82-4f00-4284-a477-b52e6d0534e9 -- /bin/sh -eu -c '\'' \
       ASSET_URL="$(/usr/bin/curl -fsSL -H "Authorization: Bearer $${GITHUB_TOKEN}" -H "Accept: application/vnd.github+json" https://api.github.com/repos/kc-fallum/root/releases/tags/deploy-latest | /usr/bin/python3 -c "import sys,json; print(next(a[\"url\"] for a in json.load(sys.stdin)[\"assets\"] if a[\"name\"]==\"deploy-bundle.tar.gz\"))")"; \
       /usr/bin/curl -fsSL -H "Authorization: Bearer $${GITHUB_TOKEN}" -H "Accept: application/octet-stream" "$$ASSET_URL" | /usr/bin/tar -xz -C /opt/deployment/kcfallum; \
       printf "%%s" "$${GITHUB_TOKEN}" | /usr/bin/docker login ghcr.io -u token --password-stdin; \
       /usr/bin/docker compose -f docker-compose.fallback.yml pull; \
       /usr/bin/docker compose -f docker-compose.fallback.yml up -d \
     '\'''
   ```
2. `/etc/systemd/system/kcfallum-pull.timer`:
   ```ini
   [Unit]
   Description=Daily 04:00 Image Update for kcfallum Fallback

   [Timer]
   OnCalendar=*-*-* 04:00:00
   Persistent=true

   [Install]
   WantedBy=timers.target
   ```
3. Timer aktivieren:
   ```bash
   sudo systemctl daemon-reload
   sudo systemctl enable --now kcfallum-pull.timer
   ```

---

## Monitoring in Beszel (`status.kcfallum.de`)

`docker-compose.fallback.yml` startet automatisch den `beszel-agent`-Container (`HUB_URL: https://status.kcfallum.de`). Er verbindet sich ausgehend per WebSocket mit dem Beszel-Hub auf `deploy`, sodass beide Server (`deploy` und `fallback`) inklusive aller laufenden Container nebeneinander unter `https://status.kcfallum.de/` überwacht werden können.
