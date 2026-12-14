---
title: Oracle Cloud (OCI)
description: OCI-VPS als zentraler Daten-Primary (PostgreSQL 16 + MinIO über Tailscale) und Gaming-Relay für Minecraft-Ports
sidebar_position: 3
---

# Oracle Cloud (OCI)

Dashboards: [OCI Compute Instances](https://cloud.oracle.com/compute/instances?region=eu-frankfurt-1) · [VCN `minecraft-network`](https://cloud.oracle.com/networking/vcns/ocid1.vcn.oc1.eu-frankfurt-1.amaaaaaao3nktqqaqb4btsot2jh6kesmgrqd7car4eckxlet5llyresuefhq?region=eu-frankfurt-1) · [Default Security List](https://cloud.oracle.com/networking/vcns/ocid1.vcn.oc1.eu-frankfurt-1.amaaaaaao3nktqqaqb4btsot2jh6kesmgrqd7car4eckxlet5llyresuefhq/security-lists/ocid1.securitylist.oc1.eu-frankfurt-1.aaaaaaaapqj2qkq6mp5awnoqjthzafhygbnc37qng4zovv2wxl2sops4k5ba/security-rules?region=eu-frankfurt-1)

Die OCI-Instanz `KCFallum` erfüllt zwei Aufgaben:

1. **Zentraler Daten-Primary (`docker-compose.vps.yml`):** Hostet **PostgreSQL 16** (alle 5 Service-Datenbanken) und **MinIO** (Bucket `kcfallum-media` für Galerie & Medien). Beide Dienste sind ausschließlich an die **Tailscale-IP (`100.100.250.80`)** gebunden und nicht aus dem öffentlichen Internet erreichbar. `deploy` und `fallback` schreiben direkt gegen diesen Primary; `deploy` zieht zusätzlich eine Read-Only-Replikation (Hot Standby + 15-Minuten-MinIO-Mirror).
2. **Minecraft-Relay (`play.kcfallum.de`):** Öffentlich erreichbarer Einstiegspunkt zur Weiterleitung der Minecraft-TCP/UDP-Ports über Tailscale an den Heimserver `deploy`. Alle Web-Ports (`80`, `443`) bleiben geschlossen; Web-Traffic läuft vollständig über den [Cloudflare Tunnel](./cloudflare/tunnel.md).

```mermaid
flowchart LR
    MC([Minecraft Clients]) -->|"play.kcfallum.de (92.5.52.126)<br/>TCP 25565 · UDP 19132, 19133, 24454"| OCI["OCI VM KCFallum<br/>1 OCPU · 1 GB RAM + 2 GB Swap"]
    OCI -->|"Tailscale Mesh<br/>100.100.250.80 -> 100.104.31.34"| Home["Heimserver deploy<br/>velocity-proxy + RO-Replica"]
    Home -->|"Tailscale (5432 / 9000)"| OCI
    Fallback["Fallback-Server"] -->|"Tailscale (5432 / 9000)"| OCI
```

## Instanz-Eckdaten (`KCFallum`)

| Eigenschaft | Wert |
|---|---|
| **Region / AD** | `eu-frankfurt-1` (Frankfurt, `AD-3`) |
| **Tier** | `Always Free` (bis zu 200 GB Block Storage & 10 TB Outbound/Monat inklusive) |
| **Shape** | `VM.Standard.E2.1.Micro` (**1 OCPU, 1 GB RAM + 2 GiB Swapfile**, `0.48 Gbps`) |
| **Betriebssystem** | Canonical Ubuntu `22.04` (Kernel `6.8.0-1060-oracle`) |
| **Öffentliche IPv4** | `92.5.52.126` (DNS `A play.kcfallum.de`, `DNS only`) |
| **Private IPv4** | `10.0.0.5` |
| **Tailscale-Node** | `kcfallum` (`100.100.250.80`) |

## RAM-Optimierung & Systemd-Betrieb (`docker-compose.vps.yml`)

Damit PostgreSQL 16 und MinIO stabil auf 1 GB RAM laufen:

- **2 GiB Swapfile** (`/swapfile`, `vm.swappiness=20`) als Puffer für Upload-Spitzen.
- **`fwupd`** deaktiviert und maskiert (`systemctl mask fwupd`, spart ~143 MiB RAM).
- **Container-Limits in `docker-compose.vps.yml`:**
  - `kcfallum-db-primary` (`postgres:16-alpine`): `mem_limit: 200m`, `shared_buffers=64MB`, `max_connections=40`, `wal_level=replica`, `max_slot_wal_keep_size=2GB` (Schutz gegen volllaufende Platte bei Offline-Replica).
  - `kcfallum-minio-primary` (`coollabsio/minio:latest`): `mem_limit: 300m`, `GOMEMLIMIT=220MiB`, `MINIO_API_REQUESTS_MAX=50`.
- **Start über `kcfallum.service` (via `deploy-bundle.tar.gz`):** Da Ubuntu 22.04 noch `systemd 249` nutzt (ohne `systemd-creds`), liest die Unit die Infisical-Credentials über `LoadCredential=` aus `root`-only-Dateien (`/etc/credstore/`, `chmod 600`) in den RAM, lädt das aktuelle `deploy-bundle.tar.gz` aus dem GitHub Release `deploy-latest` nach `/opt/deployment/kcfallum` und startet `docker-compose.vps.yml` via `infisical run --env=prod --path=/persistence --projectId=2149aa82-4f00-4284-a477-b52e6d0534e9`:

```ini
[Unit]
Description=kcfallum VPS Data Primary (PostgreSQL + MinIO) via Infisical
Requires=docker.service tailscaled.service
After=docker.service tailscaled.service network-online.target

[Service]
Type=oneshot
RemainAfterExit=yes
WorkingDirectory=/opt/deployment/kcfallum
User=ubuntu
Group=ubuntu
LoadCredential=infisical-client-id:/etc/credstore/infisical-client-id
LoadCredential=infisical-client-secret:/etc/credstore/infisical-client-secret

ExecStart=/bin/sh -eu -c '\
  export INFISICAL_UNIVERSAL_AUTH_CLIENT_ID="$(cat "$CREDENTIALS_DIRECTORY/infisical-client-id")"; \
  export INFISICAL_UNIVERSAL_AUTH_CLIENT_SECRET="$(cat "$CREDENTIALS_DIRECTORY/infisical-client-secret")"; \
  export INFISICAL_TOKEN="$(/usr/bin/infisical login --method=universal-auth --silent --plain)"; \
  unset INFISICAL_UNIVERSAL_AUTH_CLIENT_ID INFISICAL_UNIVERSAL_AUTH_CLIENT_SECRET; \
  /usr/bin/infisical run --env=prod --path=/persistence --projectId=2149aa82-4f00-4284-a477-b52e6d0534e9 -- /bin/sh -eu -c '\'' \
    ASSET_URL="$(/usr/bin/curl -fsSL -H "Authorization: Bearer $${GITHUB_TOKEN}" -H "Accept: application/vnd.github+json" https://api.github.com/repos/kc-fallum/root/releases/tags/deploy-latest | /usr/bin/python3 -c "import sys,json; print(next(a[\"url\"] for a in json.load(sys.stdin)[\"assets\"] if a[\"name\"]==\"deploy-bundle.tar.gz\"))")"; \
    /usr/bin/curl -fsSL -H "Authorization: Bearer $${GITHUB_TOKEN}" -H "Accept: application/octet-stream" "$$ASSET_URL" | /usr/bin/tar -xz -C /opt/deployment/kcfallum; \
    /usr/bin/docker compose -f docker-compose.vps.yml pull; \
    /usr/bin/docker compose -f docker-compose.vps.yml up -d \
  '\'''

ExecStop=/usr/bin/docker compose -f docker-compose.vps.yml down

[Install]
WantedBy=multi-user.target
```

## Netzwerk & Firewall (`minecraft-network`)

Das VCN `minecraft-network` (`10.0.0.0/16`) teilt sich in das öffentliche Subnet `10.0.0.0/24` (mit Internet Gateway) und das private Subnet `10.0.1.0/24` (mit NAT Gateway). Die Datenbank- und S3-Ports (`5432`, `9000`) werden **nicht** in der öffentlichen Security List freigegeben, sondern ausschließlich über Tailscale erreicht.

### Ingress-Regeln (`Default Security List for minecraft-network`)

Alle Regeln sind Stateful:

| Protokoll | Quelle | Ziel-Port | Aufgabe |
|---|---|---|---|
| `TCP` | `0.0.0.0/0` | `22` | SSH-Administration |
| `TCP` | `0.0.0.0/0` | `25565` | Minecraft Java |
| `UDP` | `0.0.0.0/0` | `19132` | Minecraft Bedrock (Geyser) |
| `UDP` | `0.0.0.0/0` | `19133` | Minecraft Bedrock Zusatzport |
| `UDP` | `0.0.0.0/0` | `24454` | Simple Voice Chat |
| `ICMP` | `0.0.0.0/0` / `10.0.0.0/16` | Type `3` / `4` | Path MTU / Destination Unreachable |

### Egress-Regeln

- `All Protocols` nach `0.0.0.0/0` erlaubt (erforderlich für die ausgehende Tailscale-Verbindung zum Heimserver `deploy`).
