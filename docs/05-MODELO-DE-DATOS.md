# Arquitectura de Bases de Datos y Modelo de Datos (Venezuela — `VES`)

Este documento explica **cómo se arma toda la capa de bases de datos** del CRM (qué motores se usan, por qué se separan, cómo se despliegan, cómo se respaldan y cuál es el esquema técnico exacto de tablas, columnas e índices en PostgreSQL).

---

## 1. Topología de Bases de Datos (Cómo se arma el ecosistema)

El sistema **no mete todo en una sola base de datos**. Para garantizar **velocidad, máxima seguridad y mantenimiento sin riesgos**, se arma con 4 piezas de almacenamiento bien separadas dentro de una red privada (sin exposición a internet):

```mermaid
flowchart TB
    subgraph RedPrivada["Red Privada (Docker / VPC — Sin acceso público)"]
        PG_CRM[("1. PostgreSQL 16 — crm_db\n(Base de Datos Principal del CRM)")]
        PG_CW[("2. PostgreSQL 16 — chatwoot_db\n(Exclusiva de Chatwoot — Aislada)")]
        REDIS[("3. Redis 7\n(Colas BullMQ, Caché Betf4,\nRate Limit, Socket.IO)")]
        S3[("4. MinIO / S3 / R2\n(Documentos KYC: Cédula, RIF,\nActas, Comprobantes)")]
    end

    API["Backend CRM (NestJS + Prisma)"] --> PG_CRM
    API --> REDIS
    API --> S3
    CW["Chatwoot Self-Hosted"] --> PG_CW
    CW --> REDIS
    API <-->|"API REST + Webhooks HMAC\n(NUNCA SQL directo)"| CW
    API <-->|"API REST + API Key\n(NUNCA SQL directo)"| B4["Betf4 (Sistema Externo)"]
```

### ¿Por qué esta separación es obligatoria?
1. **`crm_db` (PostgreSQL 16):** Es el corazón de nuestro CRM. Aquí viven usuarios, roles, contactos B2C/B2B, agencias, KYC, pipelines Kanban, espejo indexado de chats, workflows, campañas, snapshots de Betf4 y `audit_logs`.
2. **`chatwoot_db` (PostgreSQL 16 separada):** Chatwoot maneja sus propias migraciones de Ruby on Rails. Mantenerla aislada garantiza que podamos actualizar Chatwoot sin romper jamás nuestro CRM. Nuestro backend **nunca** hace `SELECT/INSERT` directo en `chatwoot_db`; todo fluye por API + Webhooks.
3. **Redis 7:** Mantiene la velocidad del sistema. Procesa las colas de automatizaciones (BullMQ), cachea respuestas de Betf4 por 30–60s, controla límites de intentos de login (anti-fuerza bruta) y sincroniza WebSockets en tiempo real.
4. **Object Storage (MinIO en local / S3 o Cloudflare R2 en producción):** Las fotos de Cédulas, RIF, actas constitutivas y comprobantes de Pago Móvil **nunca se guardan como binarios en PostgreSQL** (lo volverían lento y pesado). Se guardan cifrados en S3 y PostgreSQL solo guarda la ruta (`s3_key`) y su estado de verificación.

---

## 2. Reglas Regionales (Venezuela) en la Base de Datos

- **Moneda principal:** Bolívares Venezolanos (`VES`) usando tipo exacto `NUMERIC(18, 2)` (jamás `FLOAT` o `DOUBLE` para evitar errores de redondeo).
- **Soporte multimoneda referencial:** Todas las tablas con montos incluyen `currency CHAR(3) DEFAULT 'VES'` y opcionalmente `reference_usd NUMERIC(18, 2)` + `exchange_rate_bcv NUMERIC(12, 4)` para estadísticas estables frente a la variación cambiaria.
- **Identificación Venezolana:**
  - Cédula de Identidad: `V-12345678` o `E-12345678`
  - RIF: `V-`, `E-`, `J-`, `G-` (ej. `J-12345678-9`)
  - Teléfonos: formato internacional E.164 normalizado (`+584121234567`, `+58414...`, `+58424...`, `+58416...`, `+58426...`).
- **KYC Flexible por Niveles (Realidad Operativa + CONALOT):**
  Como la licencia/permiso principal pertenece a nuestra operadora, el sistema **no bloquea** a un vendedor independiente pidiéndole requisitos de gran agencia, pero sí permite escalar a agencias formales ante CONALOT/IOBPAS:
  - **`LEVEL_1_INDEPENDENT` (Vendedor bajo nuestra licencia):** Solo requiere **Cédula de Identidad** (obligatoria) + datos de contacto/pago.
  - **`LEVEL_2_POINT_OF_SALE` (Punto de venta / Firma personal):** Cédula + **RIF personal** + foto/ubicación del punto.
  - **`LEVEL_3_FORMAL_AGENCY` (Agencia / Centro de Apuestas CONALOT):** Cédula del representante legal + **RIF jurídico** + **Acta Constitutiva / Estatutos** + **Carta de Afiliación / Licencia IOBPAS-CONALOT** + **Georreferenciación del local** + control de **fecha de vencimiento (`expires_at`)** para disparar alertas automáticas de renovación.

---

## 3. Diagrama Entidad-Relación (ERD)

```mermaid
erDiagram
    USERS ||--o{ USER_ROLES : has
    ROLES ||--o{ USER_ROLES : assigned
    ROLES ||--o{ ROLE_PERMISSIONS : grants
    TEAMS ||--o{ TEAM_MEMBERS : includes
    USERS ||--o{ TEAM_MEMBERS : joins

    CONTACTS ||--o| AGENCIES : "extension_b2b"
    CONTACTS ||--o{ CONVERSATIONS : participates
    CONTACTS ||--o{ OPPORTUNITIES : has
    CONTACTS ||--o{ CONTACT_TAGS : tagged
    CONTACTS ||--o{ CUSTOM_FIELD_VALUES : stores
    CONTACTS ||--o{ ACTIVITIES : timeline

    AGENCIES ||--o{ AGENCY_DOCUMENTS : uploads
    AGENCIES ||--o{ BETF4_SYNC_SNAPSHOTS : caches

    PIPELINES ||--o{ PIPELINE_STAGES : contains
    PIPELINE_STAGES ||--o{ OPPORTUNITIES : holds
    USERS ||--o{ OPPORTUNITIES : owns

    CONVERSATIONS ||--o{ MESSAGES : contains
    USERS ||--o{ CONVERSATIONS : assigned_to

    WORKFLOWS ||--o{ WORKFLOW_STEPS : defines
    WORKFLOWS ||--o{ WORKFLOW_RUNS : executes

    CAMPAIGNS ||--o{ CAMPAIGN_RECIPIENTS : targets

    USERS ||--o{ AUDIT_LOGS : generates
```

---

## 4. Esquema Técnico Detallado (`crm_db` — PostgreSQL 16)

Todas las tablas usan `UUIDv7` como PK, `TIMESTAMPTZ` (UTC) en fechas y `deleted_at TIMESTAMPTZ` (soft delete) en entidades de negocio.

### Grupo A: Identidad, Roles, Equipos y Auditoría

| Tabla | Columnas Clave | Índices / Reglas |
| :--- | :--- | :--- |
| **`users`** | `id (UUID PK)`, `email (UNIQUE)`, `password_hash (Argon2id)`, `full_name`, `is_active`, `mfa_enabled`, `mfa_secret_enc`, `betf4_user_id`, `chatwoot_agent_id`, `last_login_at`, `created_at`, `updated_at` | `UNIQUE(email)`, `INDEX(betf4_user_id)` |
| **`roles`** | `id (UUID PK)`, `code (UNIQUE)` *(ej. `SUPERVISOR_B2B`)*, `name`, `default_scope` (`OWN`\|`TEAM`\|`ALL`), `is_system` | `UNIQUE(code)` |
| **`permissions`** | `id (UUID PK)`, `code (UNIQUE)` *(ej. `agencies:approve_kyc`)*, `module`, `description` | `UNIQUE(code)` |
| **`role_permissions`** | `role_id (FK)`, `permission_id (FK)`, `scope_override` (`OWN`\|`TEAM`\|`ALL`\|`NULL`) | `PK(role_id, permission_id)` |
| **`user_roles`** | `user_id (FK)`, `role_id (FK)` | `PK(user_id, role_id)` |
| **`teams`** | `id (UUID PK)`, `name`, `channel_type` (`B2C`\|`B2B`\|`FINANCE`\|`MIXED`), `zone` *(ej. Zulia, Caracas, Táchira)* | `UNIQUE(name)` |
| **`team_members`** | `team_id (FK)`, `user_id (FK)`, `is_leader (BOOL)` | `PK(team_id, user_id)` |
| **`refresh_sessions`** | `id (UUID PK)`, `user_id (FK)`, `token_family_id`, `token_hash`, `ip_address`, `user_agent`, `expires_at`, `revoked_at` | `INDEX(user_id, revoked_at)` |
| **`audit_logs`** | `id (BIGSERIAL PK)`, `actor_user_id`, `actor_role`, `action`, `resource_type`, `resource_id`, `ip_address`, `before_json (JSONB)`, `after_json (JSONB)`, `betf4_request_id`, `created_at` | **Append-only** (sin `UPDATE`/`DELETE`). `INDEX(created_at DESC)`, `INDEX(actor_user_id)` |

### Grupo B: Contactos (B2C) y Agencias / Vendedores (B2B Venezuela)

| Tabla | Columnas Clave | Índices / Reglas |
| :--- | :--- | :--- |
| **`contacts`** | `id (UUID PK)`, `contact_type` (`PLAYER_B2C`\|`AGENCY_LEAD_B2B`\|`AGENCY_ACTIVE_B2B`\|`BOTH`), `full_name`, `phone_e164 (UNIQUE)`, `email`, `id_doc_type` (`V`\|`E`\|`P`), `id_doc_number_enc` *(cifrado)*, `id_doc_hash` *(HMAC para búsqueda exacta sin exponer texto plano)*, `chatwoot_contact_id`, `betf4_player_id`, `owner_user_id (FK)`, `team_id (FK)`, `source_channel`, `opt_in_whatsapp (BOOL)`, `do_not_contact (BOOL)`, `deleted_at` | `UNIQUE(phone_e164)`, `INDEX(id_doc_hash)`, `INDEX(chatwoot_contact_id)`, `INDEX(betf4_player_id)` |
| **`agencies`** | `id (UUID PK)`, `primary_contact_id (FK)`, `kyc_level` (`LEVEL_1_INDEPENDENT`\|`LEVEL_2_POINT_OF_SALE`\|`LEVEL_3_FORMAL_AGENCY`), `business_name`, `rif_number` *(ej. `J-12345678-9` o `V-...`)*, `agency_code`, `betf4_agency_id`, `onboarding_status` (`LEAD`\|`DOCS_PENDING`\|`IN_REVIEW`\|`APPROVED`\|`ACTIVE`\|`SUSPENDED`\|`REJECTED`), `state_ve` *(Estado de Venezuela)*, `city`, `address`, `geo_lat`, `geo_lng`, `commission_tier`, `assigned_supervisor_id (FK)`, `deleted_at` | `UNIQUE(betf4_agency_id)`, `INDEX(rif_number)`, `INDEX(onboarding_status, state_ve)` |
| **`agency_documents`** | `id (UUID PK)`, `agency_id (FK)`, `doc_type` (`CEDULA`\|`RIF_PERSONAL`\|`RIF_JURIDICO`\|`ACTA_CONSTITUTIVA`\|`FIRMA_PERSONAL`\|`LICENCIA_IOBPAS_CONALOT`\|`CARTA_AFILIACION`\|`FOTO_LOCAL`\|`GEORREFERENCIACION`\|`OTRO`), `s3_key`, `mime_type`, `file_size_bytes`, `is_required (BOOL)`, `status` (`PENDING`\|`APPROVED`\|`REJECTED`\|`EXPIRED`), `expires_at (DATE NULL)`, `reviewed_by (FK)`, `reviewed_at`, `rejection_reason` | `INDEX(agency_id, status)`, `INDEX(expires_at)` *(para alertas de renovación)* |
| **`tags`** & **`contact_tags`** | `tags(id, name UNIQUE, color, category)` / `contact_tags(contact_id, tag_id, created_at)` | `PK(contact_id, tag_id)` |
| **`custom_field_definitions`** & **`custom_field_values`** | Definición de campos dinámicos estilo GHL (`entity_type`, `key`, `label`, `field_type`, `options_json`) y valores (`contact_id`, `field_id`, `value_json JSONB`) | Índice `GIN` sobre `value_json` para filtros rápidos |

### Grupo C: Pipelines Kanban, Oportunidades y Timeline

| Tabla | Columnas Clave | Índices / Reglas |
| :--- | :--- | :--- |
| **`pipelines`** | `id (UUID PK)`, `name`, `category` (`B2C_SALES`\|`B2B_ONBOARDING`\|`B2B_SUPPORT`\|`CUSTOM`), `is_active` | — |
| **`pipeline_stages`** | `id (UUID PK)`, `pipeline_id (FK)`, `name`, `position (INT)`, `color`, `sla_hours (INT)`, `is_won (BOOL)`, `is_lost (BOOL)` | `INDEX(pipeline_id, position)` |
| **`opportunities`** | `id (UUID PK)`, `pipeline_id (FK)`, `stage_id (FK)`, `contact_id (FK)`, `agency_id (FK NULL)`, `title`, `estimated_value NUMERIC(18,2)`, `currency CHAR(3) DEFAULT 'VES'`, `reference_usd NUMERIC(18,2)`, `status` (`OPEN`\|`WON`\|`LOST`), `owner_user_id (FK)`, `stage_entered_at`, `closed_at`, `lost_reason`, `deleted_at` | `INDEX(pipeline_id, stage_id, status)` *(clave para Kanban rápido)* |
| **`activities`** | `id (UUID PK)`, `contact_id (FK)`, `agency_id (FK NULL)`, `opportunity_id (FK NULL)`, `type` (`NOTE`\|`CALL`\|`STAGE_CHANGE`\|`TASK`\|`BETF4_EVENT`\|`WORKFLOW`), `body`, `metadata_json (JSONB)`, `created_by (FK)`, `created_at` | `INDEX(contact_id, created_at DESC)` |

### Grupo D: Bandeja Omnicanal (Espejo de Chatwoot)

| Tabla | Columnas Clave | Índices / Reglas |
| :--- | :--- | :--- |
| **`conversations`** | `id (UUID PK)`, `chatwoot_conversation_id (BIGINT UNIQUE)`, `chatwoot_inbox_id`, `channel` (`WHATSAPP`\|`INSTAGRAM`\|`MESSENGER`\|`TELEGRAM`\|`WEB`), `contact_id (FK)`, `assigned_user_id (FK NULL)`, `team_id (FK NULL)`, `status` (`OPEN`\|`PENDING`\|`RESOLVED`\|`SNOOZED`), `unread_count (INT)`, `last_message_at`, `last_message_preview`, `first_response_at`, `sla_breached_at` | `INDEX(status, assigned_user_id, last_message_at DESC)` *(velocidad crítica del Inbox)* |
| **`messages`** | `id (UUID PK)`, `conversation_id (FK)`, `chatwoot_message_id (BIGINT UNIQUE)`, `direction` (`INBOUND`\|`OUTBOUND`\|`INTERNAL_NOTE`), `sender_type` (`CONTACT`\|`USER`\|`BOT`\|`SYSTEM`), `sender_user_id`, `content (TEXT)`, `attachments_json (JSONB)`, `delivery_status` (`QUEUED`\|`SENT`\|`DELIVERED`\|`READ`\|`FAILED`), `created_at` | `INDEX(conversation_id, created_at DESC)` |
| **`webhook_events_processed`** | `provider` (`CHATWOOT`\|`BETF4`), `external_event_id`, `processed_at` | `PK(provider, external_event_id)` *(idempotencia garantizada)* |

### Grupo E: Integración Betf4, Workflows (GHL) y Campañas

| Tabla | Columnas Clave | Índices / Reglas |
| :--- | :--- | :--- |
| **`betf4_sync_snapshots`** | `id (UUID PK)`, `entity_type` (`PLAYER`\|`AGENCY`), `external_id`, `contact_id (FK NULL)`, `agency_id (FK NULL)`, `currency CHAR(3) DEFAULT 'VES'`, `available_balance NUMERIC(18,2)`, `sales_today NUMERIC(18,2)`, `sales_30d NUMERIC(18,2)`, `payload_json (JSONB)`, `source` (`API`\|`MANUAL`\|`MOCK`), `synced_at` | `UNIQUE(entity_type, external_id)` |
| **`betf4_manual_actions`** | `id (UUID PK)`, `contact_id (FK)`, `agency_id (FK NULL)`, `action_type` (`RECHARGE_CONFIRMED`\|`AGENCY_ACTIVATED`\|`LIMIT_UPDATED`\|`SUPPORT_ESCALATION`), `amount NUMERIC(18,2)`, `currency CHAR(3) DEFAULT 'VES'`, `reference_code`, `notes`, `performed_by_user_id (FK)`, `created_at` | `INDEX(agency_id, created_at DESC)` |
| **`integration_secrets`** | `id (UUID PK)`, `provider` (`BETF4`\|`CHATWOOT`), `key_name`, `encrypted_value (AES-256-GCM)`, `iv`, `auth_tag`, `updated_by`, `updated_at` | Solo accesible por `SUPER_ADMIN` y servicios internos |
| **`workflows`** | `id (UUID PK)`, `name`, `status` (`DRAFT`\|`ACTIVE`\|`PAUSED`), `trigger_type`, `trigger_config_json (JSONB)`, `version (INT)`, `deleted_at` | `INDEX(status, trigger_type)` |
| **`workflow_steps`** | `id (UUID PK)`, `workflow_id (FK)`, `step_order`, `step_type` (`SEND_MSG`\|`WAIT`\|`CONDITION`\|`ADD_TAG`\|`MOVE_STAGE`\|`ASSIGN_ROUND_ROBIN`\|`WEBHOOK`\|`AI_AGENT`), `config_json (JSONB)`, `next_step_id`, `branch_true_step_id`, `branch_false_step_id` | `INDEX(workflow_id)` |
| **`workflow_runs`** | `id (UUID PK)`, `workflow_id (FK)`, `contact_id (FK)`, `status` (`RUNNING`\|`WAITING`\|`COMPLETED`\|`FAILED`\|`CANCELLED`), `current_step_id`, `resume_at`, `execution_log_json (JSONB)`, `started_at`, `finished_at` | `INDEX(status, resume_at)` |
| **`campaigns`** & **`campaign_recipients`** | Campañas masivas (`name`, `segment_filter_json`, `template_name`, `scheduled_at`, `status`) y destinatarios (`campaign_id`, `contact_id`, `status`, `sent_at`, `error_reason`) | `UNIQUE(campaign_id, contact_id)` |

---

## 5. Cómo se Arma, Versiona y Opera la Base de Datos

### 1. En Desarrollo Local (Docker Compose — Listo en 1 comando)
En la **Fase 0** crearemos `infra/docker-compose.yml` que levanta automáticamente:
- `postgres-crm` (PostgreSQL 16 en puerto interno, base `crm_db`)
- `postgres-chatwoot` (PostgreSQL 16 aislada para Chatwoot)
- `redis` (Redis 7 con persistencia AOF)
- `minio` (emulador local compatible con Amazon S3 para pruebas de Cédulas/RIF)
- `chatwoot-web` y `chatwoot-worker`

### 2. Migraciones y Seeds con Prisma (`packages/database`)
- Todo cambio de tabla se define en `packages/database/prisma/schema.prisma` y genera una migración SQL versionada (`prisma migrate dev` en local / `prisma migrate deploy` en producción).
- **Seed inicial automático (`seed.ts`):** Al levantar la BD por primera vez, carga:
  1. Los 8 roles y su matriz de permisos (`SUPER_ADMIN`, `ASESOR_B2B`, `AGENTE_B2C`, etc.).
  2. Los 3 pipelines base (`Captación Vendedores/Agencias B2B`, `Ventas Jugadores B2C`, `Soporte Agencias`).
  3. Los perfiles KYC de Venezuela (`Nivel 1: Solo Cédula`, `Nivel 2: Punto de Venta`, `Nivel 3: Agencia Formal CONALOT`).

### 3. Seguridad y Respaldos en Producción
- **Permisos de usuario SQL:** El usuario de BD que usa el backend (`crm_app_user`) tiene permisos `SELECT/INSERT/UPDATE` normales, pero en `audit_logs` **solo tiene `INSERT` y `SELECT`** (ni siquiera un bug o atacante con acceso a la app puede borrar la auditoría).
- **Backups Automáticos (Regla 3-2-1):**
  - Backup lógico diario cifrado (`pg_dump`) subido a un bucket S3 separado en otra región.
  - **PITR (Point-in-Time Recovery)** con WAL archiving continuo (o servicio administrado como RDS/Supabase/Neon/Cloud SQL) para poder restaurar la base de datos al segundo exacto en caso de incidente.
- **Mantenimiento y Escala:**
  - `messages` y `audit_logs` preparados para particionamiento por mes (`PARTITION BY RANGE (created_at)`) cuando superen decenas de millones de filas.
  - Pool de conexiones con **PgBouncer** para soportar picos de tráfico y múltiples workers de BullMQ sin agotar conexiones de PostgreSQL.
