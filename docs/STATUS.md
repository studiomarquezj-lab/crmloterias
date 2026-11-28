# Estado del Proyecto (`docs/STATUS.md`)

> Bitácora central de avance para coordinación multi-agente (según `AGENTS.md`).
> **Alcance Etapa 1:** 100% B2C (Clientes que compran loterías en `VES` · Betf4 vende la lotería, CRM controla clientes).
> **Arquitectura Activa (ADR-001 + ADR-002):** **Stack Definitivo sobre VPS Contabo** — 3 Canales Unificados (**WhatsApp Urgente** vía Chatwoot + **Telegram Ventas** vía Chatwoot + **Chat Web Oficial Móvil PWA** con texto, notas de voz, imágenes y panel de tickets) + **n8n** + **CRM Propio en Modo Claro** (`apps/api` + `apps/web` + Neon `crm-loterias-ve`).

| Fase / Módulo | Responsable | Estado | Notas / Bloqueos |
| :--- | :--- | :--- | :--- |
| Documentación y Arquitectura (`docs/01..06`) | Arquitecto | ✅ Completado | Aprobado alcance B2C Etapa 1, Chatwoot Headless y Venezuela `VES`. |
| **Fase 0:** Monorepo + Infra Docker (`postgres`, `redis`, `minio`, `chatwoot`) | Arquitecto / Core | ✅ Completado | `docker-compose.yml` + `infra/README.md` listos (requiere Docker Desktop o VPS para levantar). |
| **Fase 0:** `packages/contracts` (Zod) y `packages/security` (AES-256-GCM + RBAC) | Arquitecto / Core | ✅ Completado | Build, typecheck y 4/4 tests unitarios de seguridad en verde. |
| **Fase 0:** `packages/database` (`schema.prisma` + `seed.ts`) | Arquitecto / Core | ✅ Completado | BD viva en Neon (`crm-loterias-ve`, PG16 `aws-us-east-1`); migración `init_crm_loterias_b2c` y seed B2C (`VES`) aplicados. |
| **Fase 0:** `apps/api` (Auth Argon2id, JWT/Refresh, MFA, RBAC Guards, AuditLog) | Arquitecto / Core | ✅ Completado | NestJS + Fastify + Helmet + Throttler + Deny-by-Default RBAC compilado y verificado. |
| **Fase 0:** `apps/worker` (BullMQ base) y `apps/web` (Next.js base) | Arquitecto / Core | ✅ Completado | Colas base y app Next.js 15 compiladas en verde (`turbo build`). |
| **Fase 1:** Adaptador Chatwoot (Webhooks HMAC + Sync + SSE en vivo) | Agente Chatwoot | ✅ Completado | `apps/api/src/chatwoot/` — Webhook HMAC + idempotencia + envío + SSE. |
| **Fase 1:** Adaptador Betf4 B2C (`Mock` / `Hybrid` / `RestApi`) | Agente Betf4 | ✅ Completado | `apps/api/src/betf4/` — Modo Híbrido activo en `VES`; listo para cambiar a `API` al recibir keys. |
| **Fase 1:** CRM Core B2C & Pipelines Kanban | Agente CRM Core | ✅ Completado | `apps/api/src/contacts/` y `apps/api/src/pipelines/` con RBAC, cifrado cédula y enmascaramiento. |
| **Fase 1:** Frontend Inbox 3 columnas + Kanban B2C + Sidebar Betf4 | Agente Frontend | ✅ Completado | `apps/web/src/app/` (`/login`, `/inbox`, `/pipelines`, `/contacts`) compilado en verde. |
| **Fase 2:** Motor de Workflows GHL + Campañas WhatsApp + IA | Agente Workflows | ⚪ Pendiente | — |
| **Fase 3:** Expansión B2B (Agencias, Vendedores, KYC CONALOT/Cédula) | Por asignar | ⚪ Diferido (Fase 3) | Tablas preparadas en BD; UI/flujos se activan tras MVP B2C. |
