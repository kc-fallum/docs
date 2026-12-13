---
title: Deployment (Primary Server)
description: Produktiver Systemd-Betrieb auf dem Primary-Heimserver deploy im Active-Active-Verbund mit Cloud-Datenhaltung
sidebar_position: 3
---

# Deployment (Primary Server)

Diese Seite beschreibt die spezifische Einrichtung des produktiven Heimservers `deploy`. Die gemeinsamen Grundlagen müssen vorab abgeschlossen sein:

- [Voraussetzungen & Basis-Setup](./voraussetzungen.md) (Hostname `deploy`)
- [Einrichtung & Start](./ablauf.md) (`systemd-creds` für `server-deploy-prod`, Root-Repo ohne Submodules, Docker Login)

Auf `deploy` laufen die Kern-Vereinsdienste (im Active-Active-Verbund mit `fallback` über Neon PostgreSQL, Upstash Redis und Cloudflare R2) sowie die heimserver-exklusiven Dienste (Minecraft-Cluster, `gameserver-service`, lokales MinIO für Minecraft-Restic-Backups und Beszel-Monitoring).

---

## Systemd-Service (`kcfallum.service`)

Damit der Stack nach jedem Neustart automatisch und **ohne Klartext-`.env`-Datei** über Infisical startet, liest `/etc/systemd/system/kcfallum.service` die verschlüsselten Universal-Auth-Zugangsdaten über `LoadCredentialEncrypted=` direkt aus dem Arbeitsspeicher (`$CREDENTIALS_DIRECTORY`), holt **einmalig** ein kurzlebiges `INFISICAL_TOKEN` und entfernt die Auth-Variablen sofort wieder aus der Shell-Umgebung:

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
LoadCredentialEncrypted=infisical-client-id:/etc/credstore.encrypted/infisical-client-id.cred
LoadCredentialEncrypted=infisical-client-secret:/etc/credstore.encrypted/infisical-client-secret.cred

ExecStart=/bin/sh -eu -c '\
  export INFISICAL_UNIVERSAL_AUTH_CLIENT_ID="$(cat "$CREDENTIALS_DIRECTORY/infisical-client-id")"; \
  export INFISICAL_UNIVERSAL_AUTH_CLIENT_SECRET="$(cat "$CREDENTIALS_DIRECTORY/infisical-client-secret")"; \
  export INFISICAL_TOKEN="$(/usr/bin/infisical login --method=universal-auth --silent --plain)"; \
  unset INFISICAL_UNIVERSAL_AUTH_CLIENT_ID INFISICAL_UNIVERSAL_AUTH_CLIENT_SECRET; \
  /usr/bin/infisical run --env=prod -- /bin/sh -eu -c '\'' \
    /usr/bin/git -C /opt/deployment/kcfallum -c http.extraheader="Authorization: Basic $(printf "x-access-token:%s" "$GITHUB_TOKEN" | base64 -w0)" pull origin main; \
    printf "%s" "$GITHUB_TOKEN" | /usr/bin/docker login ghcr.io -u token --password-stdin; \
    /usr/bin/docker compose -f docker-compose.prod.yml pull; \
    /usr/bin/docker compose -f docker-compose.prod.yml up -d \
  '\'''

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
- **API-Health:** `https://api.kcfallum.de/health` (Gateway und alle Backend-Services liefern `ok: true`).
- **Monitoring:** `https://status.kcfallum.de/` (zeigt `deploy` und `fallback` gemeinsam).
- **Wartungszugriff:** Über Tailscale SSH per `ssh kcfallum@deploy`.

---

## Tailscale-ACLs härten

In den **Tailscale-ACLs** den Zugriff strikt nach Rolle trennen (statt `* -> *`), sodass der öffentliche OCI-VPS (`kcfallum`) ausschließlich Gaming-Ports auf `deploy` erreicht und keinen Zugriff auf SSH oder interne Dienste hat:

- `kcfallum` (OCI-VPS) → nur `25565/tcp`, `19132/udp`, `19133/udp`, `24454/udp` auf `deploy`
