# Roadmap de Implementación y Plan Multi-Agente

Este documento organiza la construcción del CRM en **fases incrementales** para entregar valor operativo rápido sin comprometer la arquitectura ni la seguridad, e indica cómo paralelizar el trabajo entre múltiples agentes.

---

## Fase 0: Fundación, Infraestructura y Seguridad Base
**Objetivo:** Tener el monorepo listo, base de datos, autenticación segura, RBAC y Chatwoot levantado en entorno local/staging.

- [ ] Inicializar monorepo (`pnpm` + `Turborepo`): `apps/web`, `apps/api`, `apps/worker`, `packages/contracts`, `packages/database`, `packages/security`.
- [ ] Configurar `docker-compose.yml` con PostgreSQL 16, Redis 7, MinIO (S3 local) y **Chatwoot** aislado en red interna.
- [ ] Implementar esquema Prisma base (`users`, `roles`, `permissions`, `teams`, `audit_logs`, `refresh_sessions`).
- [ ] Implementar Auth completo (Argon2id, JWT + Refresh Token rotation, MFA TOTP para admins, Rate Limiting).
- [ ] Implementar Guards RBAC/ABAC (`@RequirePermission`) e interceptor automático de `audit_logs`.
- [ ] Enviar checklist de `docs/03-INTEGRACION-BETF4.md` al equipo de Betf4 para gestionar API Keys y Sandbox.

**Criterio de salida:** Un Super Admin puede iniciar sesión con 2FA, crear equipos/usuarios/roles y todo evento queda auditado.

---

## Fase 1: MVP Operativo — 100% B2C (Consumidor Final / Jugadores)
**Objetivo:** Lanzar rápido la operación de venta y atención al consumidor final. Betf4 se encarga de la lotería y nuestro CRM se encarga 100% de los clientes: chats omnicanal, embudo de ventas B2C, seguimiento y contexto de Betf4.

- [ ] **Integración Chatwoot:**
  - Endpoint de webhooks de Chatwoot con verificación HMAC + idempotencia + cola BullMQ.
  - Sincronización de contactos, conversaciones y mensajes.
  - Envío de mensajes, adjuntos (comprobantes de Pago Móvil/transferencias), respuestas rápidas (snippets) y notas internas desde el CRM hacia Chatwoot.
  - Gateway WebSocket (`Socket.IO`) para actualización en tiempo real del Inbox.
- [ ] **CRM Core B2C & Pipelines:**
  - CRUD de Contactos/Jugadores B2C (`+58`, Cédula opcional, etiquetas, notas, campos personalizados, timeline unificado).
  - Pipeline Kanban B2C drag-and-drop: `Lead Nuevo → En Atención → Primera Jugada / Recarga → Jugador Recurrente → VIP / Inactivo`.
  - Pipeline de Soporte / Cobro de Premios B2C (tickets rápidos vinculados al chat).
- [ ] **Integración Betf4 B2C (Fase 1):**
  - Implementar `IBetf4Gateway` enfocado en jugadores (`MockAdapter` + `HybridManualAdapter` con sidebar en vivo en el Inbox: ID Betf4, enlace rápido y registro auditado de acciones/recargas en `VES`).
  - Si Betf4 ya entregó API Keys de lectura de jugadores, activar `RestApiAdapter`.

**Criterio de salida:** Equipo B2C atendiendo clientes en vivo por WhatsApp/redes, moviendo leads en Kanban y consultando/registrando su actividad vinculada a Betf4.

---

## Fase 2: Potencia GoHighLevel para B2C (Workflows + Betf4 API Full + Campañas)
**Objetivo:** Automatizar la captación, ventas recurrentes, reactivación de jugadores y campañas masivas seguras.

- [ ] **Motor de Automatizaciones (Workflows B2C):**
  - Editor visual de flujos en frontend (Trigger, Condición If/Else, Esperar, Enviar WhatsApp, Mover Etapa, Asignación Round-Robin, Webhook).
  - Flujos clave: bienvenida automática, seguimiento a leads que preguntaron y no jugaron, recordatorios de sorteos y reactivación de jugadores inactivos.
- [ ] **Integración Betf4 API Full (B2C):**
  - Activar `RestApiAdapter` completo para jugadores + recepción de webhooks de Betf4 (`player.registered`, `player.first_purchase`, `transaction.confirmed`).
- [ ] **Campañas, Broadcasts, IA y Analítica B2C:**
  - Listas inteligentes (Smart Lists) combinando etiquetas CRM + actividad en Betf4.
  - Envío seguro de campañas WhatsApp (plantillas HSM con throttling y respeto de Opt-Out).
  - Asistente IA en Inbox/Workflows (respuestas frecuentes, resumen de chats) y Dashboard de ventas/SLA B2C.

**Criterio de salida:** Operación B2C escalable con automatizaciones 24/7, métricas reales y campañas segmentadas.

---

## Fase 3: Expansión B2B (Agencias y Vendedores que Comercializan Nuestras Loterías)
**Objetivo:** Activar la segunda línea de negocio (B2B) sobre la misma plataforma ya madura, sin rehacer arquitectura.

- [ ] **Módulo de Agencias B2B y KYC por Niveles (Venezuela):**
  - Nivel 1 (Solo Cédula bajo nuestra licencia), Nivel 2 (Punto de Venta + RIF), Nivel 3 (Agencia Formal CONALOT/IOBPAS con control de vencimientos).
  - Subida segura de recaudos en S3/MinIO con URLs firmadas y flujo de aprobación por supervisores.
- [ ] **Pipelines y Roles B2B:**
  - Pipeline de `Captación y Onboarding de Vendedores/Agencias` y `Soporte Operativo de Agencias`.
  - Activación de roles `SUPERVISOR_B2B` y `ASESOR_B2B` con aislamiento total respecto a la base B2C.
- [ ] **Integración Betf4 B2B:**
  - Consulta de saldos/cupos/ventas por agencia, alta de agencias aprobadas y alertas automáticas de saldo bajo o inactividad.

---

## Matriz de Paralelización para Múltiples Agentes (Fase 1 — MVP B2C)

Una vez completada la **Fase 0** (que define contratos en `packages/contracts` y esquema en `packages/database`), hasta **5 agentes pueden trabajar en paralelo sin bloquearse**:

| Agente | Rama sugerida | Módulo que construye en paralelo (B2C) | Dependencia mínima |
| :--- | :--- | :--- | :--- |
| **Agente 1 (Chatwoot)** | `feat/chatwoot-adapter` | Webhooks, sync, envío de mensajes/adjuntos, WebSockets | Fase 0 (`contracts`, `database`) |
| **Agente 2 (Betf4 B2C)** | `feat/betf4-adapter` | `IBetf4Gateway` (jugadores), Mock, Modo Híbrido, RestApiAdapter | Fase 0 (`contracts`, `security`) |
| **Agente 3 (CRM B2C)** | `feat/crm-b2c-pipelines` | Contactos/Jugadores, Etiquetas, Notas, Pipelines Kanban B2C | Fase 0 (`database`, `rbac`) |
| **Agente 4 (Workflows)** | `feat/workflow-engine` | Motor BullMQ, triggers, acciones y logs de ejecución | Fase 0 (`redis`, `contracts`) |
| **Agente 5 (Frontend UI)** | `feat/web-ui` | Layout GHL, Inbox 3 columnas, Kanban B2C, Sidebar Betf4 | Contratos API de `packages/contracts` |

---

## Estado de Definiciones Iniciales (Aprobadas)

1. **Enfoque de Etapa 1 (MVP):** **100% B2C (Consumidor Final / Jugadores)**. Betf4 gestiona la lotería; el CRM gestiona a los clientes. El módulo B2B (agencias/vendedores) queda diseñado y diferido a la **Fase 3**.
2. **Integración Chatwoot:** Opción A (Chatwoot Headless vía API + Webhooks con UI propia estilo GHL).
3. **Stack Tecnológico:** Monorepo TypeScript (`Next.js` + `NestJS/Fastify` + `PostgreSQL 16` + `Redis 7` + `MinIO/S3`).
4. **Región y Moneda:** Venezuela, moneda principal **Bolívares (`VES`)** con referencia opcional `USD`.

> **Siguiente paso:** Ejecutar la **Fase 0** (estructura del monorepo, `docker-compose.yml` con las bases de datos y Chatwoot, esquema `schema.prisma` inicial, Auth + RBAC + Audit Log).
