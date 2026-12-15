---
title: Übersicht & Auto-Publish
description: GitHub Packages Registry, Abhängigkeitsregeln und automatisierte Publish-Pipeline für @kc-fallum/*
sidebar_position: 1
---

# Packages: Übersicht & Auto-Publish

Die fünf `@kc-fallum/*`-Pakete kapseln gemeinsame Verträge, Minecraft-Schemas, Server-Infrastruktur, Frontend-Clients und UI-Bausteine für alle Anwendungen.

---

## GitHub Packages Registry

- **Registry:** `https://npm.pkg.github.com`
- **Scope:** `@kc-fallum`
- **Authentifizierung (lokal):** Über `~/.npmrc` mit einem GitHub PAT (`read:packages`) — siehe [Einrichtung & Start](/setup/ablauf).

### Verbindliche Abhängigkeitsregel

- Interne `@kc-fallum/*`-Pakete dürfen in `package.json` und `package-lock.json` **niemals** per `file:` oder Workspace-Link (`"link": true` / `../../packages/...`) eingebunden werden.
- In CI/CD wird jedes Submodul isoliert ausgecheckt – relative Pfade schlagen dort mit `ERR_MODULE_NOT_FOUND` fehl. Alle internen Pakete werden immer gegen die Registry aufgelöst.

---

## Version Control & Auto-Publish-Pipeline

Alle fünf Pakete verwenden das zentrale Workflow-Template `workflows/.github/workflows/package-template.yml` und laufen bei jedem Push auf `main` oder manuellem `workflow_dispatch` auf dem lokalen Runner `[self-hosted, backend]` (Node `24`).

### Pipeline-Ablauf

1. **Checkout:** `actions/checkout@v4` mit vollständiger Git-Historie (`fetch-depth: 0`).
2. **Automatisches Version-Bumping:** `phips28/gh-action-bump-version` erhöht die Patch-Version automatisch (`chore(release): update package version to {{version}}`) und pusht das Commit-Tag zurück auf `main`.
3. **Registry-Setup & Installation:** `actions/setup-node@v4` konfiguriert `https://npm.pkg.github.com` für `@kc-fallum`; anschließend läuft `npm ci`.
4. **Basis-Pakete aktualisieren:** Falls im Workflow `update_dependencies` gesetzt ist, installiert die Pipeline automatisch die neueste Version der vorgelagerten `@kc-fallum/*`-Pakete (`npm install <update_dependencies>`).
5. **Prüfung & Veröffentlichung:** `npm run lint` → `npm run test` → `npm run build` → `npm publish`.

### Publish-Reihenfolge & Abhängigkeits-Updates

| Stufe | Paket | Pfad | `update_dependencies` |
|---|---|---|---|
| **1** | `@kc-fallum/shared` | `lib/shared/shared-library` | *(keine)* |
| **1** | `@kc-fallum/minecraft` | `lib/shared/minecraft-library` | *(keine)* |
| **2a** | `@kc-fallum/backend-lib` | `lib/backend/backend-library` | `@kc-fallum/shared@latest` |
| **2b** | `@kc-fallum/frontend-lib` | `lib/frontend/frontend-library` | `@kc-fallum/shared@latest` |
| **3** | `@kc-fallum/components` | `lib/frontend/components` | `@kc-fallum/shared@latest @kc-fallum/frontend-lib@latest` |

> [!NOTE]
> Für `@kc-fallum/components` existiert zusätzlich `.github/workflows/pages.yml` auf `ubuntu-latest`. Dieser Workflow baut das Storybook (`npm run build-storybook`) und veröffentlicht es unter [https://kc-fallum.github.io/components/](https://kc-fallum.github.io/components/).

---

## Themen in diesem Bereich

- [Pakete & Ordneraufbau](./struktur.md) — Aufteilung, Ordnerstruktur und Querschnitts-Bausteine
- [Minecraft Library (`@kc-fallum/minecraft`)](./minecraft.md) — Single Source of Truth für Minecraft-Schemas, DTOs, Broker-Routen und Java-Codegen
- [Messages](./messages.md) — Status-/Fehlermeldungen und RabbitMQ-Messaging (`MessageBroker`)
- [Eingabevalidierung](./validierung.md) — Durchgängige Validierung über `VALIDATION_CONFIG`, Zod 4 und Form-Associated Inputs
- [Forms (`ModalForm` & `MessageForm`)](./forms.md) — Dialog-Lifecycle, Builder-API und Lösch-Workflow
- [Benachrichtigungen](./benachrichtigungen.md) — In-App-Toasts (`NotificationHandler`) und Browser-WebPush (`PushHandler`)
- [Permissions & Auth](./permissions.md) — Rollen-/Prädikatmodell, 3-Stufen-Auth im Backend und Frontend-Prüfung
- [Socket-Kommunikation](./sockets.md) — Typisiertes Socket.IO-Protokoll, Gateway-Routing und Frontend-Clients
- [API-Clients](./api-clients.md) — `HttpClient`, TanStack Query, 401-Offline-Queue und interne Backend-Clients
