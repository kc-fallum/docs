---
title: API-Clients
description: Isomorpher HttpClient, TanStack-Query-Integration, 401-Offline-Queue und interne Backend-Clients
sidebar_position: 9
---

# API-Clients

HTTP-Kommunikation läuft in Frontends, Backends und Workern einheitlich über typisierte Clients auf Basis von `HttpClient` (`@kc-fallum/shared`) – direkte `fetch()`-Aufrufe in Pages oder Widgets sind nicht vorgesehen.

---

## 1. Isomorphe Basis (`HttpClient` in `@kc-fallum/shared`)

`HttpClient` kapselt natives `fetch` (kompatibel mit Browser, Node.js und Cloudflare Workers) und übernimmt für alle 24 Domänen-Clients:

- **Credentials & Header:** Setzt standardmäßig `credentials: "include"` sowie `Content-Type: application/json` (bei `FormData` bleibt der Header frei, damit der Browser die Multipart-Boundary setzt).
- **URL & Query-Parameter:** Löst relative Pfade gegen `baseURL` auf und serialisiert Filter über `buildQueryParams()` (ignoriert `undefined`, `null` und leere Strings; wiederholt Keys für Arrays).
- **Response-Vertrag:** `parse()` / `parseApiResponse<T>()` entpackt `json.data`, liefert `{}` bei HTTP `204` und wirft bei `!res.ok` ein `Error` mit der `message` des Backends.

---

## 2. Frontend-Clients & TanStack Query (`@kc-fallum/frontend-lib`)

`@kc-fallum/frontend-lib` exportiert vorkonfigurierte Singletons für alle Domänen (`terminClient`, `strafeClient`, `authClient`, `appearanceClient`, …) sowie den globalen `queryClient`:

- **`queryClient`-Konfiguration:** `staleTime: 5 Min.`, `refetchOnWindowFocus: true`, `retry: 1`.
- **Query-Factories (`createQueryBuilder` & `*Queries`):** Objekte wie `terminQueries`, `strafeQueries` oder `appearanceQueries` erzeugen typisierte `queryOptions` mit hierarchischen Query-Keys (z. B. `["termin", "all", filters]`, `["termin", "detail", id]`).

```ts
// Daten über Query-Factory laden
const { data } = await queryClient.fetchQuery(terminQueries.all());

// Nach Mutation gezielt invalidieren
await terminClient.createTermin(payload);
await queryClient.invalidateQueries({ queryKey: ["termin"] });
```

---

## 3. Offline- & 401-Warteschlange (`offlineService`)

Für instabile Netzverbindungen oder abgelaufene Sessions beim Erfassen von Strafen im Vereinsheim registriert `initApp()` beim Start `offlineService.installFetchInterceptor()` auf `window.fetch`:

1. **Abfangen:** Schlägt ein schreibender Request (nicht `GET`, kein `/auth/{session,signin,signout,signup,refresh,validate}`) mit **HTTP `401`** fehl, speichert `offlineService` Methode, URL und Body in `localStorage` (`kc_queued_requests`) und zeigt einen `NotificationHandler.warning`-Toast.
2. **Replay (`offlineService.flush()`):** Nach erfolgreichem Login (`authHandler.signIn()`) oder beim App-Start spielt `flush()` die Warteschlange strikt in FIFO-Reihenfolge wieder ein.
3. **Fehlerverhalten:** Bei Netzwerkfehler (`0`), `401` oder `>= 500` stoppt der Replay verlustfrei; nach erfolgreichem Abbau invalidiert `offlineService` den gesamten `queryClient`-Cache und meldet dies per `NotificationHandler.success`.

---

## 4. Interne Backend-Clients (`@kc-fallum/backend-lib`)

In `backend-lib/src/config/client.config.ts` stehen 22 vorkonfigurierte Client-Singletons für Service-zu-Service-Aufrufe bereit. Sie wählen abhängig vom Environment interne Docker-URLs (z. B. `http://auth-service:3000`) oder öffentliche Base-URLs.

- **`BackendClientOptions`:** Ergänzt `serviceSecret`, das automatisch als `x-service-secret`-Header mitgesendet wird (`TerminClient`, `SettingsClient`).
- **Token-Weitergabe:** `AvatarClient` und `DocumentClient` erlauben zusätzlich das Durchreichen des aufrufenden Benutzer-Tokens (`Authorization: Bearer <userToken>`).
