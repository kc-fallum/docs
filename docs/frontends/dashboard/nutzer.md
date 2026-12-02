---
title: Nutzer
description: Benutzerkontenverwaltung, Avatar-Upload durch Admins, Rollenänderung und 24-Stunden-Passwort-Reset-QR im Dashboard
sidebar_position: 9
---

# Nutzer (`/user`, `<nutzer-page>`)

- **Dateien:** `src/components/pages/nutzer/nutzer.page.ts`, `nutzer.form.ts`, `src/components/widgets/profile-card/profile-card.widget.ts`, `src/components/pages/user/user.page.ts`
- **Einbindung & Rechte:** Zweiter Tab im Wrapper `<user-page>` unter `/user` (`authPermissions("nutzer", "view")`; Bearbeiten und Passwort-Reset über `nutzer:update`, Kontolöschung über `nutzer:delete`).

---

## Funktionsweise

- **Datenabruf & Ansichten:** Lädt `authClient.admin.getUsers()` über `@lit/task` (ohne Socket.IO-Subscription) und filtert clientseitig nach `username`, `email`, `role` und `spieler.name`.
  - *Desktop:* `<table-widget variant="card">` mit Avatar, Benutzername, E-Mail samt Verifizierungs-Badge, `Role`, verknüpftem Spieler und `<context-menu-widget>`.
  - *Mobil:* `<profile-card-widget>`-Kartenliste.
- **Bearbeiten (`NutzerFormService.openEditModal`):**
  - Erlaubt das Hochladen (`.png`, `.jpg`, `.jpeg`, `.webp` bis `5 MB` → `avatarClient.upload(file, { userId })`) oder Entfernen (`avatarClient.deleteById`) des Avatars mit Cache-Invalidierung (`["media", "avatar"]` / `["media", "avatars"]`).
  - Ändert Benutzername, optionale E-Mail-Adresse und globale Rolle (`authClient.admin.updateUser`, überträgt nur geänderte Felder).
- **Passwort-Reset (`openPasswordResetModal`):** Fordert über `authClient.admin.generateResetLink(userId)` einen einmaligen `24-Stunden`-Reset-Link (`${SSO_BASE_URL}/users/reset?token=...`) an, kopiert ihn automatisch in die Zwischenablage und stellt ihn zusätzlich als QR-Code (`QRCode.toDataURL`) dar.
- **Löschen:** Nach Bestätigung (`MessageForm.delete`) über `authClient.account.deleteAccount(id)`.
