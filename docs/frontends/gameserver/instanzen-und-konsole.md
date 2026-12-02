---
title: Server-Übersicht, Telemetrie & Live-Konsole
description: Server-Karten unter /, Verbindungsanleitung, Container-Steuerung, Beszel/Socket.IO-Statistiken und CodeMirror-Konsole
sidebar_position: 2
---

# Server-Übersicht, Telemetrie & Live-Konsole

## Server-Übersicht (`/`, `<overview-page>`)

- **Dateien:** `src/components/pages/overview/overview.page.ts`, `overview.page.css`
- **Berechtigungen:** Route frei für angemeldete Nutzer mit verknüpftem Minecraft-Profil; *Neuer Server* (`instance:create`), Start/Stopp (`instance:action`), Bearbeiten (`instance:update`) und Löschen (`instance:delete`) prüfen `gameserverPermissions`.
- **Funktionen:**
  - Lädt `serverClient.getServers()` via `@lit/task`. Existiert noch kein Server, leitet `/` direkt weiter nach `/new`.
  - Button **„play.kcfallum.de“** kopiert die Serveradresse in die Zwischenablage und öffnet ein `MessageForm` mit Verbindungsanleitung für **Bedrock** (Port `19132`) und **Java**.
  - Stellt jede Instanz als `<card-item>` mit Thumbnail, Edition/Version und Status-Badge (`SUCCESS`, `STOPPED`, `WARNING`, `ERROR`) dar. Klick öffnet `/instance/:id`; das `<context-menu-widget>` erlaubt Start/Stopp, Einstellungen oder Löschen (`InstanceService`).

---

## Instanz-Dashboard & Live-Konsole (`/instance/:id`, `<instance-page>`)

- **Dateien:** `src/components/pages/instance/instance.page.ts`, `instance.page.css`, `instance.service.ts`
- **Berechtigungen:** Route `instance:view`, Start/Stopp/Restart `instance:action`, Konsole anzeigen `console:view`, Befehle senden `console:execute`.

### Lifecycle-Steuerung (`InstanceService`)

Je nach aktuellem Serverstatus schaltet die Seite zwischen **Starten**, **Stoppen** + **Neu starten** sowie deaktivierten Ladebuttons (*Startet...* / *Stoppt...*) um, setzt den Status optimistisch im UI und löst über `InstanceService.executeAction` den zugehörigen Endpoint aus.

### Live-Metriken (`GAMESERVER_STATS`)

- Drei Karten für **CPU (%)**, **RAM (MB)** und **Speicher (GB)** mit jeweils einem `<line-chart>` (ohne Achsen/Legende, geglättete Fläche).
- Initial lädt die Seite die letzten 10 Historien-Punkte über `serverClient.getStatsHistory(id)` (linksseitig mit `0` aufgefüllt) und abonniert anschließend `serverClient.subscribeToStats(id)` auf dem gemeinsamen `socketService` (Raum `stats:<id>`, Event `SocketEvent.GAMESERVER_STATS`). Eingehende Werte aktualisieren das gleitende 10-Punkte-Fenster sowie den angezeigten Instanzstatus in Echtzeit.

### Live-Konsole (`GAMESERVER_CONSOLE`)

- **Socket.IO-Anbindung:** `consoleClient` nutzt eine eigene Socket.IO-Verbindung (Raum `console:<id>`, Event `SocketEvent.GAMESERVER_CONSOLE`) und lädt beim Einstieg historische Zeilen über `consoleClient.getInitialLogs(id)`. Beim Verlassen trennt `disconnectedCallback` den Stream (`consoleClient.disconnect`).
- **Darstellung & Batching:** Die Ausgabe läuft in `<file-editor readonly autoScroll>` auf CodeMirror-6-Basis (`@lit-labs/virtualizer` steht in `package.json`, wird im Quellcode aber nicht genutzt). Eingehende Zeilen werden über `50 ms` gepuffert und bei Überschreiten von `2.000` Zeilen auf die letzten `1.500` begrenzt.
- **Befehlsversand (`console:execute`):** `<text-input placeholder="Befehl eingeben (ohne /)">` sendet per HTTP `POST /:id/console` (`consoleClient.sendCommand`) und spiegelt die Eingabe als `> <befehl>` sowie eventuelle Antworten direkt in den Log-Stream.
