---
title: Benachrichtigungen
description: In-App-Toasts über NotificationHandler und Browser-WebPush über PushHandler
sidebar_position: 6
---

# Benachrichtigungen

Im Frontend existieren zwei getrennte Benachrichtigungskanäle: flüchtige In-App-Toasts innerhalb der geöffneten Seite sowie persistente Browser-Push-Benachrichtigungen über WebPush.

---

## 1. In-App-Toasts (`NotificationHandler` & `<notification-widget>`)

`NotificationHandler` (`@kc-fallum/frontend-lib`) und `<notification-widget>` (`@kc-fallum/components`) sind über einen Event-Bus entkoppelt und haben keine direkte Code-Abhängigkeit aufeinander.

### Ablauf

1. Ein Service, Formular oder Page-Handler ruft eine statische Methode von `NotificationHandler` auf.
2. `NotificationHandler` sendet auf `window` ein `CustomEvent<NotificationDetail>` mit dem Event-Namen `"show-notification"` und `{ type, header, description, time }`.
3. Das zentral in der App-Shell platzierte `<notification-widget>` empfängt das Event, rendert den Toast in einer `aria-live="polite"`-Region (`role="alert"` bei Fehlern, sonst `role="status"`), stellt die Akzentfarbe über `--color-<type>` dar und blendet den Toast nach Ablauf von `time` (Standard: `3000 ms`) oder per Klick wieder aus.

### Verfügbare Methoden (`MessageType`)

| Methode | `MessageType` | Einsatz |
|---|---|---|
| `NotificationHandler.success(header, description, time?)` | `"success"` | Bestätigung gespeicherter oder gelöschter Vorgänge |
| `NotificationHandler.error(header, description, time?)` | `"error"` | API-, Validierungs- und Laufzeitfehler |
| `NotificationHandler.info(header, description, time?)` | `"info"` | Neutrale Statushinweise (z. B. erfolgreiche Offline-Synchronisation) |
| `NotificationHandler.warning(header, description, time?)` | `"warning"` | Nicht kritische Warnungen (z. B. zwischengespeicherte Offline-Anfrage) |
| `NotificationHandler.showNotification(type, header, description, time?)` | alle | Basis-Methode für dynamische Toast-Typen |

```ts
try {
  await strafeClient.createStrafe(payload);
  NotificationHandler.success("Gespeichert", "Die Strafe wurde eingetragen.");
} catch (err) {
  NotificationHandler.error("Fehler", (err as Error).message);
}
```

---

## 2. Browser-WebPush (`PushHandler`)

`PushHandler` (`@kc-fallum/frontend-lib`) steuert das Abonnement von Browser-Push-Benachrichtigungen über die Service-Worker-Push-API:

- **`PushHandler.isSupported()`:** Prüft, ob `serviceWorker`, `PushManager` und `Notification` im Browser verfügbar sind.
- **`PushHandler.isSubscribed()`:** Prüft über `navigator.serviceWorker.ready`, ob bereits eine aktive `PushSubscription` besteht.
- **`PushHandler.subscribe()`:**
  1. Fragt die Browser-Berechtigung über `Notification.requestPermission()` an.
  2. Lädt den VAPID Public Key über `appearanceClient.getVapidPublicKey()` vom `settings-service`.
  3. Registriert das Abo via `pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })`.
  4. Speichert `{ endpoint, keys: { p256dh, auth } }` über `appearanceClient.savePushSubscription(...)` im Backend, damit `backend-email` den Browser per `web-push` ansprechen kann.
- **`PushHandler.unsubscribe()`:** Beendet das lokale Browser-Abo und löscht den Eintrag über `appearanceClient.deletePushSubscription()` im Backend.
