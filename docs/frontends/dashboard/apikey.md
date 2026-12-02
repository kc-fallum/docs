---
title: API-Keys
description: Verwaltung technischer API-Schlüssel mit interaktiver Bereichs-/Ressourcen-Rechtematrix und Schlüsselrotation im Dashboard
sidebar_position: 10
---

# API-Keys (`/apikey`, `<keys-page>`)

- **Datei:** `src/components/pages/keys/key.page.ts`
- **Berechtigungen:** Route `authPermissions("apikey", "view")`; Erstellen über `apikey:create`; Bearbeiten & Rotieren über `apikey:update`; Löschen über `apikey:delete`.

---

## Funktionsweise

- **Datenabruf (`@lit/task`):** Lädt `authClient.admin.getApiKeys()` sowie `authClient.admin.getUsers()` (ohne Socket.IO-Subscription) und listet alle Schlüssel als `<list-item>` mit Namen, zugeordnetem Benutzer, Bereichs-Tags und Ablaufdatum.
- **Berechtigungsmatrix (`createPermissionMatrixSlot`):** Sowohl beim Erstellen als auch beim Bearbeiten enthält das `ModalForm` eine Matrix mit `<tabs-switch variant="container">` pro Bereich (`areas` aus `@kc-fallum/shared`, samt Zähler ausgewählter Rechte) und darin eine `<table-widget variant="lines">` über alle Ressourcen (`apiKeyPermissionActions`) und 5 Aktionen (`view` / `create` / `action` / `update` / `delete`). Mindestens eine gesetzte Berechtigung ist erforderlich.
- **Erstellen:** Im Auswahlfeld erscheinen ausschließlich Benutzer mit bestätigter E-Mail-Adresse (`emailVerified === true`); das Standard-Ablaufdatum liegt auf `+1 Jahr`. Der erzeugte Klartext-Key wird nie im UI angezeigt, sondern durch `backend-auth` per E-Mail an den Zielbenutzer versendet.
- **Rotieren & Löschen:** *Rotieren* (`authClient.admin.rotateApiKey`) macht nach Bestätigung (`MessageForm`) den bisherigen Schlüssel sofort ungültig und versendet einen neuen per E-Mail; *Löschen* (`deleteApiKey`) entfernt den Schlüssel dauerhaft.
