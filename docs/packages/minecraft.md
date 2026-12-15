---
title: Minecraft Library (@kc-fallum/minecraft)
description: Single Source of Truth für Minecraft-JSON-Schemas, generierte TypeScript-Modelle, DTOs, Zod-Schemas und Java-POJOs
sidebar_position: 10
---

# Minecraft Library (`@kc-fallum/minecraft`)

`@kc-fallum/minecraft` (`lib/shared/minecraft-library`, Repository `kc-fallum/package-minecraft`) ersetzt das frühere `lib/shared/schema`-Submodule und dient als **Single Source of Truth** für alle Datenmodelle zwischen `backend-gameservice`, `minecraft-runtime`, `frontend-gameserver` sowie den Java-Plugins (`de.kcfallum:lib`).

---

## Exportierte Schnittstellen (`src/index.ts`)

| Export | Inhalt | Zweck |
|---|---|---|
| `.` (`generated/models.ts`) | TypeScript-Interfaces & Enums | Automatisch aus `schemas/*.schema.json` über `scripts/generate-ts.mjs` (`json-schema-to-typescript`) erzeugt |
| `.` (`dto/instance.dto.ts`, `dto/runtime.dto.ts`) | `InstanceDTO`, `RuntimeDTO` | Einheitliche Datenübertragung zwischen Gameservice-API, Runtime und Frontend |
| `.` (`schemas/zod.runtime.ts`) | Zod-4-Schemas | Laufzeitvalidierung der Runtime-Endpunkte und Broker-Nachrichten |
| `.` (`config/broker.routes.ts`) | `MESSAGE_BROKER_ROUTES` | RabbitMQ-Routing-Keys für Start/Stop/Create/Delete und Status-Events |
| `.` (`config/system.config.ts`) | `SYSTEM_CONTAINERS`, `isSystemContainer` | Erkennung fest verdrahteter System-Container (`velocity-proxy`, `waterdog-proxy`, `lobby-server`, `bedrock-broadcaster`) |
| `.` (`utils/minecraft.utils.ts`) | Hilfsfunktionen | Gemeinsame Minecraft-spezifische Helfer |
| `./schemas/*` | JSON-Schema-Dateien | Roh-Schemas für den Gradle-Build der Java-Plugins |

---

## Code-Generierung (TypeScript & Java)

1. **TypeScript (`@kc-fallum/minecraft`):**
   Vor jedem `lint`, `build` und `test` läuft automatisch `npm run generate` (`node scripts/generate-ts.mjs`) und erzeugt `src/generated/models.ts` direkt aus `schemas/*.schema.json` — ohne manuell gepflegte Typ-Duplikate.
2. **Java (`minecraft/java/plugins/lib` / `de.kcfallum:lib`):**
   Die CI-Pipeline (`workflows/.github/workflows/minecraft-template.yml`) lädt die JSON-Schemas aus `@kc-fallum/minecraft` und generiert beim Gradle-Build (`-PschemaDir=...` über `jsonschema2pojo`) automatisch die passenden Java-Klassen.
