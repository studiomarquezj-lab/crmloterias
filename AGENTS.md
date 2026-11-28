# Guía Operativa para Múltiples Agentes (`AGENTS.md`)

Este documento define las reglas de coordinación, arquitectura de trabajo y estándares obligatorios para todos los agentes (IA o desarrolladores) que colaboren en el proyecto **CRM Loterías**.

---

## 1. Regla de Oro: Fuente Única de Verdad

- Antes de iniciar cualquier tarea, lee el `README.md` y el documento específico de tu dominio dentro de `docs/`.
- **Nunca asumas contratos** de Betf4 o Chatwoot sin revisar `docs/03-INTEGRACION-BETF4.md` y `docs/02-ARQUITECTURA-Y-STACK.md`.
- Si una decisión técnica cambia durante la implementación, crea o actualiza un **ADR (Architecture Decision Record)** en `docs/adr/` y actualiza el documento afectado.

---

## 2. División de Roles para Agentes en Paralelo

Para evitar colisiones de código y mantener alta velocidad, el trabajo se divide por **dominios delimitados (Bounded Contexts)**:

| Rol del Agente | Directorios / Responsabilidad | Documentos Clave |
| :--- | :--- | :--- |
| **Agente Arquitecto / Core** | Estructura del monorepo, `packages/shared`, contratos Zod/OpenAPI, esquema Prisma, Auth y RBAC. | `02`, `04`, `05` |
| **Agente Integración Chatwoot** | Servicio adaptador Chatwoot, ingestión de Webhooks, sincronización de contactos/mensajes y WebSockets hacia el frontend. | `02`, `05` |
| **Agente Integración Betf4** | Capa Anti-Corrupción (ACL) de Betf4, mocks de desarrollo, modo manual/híbrido y cliente API REST seguro. | `03`, `04` |
| **Agente CRM Core & Pipelines** | CRUD de Contactos (B2C/B2B), Agencias, Pipelines Kanban, Oportunidades, Notas, Etiquetas y Tareas. | `01`, `05` |
| **Agente Motor Workflows (GHL)** | Motor de eventos, colas BullMQ/Redis, triggers, condiciones, acciones automáticas y campañas/broadcasts. | `01`, `02`, `05` |
| **Agente Frontend UI/UX** | Aplicación Next.js, Bandeja Omnicanal, Kanban drag-and-drop, Sidebar de Betf4, constructor visual de workflows y panel admin. | `01`, `02`, `04` |
| **Agente Seguridad & QA** | Pruebas unitarias/integración/E2E, auditoría de permisos RBAC, pruebas de carga, validación de webhooks y secrets. | `04`, `06` |

---

## 3. Reglas de Coordinación y Contratos

1. **Contract-First Development:**
   - Todo endpoint nuevo o evento interno debe definirse primero en `packages/contracts` (esquemas Zod + tipos TypeScript) antes de implementar frontend o backend en paralelo.
2. **Aislamiento de Cambios en Base de Datos:**
   - Solo un agente a la vez modifica migraciones de Prisma/SQL en una misma rama, o se coordinan cambios mediante PRs pequeños y atómicos.
   - Toda tabla sensible debe incluir `tenant_id` (si aplica multi-operación), `created_at`, `updated_at` y `deleted_at` (soft delete).
3. **Bitácora de Decisiones y Estado:**
   - Cuando se inicie la fase de código, se mantendrá un archivo `docs/STATUS.md` con el estado actual de cada módulo (`Pendiente`, `En Progreso`, `En Revisión`, `Completado`) y bloqueos activos (por ejemplo, esperando API Keys de Betf4).

---

## 4. Estándares Obligatorios de Seguridad (Cero Excepciones)

- **Nunca commitear secretos:** Prohibido guardar API Keys de Betf4, tokens de Chatwoot, secretos JWT o credenciales de BD en el repositorio. Usar `.env.example` con placeholders.
- **Validación en cada frontera:** Todo input HTTP, parámetro de URL y payload de webhook debe validarse con **Zod** antes de tocar lógica de negocio.
- **Autorización por defecto (Deny-by-Default):** Todo endpoint del backend debe declarar explícitamente el permiso requerido (ej. `@RequirePermission('agencies:approve')`). Ningún endpoint queda abierto por omisión.
- **Verificación de Webhooks:** Todos los webhooks entrantes (Chatwoot, Betf4) deben verificar firma HMAC y ser **idempotentes** (manejar reintentos sin duplicar registros ni disparar automatizaciones dos veces).
- **Auditoría Inmutable:** Toda acción crítica (cambio de permisos, aprobación de agencia, consulta/acción sobre Betf4, exportación masiva de contactos, envío de campañas) debe registrar un evento en `audit_logs`.

---

## 5. Definición de "Terminado" (Definition of Done)

Una tarea ejecutada por cualquier agente se considera completada solo cuando:
1. Cumple los criterios de aceptación del módulo en `docs/01-VISION-Y-PRD.md` y `docs/06-ROADMAP-Y-FASES.md`.
2. Tiene tipado estricto (cero `any` injustificados) y pasa lint/typecheck.
3. Incluye validación de permisos (RBAC) y pruebas automatizadas de los casos principales y de error/acceso denegado.
4. No introduce fugas de datos sensibles en logs (`console.log` con tokens, contraseñas o PII prohibido).
5. La documentación en `docs/` refleja cualquier cambio de contrato o configuración.
