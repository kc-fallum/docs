---
title: Fallback Server (Standby)
description: Optionaler Hot-Standby-Betrieb mit docker-compose.fallback.yml, PostgreSQL-Replikation und Auto-Promote
sidebar_position: 4
---

# Fallback Server (Standby)

> [!NOTE]
> Produktiv läuft die Umgebung aktuell als Single-Node auf dem Heimserver `deploy` (kein aktiver `fallback`-Node im Tailnet, Cloudflare Load Balancing ist derzeit nicht aktiviert). Diese Anleitung dokumentiert den im Repository (`docker-compose.fallback.yml`, `scripts/auto-promote.sh`) vorbereiteten Hot-Standby-Betrieb.

Die gemeinsamen Grundlagen müssen vorab abgeschlossen sein:

- [Voraussetzungen & Basis-Setup](./voraussetzungen.md) (Hostname `fallback`)
- [Einrichtung & Start](./ablauf.md) (Root-Repo ohne Submodules, PAT, Infisical)

`docker-compose.fallback.yml` betreibt ausschließlich die Kern-Vereinsdienste (ohne Minecraft-Cluster, Gameserver-Frontend, Beszel und `postgres-backup`).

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

# 1. Neuesten Stand aus Git holen (ohne Submodule)
ExecStartPre=/usr/bin/git -C /opt/deployment/kcfallum pull origin main

# 2. Login bei ghcr.io mit Token aus Infisical
ExecStartPre=/usr/bin/infisical run --env=prod -- sh -c 'echo "$GITHUB_TOKEN" | /usr/bin/docker login ghcr.io -u kcfallum --password-stdin'

# 3. Fallback-Images pullen
ExecStartPre=/usr/bin/infisical run --env=prod -- /usr/bin/docker compose -f docker-compose.fallback.yml pull

# 4. Container-Stack starten (Secrets nur im RAM)
ExecStart=/usr/bin/infisical run --env=prod -- /usr/bin/docker compose -f docker-compose.fallback.yml up -d

ExecStop=/usr/bin/docker compose -f docker-compose.fallback.yml down

[Install]
WantedBy=multi-user.target
```

Aktivieren:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now kcfallum.service
```

Um neue Images täglich um `04:00` Uhr vorab zu laden (genug Puffer für ein Rollback auf dem Primary), einen Cronjob einrichten:

```bash
(crontab -u kcfallum -l 2>/dev/null; echo "0 4 * * * cd /opt/deployment/kcfallum && git pull origin main && infisical run --env=prod -- docker compose -f docker-compose.fallback.yml pull") | crontab -u kcfallum -
```

---

## Initialer Datenbank-Klon & Standby-Prüfung

Voraussetzung: Auf `deploy` sind Port `5432` über `tailscale0` und die Rolle `replicator` eingerichtet (siehe [Deployment (Primary Server)](./deployment.md#vorbereitung-für-optionalen-fallback-anschluss)).

1. Initialen Standby-Klon über Tailscale auf `fallback` ziehen:
   ```bash
   su - kcfallum -c "infisical run --env=prod -- sh -c 'docker run --rm -e PGPASSWORD=\$REPLICATION_PASSWORD -v kcfallum_postgres_data:/var/lib/postgresql/data postgres:16-alpine pg_basebackup -h deploy -p 5432 -U replicator -D /var/lib/postgresql/data -Fp -Xs -P -R'"
   ```
2. Standby-Modus prüfen (muss `t` für `true` liefern):
   ```bash
   docker exec -it kcfallum-db psql -U kegelclub_user -d postgres -c "SELECT pg_is_in_recovery();"
   ```

---

## Cloudflare Failover

- **Separater Tunnel:** In Cloudflare Zero Trust einen Tunnel `kcfallum-tunnel-fallback` anlegen und dessen Token in Infisical als `CLOUDFLARE_FALLBACK_TUNNEL_TOKEN` hinterlegen.
- **Load Balancer:** Pool 1 (`kcfallum_PROD`, Priority 1) und Pool 2 (`kcfallum-tunnel-fallback`, Priority 2) anlegen sowie Healthcheck auf `GET https://api.kcfallum.de/health` (`15 s` Intervall, `4` Fehlversuche → Umschaltung nach `60 s`).

---

## Automatisches & manuelles Failover (`auto-promote`)

Das Skript `scripts/auto-promote.sh` überwacht `deploy` alle `15 s` über Tailscale (`tailscale ping` bzw. Port `5432`). Nach `6` Fehlversuchen (`90 s`) schaltet es PostgreSQL auf `fallback` automatisch von Read-Only-Standby auf Read-Write.

1. Skript ausführbar machen:
   ```bash
   sudo chmod +x /opt/deployment/kcfallum/scripts/auto-promote.sh
   sudo chown kcfallum:kcfallum /opt/deployment/kcfallum/scripts/auto-promote.sh
   ```
2. Systemd-Dienst `/etc/systemd/system/kcfallum-auto-promote.service` anlegen:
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
3. Dienst aktivieren:
   ```bash
   sudo systemctl daemon-reload
   sudo systemctl enable --now kcfallum-auto-promote.service
   ```

**Manuelle Sofort-Umschaltung im Notfall:**

```bash
docker exec kcfallum-db su-exec postgres pg_ctl promote -D /var/lib/postgresql/data
```
