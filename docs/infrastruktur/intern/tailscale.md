---
title: Tailscale
description: Privates WireGuard-Mesh zwischen Heimserver deploy und Oracle-VPS kcfallum
sidebar_position: 4
---

# Tailscale

Dashboard: [Tailscale Machines](https://console.tailscale.com/admin/machines)

Tailscale spannt das private WireGuard-Netzwerk `kcfallum.github` (`Free` Plan, MagicDNS-Domain `taild13247.ts.net`) auf. Es verbindet den Heimserver `deploy` verschlüsselt mit dem Oracle-VPS `kcfallum`, ohne dass am Heimrouter Ports geöffnet oder dynamische Heim-IPs im DNS gepflegt werden müssen.

## Verbundene Nodes

| Hostname | Tailscale IPv4 | MagicDNS | Betriebssystem | Rolle |
|---|---|---|---|---|
| `deploy` | `100.104.31.34` | `deploy.taild13247.ts.net` | Debian 13 (`amd64`) | Heimserver (Docker Compose, `velocity-proxy`, lokale GitHub Actions Runner) |
| `fallback` | `100.110.201.114` | `fallback.taild13247.ts.net` | Linux (`7.0`) | Standby-Server (Hot-Standby für Kern-Services, PostgreSQL-Replica, MinIO-Spiegel) |
| `kcfallum` | `100.100.250.80` | `kcfallum.taild13247.ts.net` | Ubuntu `22.04` (`oracle`) | OCI-VPS (`play.kcfallum.de`), leitet Gaming-Ports über Tailscale an `deploy` weiter |

## Konfiguration & Sicherheit

- **MagicDNS:** Aktiv (`100.100.100.100`, Suchdomain `taild13247.ts.net`), sodass sich Server intern über Hostnamen wie `deploy` und `kcfallum` ansprechen lassen.
- **Tailscale SSH:** Aktiviert (`action: "check"` für `autogroup:member`) – ermöglicht administrativen SSH-Zugriff auf beide Hosts über das Tailnet ohne separates SSH-Port-Exposure.
- **Routing & ACLs:** Keine Subnet-Router und keine Exit-Nodes aktiviert; Standard-Zugriffsregel (`*` → `*`) innerhalb des 1-Benutzer-Tailnets (`kcfallum@github`).
