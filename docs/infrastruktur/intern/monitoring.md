---
title: Monitoring (Beszel)
description: Host- und Container-Überwachung mit Beszel und OIDC-Anbindung unter status.kcfallum.de
sidebar_position: 3
---

# Monitoring (Beszel)

Status- & Report-Seite: [https://status.kcfallum.de/](https://status.kcfallum.de/)

Für das Host- und Container-Monitoring läuft **Beszel** direkt auf dem Heimserver `deploy`. Über das Web-Interface lassen sich CPU, Arbeitsspeicher, Festplattenbelegung, Netzwerkdurchsatz, Systemtemperatur sowie der Zustand einzelner Docker-Container einsehen.

## Aufbau im Compose-Setup

| Dienst | Image | Netzwerk / Bindung | Aufgabe |
|---|---|---|---|
| `beszel` | `henrygd/beszel:latest` | `edge_net`, `backend_net`, `127.0.0.1:8090:8090` | Web-Hub (`APP_URL: https://status.kcfallum.de`), persistiert Daten in `./beszel_data` |
| `beszel-agent` | `henrygd/beszel-agent:latest` | `network_mode: host` | Liest Host- und Container-Metriken über `/var/run/docker.sock:ro` und sendet sie per Unix-Socket `./beszel_socket/beszel.sock` an den Hub |

Der Agent authentifiziert sich gegenüber dem Hub über `BESZEL_AGENT_TOKEN` und `BESZEL_AGENT_KEY` aus Infisical.

> [!IMPORTANT]
> Für die Erreichbarkeit von `https://status.kcfallum.de` muss im Cloudflare Tunnel `kcfallum_PROD` eine Public-Hostname-Route `status.kcfallum.de` → `http://beszel:8090` (inkl. proxied `CNAME`-Record) eingerichtet sein und der Container `beszel` im Docker-Netzwerk `edge_net` (zusätzlich zu `backend_net` für `backend-gameservice`) hängen.

## Authentifizierung & Gameserver-Integration

- **Login per OIDC:** Die Anmeldung auf `status.kcfallum.de` läuft als OpenID-Connect-Flow gegen `backend-auth` (registrierter OIDC-Client `beszel`, erfordert die Berechtigung `status:view`).
- **Metriken im Gameserver-Interface:** `backend-gameservice` fragt über den `BeszelClient` historische `container_stats` (CPU und RAM für `kc-gameserver-<id>`) vom Beszel-Hub ab, damit laufende Minecraft-Server im Gameserver-Frontend eigene Auslastungsdiagramme anzeigen können.
