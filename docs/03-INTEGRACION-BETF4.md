# Integración con Betf4 (Capa Anti-Corrupción y Especificación API)

## 1. Contexto y Estrategia de Transición

Actualmente la operación en **Betf4** se realiza de forma manual, pero el objetivo es conectarlo directamente mediante **API Keys** (con respeto estricto a los permisos ya definidos en Betf4).

Para que el desarrollo del CRM **no se bloquee** esperando la entrega o ajustes de la API de Betf4, implementaremos el patrón **Ports & Adapters (Capa Anti-Corrupción / ACL)** con **3 modos de operación intercambiables por configuración**:

```mermaid
flowchart LR
    CRM["CRM Core / Inbox / Workflows"] --> PORT["Interface: IBetf4Gateway"]
    PORT --> M1["Modo 1: MockAdapter\n(Desarrollo y pruebas QA)"]
    PORT --> M2["Modo 2: HybridManualAdapter\n(Operación asistida + registro manual\nmientras llegan API Keys)"]
    PORT --> M3["Modo 3: RestApiAdapter\n(Producción con API Key / Webhooks Betf4)"]
    M3 <-->|"HTTPS + API Key + HMAC"| BETF4["Sistema Externo Betf4"]
```

### ¿Cómo funciona el Modo Híbrido (puente temporal)?
Mientras Betf4 entrega las API Keys o habilita endpoints específicos:
- El agente ve en el sidebar del chat el **ID de Betf4** del jugador o agencia, un botón de **enlace directo (deep link)** al panel de Betf4 y un formulario rápido de **"Registrar acción realizada en Betf4"** (ej. recarga confirmada, alta de agencia, ajuste de cupo).
- Eso permite lanzar el CRM rápido, entrenar al equipo y generar métricas, y cuando lleguen las API Keys solo se cambia el adaptador a `RestApiAdapter` sin rehacer la interfaz ni los workflows.

---

## 2. Principios de Integración Segura con Betf4

1. **Fuente de Verdad Financiera = Betf4:** El CRM **nunca** calcula ni modifica saldos reales localmente. Todo saldo, venta o comisión mostrado en el CRM es una **proyección/caché de lectura** obtenida de Betf4 con marca de tiempo (`synced_at`).
2. **Doble Validación de Permisos:** Antes de ejecutar cualquier acción sensible hacia Betf4 (ej. crear agencia, suspender punto de venta, consultar reportes globales), el CRM verifica:
   - Que el usuario tenga el permiso en el CRM (`RBAC`), **y**
   - Que el token/scope de Betf4 asociado autorice dicha operación.
3. **Resiliencia y Circuit Breaker:** Si Betf4 está lento o en mantenimiento, el CRM **no se cae**; el inbox de Chatwoot y los pipelines siguen operando normalmente mostrando el último dato cacheado con un aviso visual *"Betf4 temporalmente no disponible"*.
4. **Idempotencia:** Toda escritura hacia Betf4 (creación de agencia, solicitud de recarga, etc.) envía un `Idempotency-Key` (UUID) para evitar duplicaciones ante reintentos de red.
5. **Bóveda de Credenciales:** Las API Keys de Betf4 se almacenan cifradas con **AES-256-GCM** (o en un Secret Manager como AWS Secrets Manager / Vault), nunca en texto plano en BD ni en el frontend.

---

## 3. Checklist de Requerimientos para Solicitar al Equipo de Betf4

Este listado sirve como documento formal de solicitud técnica al equipo de **Betf4**:

### A. Autenticación y Permisos
- [ ] **Entornos:** URL base de `Sandbox / Staging` y URL base de `Producción`.
- [ ] **Credenciales:** API Key de servicio (server-to-server) y/o mecanismo de tokens delegados por usuario/rol para respetar los permisos ya configurados en Betf4.
- [ ] **Scopes/Permisos por API Key:** Capacidad de emitir llaves de solo lectura (`read-only`) separadas de llaves con permisos de escritura (`write`).
- [ ] **Restricción por IP (IP Allowlist):** Confirmar si Betf4 permite restringir las API Keys únicamente a la IP fija de nuestro servidor backend del CRM.

### B. Endpoints de Lectura — Etapa 1 (Prioridad Alta · B2C Jugadores)
- [ ] `GET /players/search?phone=...&document=...&id=...` — Buscar jugador por teléfono (`+58`), cédula o ID.
- [ ] `GET /players/{betf4_id}/summary` — Estado de cuenta, saldo disponible (`VES`), última jugada, fecha de registro, total jugado (últimos 30 días), loterías favoritas.
- [ ] `GET /players/{betf4_id}/transactions?from=...&to=...` — Historial reciente de recargas, jugadas o pagos de premios (solo lectura para soporte al cliente).
- [ ] `GET /roles` o `GET /users/{id}/permissions` — Consultar roles/permisos existentes en Betf4 para mapeo/sincronización con el CRM.

### C. Endpoints de Agencias B2B — Etapa Futura (Fase 3 · No bloquean el MVP)
- [ ] `GET /agencies/search?code=...&phone=...&document=...` — Buscar agencia/vendedor.
- [ ] `GET /agencies/{betf4_id}/summary` — Estado, cupo/saldo disponible, ventas, comisión configurada.
- [ ] `GET /agencies/{betf4_id}/transactions?from=...&to=...` — Historial de recargas y liquidaciones de agencia.
- [ ] `POST /agencies` / `PATCH /agencies/{betf4_id}/status` — Alta y gestión de estado de agencias aprobadas.

### D. Webhooks Salientes desde Betf4 hacia el CRM (Ideal para Automatizaciones GHL)
Solicitar que Betf4 notifique por HTTP POST (firmado con `X-Betf4-Signature` HMAC-SHA256) los siguientes eventos:
- [ ] `player.registered` — Nuevo jugador registrado → crear contacto y disparar secuencia de bienvenida.
- [ ] `player.first_purchase` — Primera compra/jugada → mover tarjeta en Kanban B2C a "Jugador Activo".
- [ ] `agency.created` / `agency.status_changed` — Actualizar estado en CRM y notificar por WhatsApp.
- [ ] `agency.low_balance` — Saldo/cupo de agencia por debajo del umbral → alerta automática al vendedor y al asesor B2B.
- [ ] `agency.inactive_alert` — Agencia sin ventas por X días → disparar workflow de reactivación.
- [ ] `transaction.confirmed` — Confirmación de recarga/pago → notificar al cliente en el chat activo.

---

## 4. Contrato Interno del Adaptador (`IBetf4Gateway`)

Todos los módulos del CRM consumen únicamente esta interfaz interna (que vivirá en `packages/contracts/src/betf4.ts`):

```typescript
export interface Betf4AgencySummary {
  externalId: string;
  code: string;
  name: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'PENDING' | 'UNKNOWN';
  availableBalance?: number;
  currency: string;
  salesToday?: number;
  salesLast30Days?: number;
  lastSaleAt?: string | null;
  syncedAt: string;
  source: 'API' | 'MANUAL' | 'MOCK';
}

export interface Betf4PlayerSummary {
  externalId: string;
  fullName: string;
  status: 'ACTIVE' | 'BLOCKED' | 'INACTIVE';
  lastActivityAt?: string | null;
  totalVolume30d?: number;
  currency: string;
  syncedAt: string;
  source: 'API' | 'MANUAL' | 'MOCK';
}

export interface IBetf4Gateway {
  findPlayerByPhoneOrDoc(query: { phone?: string; documentId?: string }): Promise<Betf4PlayerSummary | null>;
  getPlayerSummary(externalId: string): Promise<Betf4PlayerSummary | null>;
  findAgencyByCodeOrPhone(query: { code?: string; phone?: string }): Promise<Betf4AgencySummary | null>;
  getAgencySummary(externalId: string): Promise<Betf4AgencySummary | null>;
  createAgencyOnboarding(payload: unknown, idempotencyKey: string): Promise<{ externalId: string }>;
}
```
