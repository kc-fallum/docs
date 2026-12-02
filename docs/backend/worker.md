---
title: Edge-Worker (PayPal & QuickMail)
description: Kurze Übersicht der beiden Cloudflare Workers backend-paypal und quickmail
sidebar_position: 12
---

# Edge-Worker (`backend-paypal` & `quickmail`)

Beide Edge-Worker laufen direkt auf Cloudflare Workers, um eingehende E-Mail-Webhooks und Webmail unabhängig vom Heimserver entgegenzunehmen. Details zu Wrangler-Deployment, Routen und Bindings stehen unter [Cloudflare Workers](/infrastruktur/extern/cloudflare/workers).

---

## `backend-paypal`

**Aufgabenbereich (`kcfallum-paypal`):** Automatische Zuordnung eingehender PayPal-Zahlungsbenachrichtigungen zu offenen Vereinsstrafen unter `kasse.kcfallum.de`.

- Nimmt signierte Resend-Inbound-Webhooks (`email.received`) entgegen, prüft Svix-Signatur, Absender-Domain sowie einen Schleifenschutz gegen eigene System-Mails und lädt anschließend den vollständigen E-Mail-Inhalt über die Resend-API nach.
- Extrahiert Zahlername und Betrag aus der PayPal-Mail, sucht den passenden Spieler über das API-Gateway (`x-api-key`) und lädt dessen offene Strafen.
- Deckt der Betrag alle offenen Strafen exakt ab, markiert der Worker diese als bezahlt und legt über den Transaction-Endpunkt einen `BELEG` auf `Konto.PAYPAL` an. Bei Abweichungen oder Fehlern verschickt er eine Fallback-E-Mail an den Kassenwart.

---

## `quickmail`

**Aufgabenbereich (`kcfallum-mail`):** Webmail-Oberfläche und Mail-Routing für `@kcfallum.de`-Postfächer unter `mail.kcfallum.de`.

- Basiert auf SvelteKit mit Cloudflare D1 (Postfächer, Threads, Adressen) und Cloudflare R2 (E-Mail-Anhänge) und nutzt Resend für Empfangs-Webhooks und Versand.
- Aktive Vereinsmitglieder (`Rang.MEMBER` nach verifizierter E-Mail) erhalten ihre Postfächer automatisch synchronisiert über `backend-auth` (`x-service-secret`).
- **Original-Dokumentation & Upstream-Repository:** `backend/quickmail` ist ein Fork von [DivinPrince/quickinbox](https://github.com/DivinPrince/quickinbox) (ursprünglich *QuickMail*, MIT-Lizenz). Einrichtung, Datenbank-Schema und Funktionsumfang sind dort direkt dokumentiert.
