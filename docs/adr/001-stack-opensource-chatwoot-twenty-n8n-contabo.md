# ADR-001: Arquitectura Definitiva — Chatwoot + n8n + CRM Propio de Loterías sobre VPS Contabo

- **Fecha:** 2026-11-27
- **Estado:** Aprobado (Versión Final)
- **Decisión:** Descartamos CRMs genéricos B2B (como Twenty CRM o EspoCRM) porque no se adaptan al ritmo B2C de loterías en Venezuela (`VES`, `+58`, recargas/premios, anti-fuga de cartera y vínculo directo con Betf4). Adoptamos la arquitectura **Best-of-Breed Híbrida**:

## Los 3 Pilares en el VPS Contabo (+ Neon PostgreSQL 16)

1. **Chatwoot (Self-Hosted):**
   - Motor y UI nativa de mensajería omnicanal (WhatsApp Business API, Instagram, Messenger, Telegram, notas internas y app móvil iOS/Android).
   - Embebe nuestro **Panel Betf4 (`/embed/betf4`)** como Dashboard App en la barra lateral derecha de cada conversación.
2. **n8n (Self-Hosted):**
   - Nuestro motor visual de automatizaciones y campañas (potencia tipo GoHighLevel sin pagar licencias).
   - Orquesta flujos entre Chatwoot, nuestro CRM API, Betf4, plantillas WhatsApp HSM y agentes IA.
3. **CRM Propio de Loterías (`apps/api` + `apps/web` + Neon `crm-loterias-ve`):**
   - Diseñado 100% a medida con **Tailwind CSS + Lucide Icons + Recharts** (calidad visual SaaS moderna).
   - Incluye: Dashboard Ejecutivo en `VES`, Directorio B2C `+58` con enmascaramiento anti-fuga de teléfonos, Pipelines Kanban B2C, Panel Betf4 embebible en Chatwoot, RBAC/ABAC estricto y `audit_logs` inmutable en Neon.
