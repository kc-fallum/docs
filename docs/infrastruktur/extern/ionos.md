---
title: IONOS
description: Domain-Registrierung, Nameserver-Delegation an Cloudflare und SMTP-Postfach no-reply@kcfallum.de
sidebar_position: 4
---

# IONOS

Dashboards: [IONOS Domain-Details (`kcfallum.de`)](https://mein.ionos.de/domain/details/kcfallum.de) · [IONOS E-Mail-Übersicht](https://mein.ionos.de/email/104420544/email-overview)

IONOS ist der Registrar für die Domain `kcfallum.de` (Vertrag `104420544`) und stellt das SMTP-Postfach `no-reply@kcfallum.de` bereit.

## Domain & Nameserver

- **Registrierte Domain:** `kcfallum.de`.
- **Nameserver-Konfiguration:** Eingestellt auf **Eigene Nameserver** (`paris.ns.cloudflare.com`, `yoxall.ns.cloudflare.com`).
- **DNS-Verwaltung:** Durch die eigenen Nameserver sind die **IONOS-DNS-Einstellungen inaktiv** – alle DNS-Records liegen vollständig in [Cloudflare: DNS](./cloudflare/dns.md).
- **SSL & Domain Guard:** Bei IONOS nicht aktiviert; Zertifikate und TLS-Terminierung übernimmt Cloudflare.

## E-Mail (`Mail Basic`)

- **Aktives Postfach:** `no-reply@kcfallum.de` (`1 / 1` Postfach belegt).
- **Weiterleitungen & Mailinglisten:** Keine bei IONOS konfiguriert.
- **Nutzung im System:** Dient als SMTP-Absender für ausgehende System-Mails (z. B. über `backend-email` und Fallback-Benachrichtigungen von `kcfallum-paypal`). Der zugehörige SPF-Eintrag (`v=spf1 include:_spf-eu.ionos.com ~all`) ist in Cloudflare DNS hinterlegt.
