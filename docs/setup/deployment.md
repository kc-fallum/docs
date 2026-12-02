---
title: Deployment (Primary Server)
description: Produktiver Systemd-Betrieb auf dem Primary-Heimserver deploy und optionale Vorbereitung für Replikation
sidebar_position: 3
---

# Deployment (Primary Server)

Diese Seite beschreibt die spezifische Einrichtung des produktiven Heimservers `deploy`. Die gemeinsamen Grundlagen müssen vorab abgeschlossen sein:

- [Voraussetzungen & Basis-Setup](./voraussetzungen.md) (Hostname `deploy`)
- [Einrichtung & Start](./ablauf.md) (Root-Repo ohne Submodules, PAT, Infisical, initialer Start)

---

## Systemd-Service (`kcfallum.service`)

Damit der Stack nach jedem Neustart automatisch über Infisical startet, wird `/etc/systemd/system/kcfallum.service` angelegt:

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

ExecStop=/usr/bin/docker compose -f docker-compose.prod.yml down

[Install]
WantedBy=multi-user.target
```

Aktivieren und starten:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now kcfallum.service
```

---

## Funktionsprüfung & Wartung

- **Container-Status:**
  ```bash
  docker compose -f /opt/deployment/kcfallum/docker-compose.prod.yml ps
  ```
- **API-Health:** `https://api.kcfallum.de/health` (Gateway und alle 7 Backend-Services liefern `ok: true`).
- **Wartungszugriff:** Über Tailscale SSH per `ssh kcfallum@deploy`.

---

## Vorbereitung für optionalen Fallback-Anschluss

Wird zusätzlich ein [Fallback Server (Standby)](./fallback.md) betrieben, sind auf `deploy` folgende Schritte erforderlich:

### 1. PostgreSQL-Port per Firewall auf Tailscale begrenzen

Port `5432` darf ausschließlich über das Tailscale-Interface erreichbar sein:

```bash
sudo ufw allow in on tailscale0 to any port 5432
sudo ufw enable
```

### 2. Replikationsrolle in PostgreSQL anlegen

```bash
su - kcfallum -c "infisical run --env=prod -- sh -c 'docker exec -i kcfallum-db psql -U \${DB_USER} -d postgres -c \"CREATE ROLE replicator WITH REPLICATION LOGIN PASSWORD '\''\${REPLICATION_PASSWORD}'\'';\"'"
```

Replikation auf `deploy` prüfen:

```bash
docker exec -it kcfallum-db psql -U kegelclub_user -d postgres -c "SELECT client_addr, state, sync_state FROM pg_stat_replication;"
```

### 3. MinIO-Spiegelung (`minio-media-sync.service`)

Erstelle auf `deploy` `/etc/systemd/system/minio-media-sync.service`, um den Media-Bucket über Tailscale an `fallback` zu spiegeln:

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

Aktivieren:

```bash
sudo systemctl daemon-reload && sudo systemctl enable --now minio-media-sync
```

### 4. Daten-Sync (`lsyncd`)

In `/etc/lsyncd/lsyncd.conf.lua` auf `deploy`:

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

Aktivieren:

```bash
sudo systemctl daemon-reload && sudo systemctl enable --now lsyncd
```
