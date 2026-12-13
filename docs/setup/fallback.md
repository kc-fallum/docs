---
title: Fallback Server (Active-Active)
description: Stateless Active-Active-Betrieb mit docker-compose.fallback.yml, Neon PostgreSQL, Upstash Redis, Cloudflare R2 und Tunnel-Replica
sidebar_position: 4
---

# Fallback Server (Active-Active)

`deploy` und `fallback` betreiben die Kern-Vereinsdienste im **stateless Active-Active-Modus**:

- **Gemeinsamer Zustand in der EU-Cloud:** PostgreSQL läuft auf **Neon** (`eu-central-1` Frankfurt, `DB_SSL=true`), der Cache auf **Upstash Redis** (`eu-central-1` Frankfurt, `rediss://`) und die Vereins-Medien (`kcfallum-media`) in **Cloudflare R2** (EU-Jurisdiktion, privat, `S3_REGION=auto`).
- **Echtes Active-Active-Failover (0 s Downtime):** Beide Server starten `cloudflared` gleichzeitig mit demselben `CLOUDFLARE_TUNNEL_TOKEN` (`kcfallum_PROD`). Fällt ein Server aus, leitet Cloudflare Anfragen automatisch und unterbrechungsfrei an den anderen weiter – **ohne** Datenbank-Replikation, **ohne** `auto-promote`, **ohne** Split-Brain und **ohne** manuelles Failback.
- **Lokale Dienste nur auf `deploy`:** Minecraft-Cluster, `gameserver-service`, `beszel`-Hub und lokales MinIO (ausschließlich für Minecraft-Restic-Backups) laufen nur auf `deploy` und werden über den separaten Tunnel `kcfallum_HOME` (`game.kcfallum.de`, `status.kcfallum.de`) ausgeliefert.

Die gemeinsamen Grundlagen müssen vorab abgeschlossen sein:

- [Voraussetzungen & Basis-Setup](./voraussetzungen.md) (Hostname `fallback`, eigener One-Time Tailscale Auth-Key)
- [Einrichtung & Start](./ablauf.md) (`systemd-creds` für `server-fallback-prod`, Root-Repo ohne Submodules mit `--path=/fallback`, Docker Login)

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
  /usr/bin/infisical run --env=prod --path=/fallback -- /bin/sh -eu -c '\'' \
    /usr/bin/git -C /opt/deployment/kcfallum -c http.extraheader="Authorization: Basic $(printf "x-access-token:%s" "$GITHUB_TOKEN" | base64 -w0)" pull origin main; \
    printf "%s" "$GITHUB_TOKEN" | /usr/bin/docker login ghcr.io -u token --password-stdin; \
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
     /usr/bin/infisical run --env=prod --path=/fallback -- /bin/sh -eu -c '\'' \
       /usr/bin/git -C /opt/deployment/kcfallum -c http.extraheader="Authorization: Basic $(printf "x-access-token:%s" "$GITHUB_TOKEN" | base64 -w0)" pull origin main; \
       printf "%s" "$GITHUB_TOKEN" | /usr/bin/docker login ghcr.io -u token --password-stdin; \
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
