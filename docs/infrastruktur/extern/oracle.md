---
title: Oracle Cloud (OCI)
description: Schlanker OCI-VPS als reiner Gaming-Relay für Minecraft-Ports über Tailscale
sidebar_position: 3
---

# Oracle Cloud (OCI)

Dashboards: [OCI Compute Instances](https://cloud.oracle.com/compute/instances?region=eu-frankfurt-1) · [VCN `minecraft-network`](https://cloud.oracle.com/networking/vcns/ocid1.vcn.oc1.eu-frankfurt-1.amaaaaaao3nktqqaqb4btsot2jh6kesmgrqd7car4eckxlet5llyresuefhq?region=eu-frankfurt-1) · [Default Security List](https://cloud.oracle.com/networking/vcns/ocid1.vcn.oc1.eu-frankfurt-1.amaaaaaao3nktqqaqb4btsot2jh6kesmgrqd7car4eckxlet5llyresuefhq/security-lists/ocid1.securitylist.oc1.eu-frankfurt-1.aaaaaaaapqj2qkq6mp5awnoqjthzafhygbnc37qng4zovv2wxl2sops4k5ba/security-rules?region=eu-frankfurt-1)

Die KC-Fallum-Plattform wird **nicht** in der Oracle Cloud gehostet – sämtliche Web-Dienste, Datenbanken und Spieleserver laufen **zu Hause** auf dem Heimserver `deploy`. Die OCI-Instanz dient ausschließlich als öffentlich erreichbarer Einstiegspunkt (`play.kcfallum.de`) zur Weiterleitung der Minecraft-TCP/UDP-Ports über Tailscale an den Heimserver. Alle Web-Ports (`80`, `443`) sind geschlossen; Web-Traffic läuft vollständig über den [Cloudflare Tunnel](./cloudflare/tunnel.md).

```mermaid
flowchart LR
    MC([Minecraft Clients]) -->|"play.kcfallum.de (92.5.52.126)<br/>TCP 25565 · UDP 19132, 19133, 24454"| OCI["OCI VM KCFallum<br/>1 OCPU · 1 GB RAM"]
    OCI -->|"Tailscale Mesh<br/>100.100.250.80 -> 100.104.31.34"| Home["Heimserver deploy<br/>velocity-proxy"]
```

## Instanz-Eckdaten (`KCFallum`)

| Eigenschaft | Wert |
|---|---|
| **Region / AD** | `eu-frankfurt-1` (Frankfurt, `AD-3`) |
| **Tier** | `Always Free` |
| **Shape** | `VM.Standard.E2.1.Micro` (**1 OCPU, 1 GB RAM**, `0.48 Gbps`) |
| **Betriebssystem** | Canonical Ubuntu `22.04` (Kernel `6.8.0-1060-oracle`) |
| **Öffentliche IPv4** | `92.5.52.126` (DNS `A play.kcfallum.de`, `DNS only`) |
| **Private IPv4** | `10.0.0.5` |
| **Tailscale-Node** | `kcfallum` (`100.100.250.80`) |

## Netzwerk & Firewall (`minecraft-network`)

Das VCN `minecraft-network` (`10.0.0.0/16`) teilt sich in das öffentliche Subnet `10.0.0.0/24` (mit Internet Gateway) und das private Subnet `10.0.1.0/24` (mit NAT Gateway).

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
