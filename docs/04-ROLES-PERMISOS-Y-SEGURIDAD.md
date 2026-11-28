# Roles, Permisos (RBAC + ABAC) y Arquitectura de Seguridad

Dado que el CRM gestiona datos personales (PII), captación de agencias/vendedores, campañas masivas y conexión directa con el sistema de ventas **Betf4**, la seguridad y el control de accesos son pilares fundamentales del diseño.

---

## 1. Modelo de Autorización: RBAC + ABAC

Usaremos un modelo híbrido de dos capas:
1. **RBAC (Role-Based Access Control):** Define *qué acciones* puede realizar un rol (ej. `contacts:read`, `pipelines:move`, `campaigns:send`, `betf4:read_balance`).
2. **ABAC (Attribute-Based Access Control / Scope):** Define *sobre qué registros* puede actuar el usuario:
   - `OWN` — Solo conversaciones, leads y agencias asignadas a sí mismo.
   - `TEAM` — Solo registros de su equipo/célula o zona geográfica (ej. Zona Norte, Equipo B2B).
   - `ALL` — Visibilidad global de toda la operación.

---

## 2. Catálogo de Roles del CRM

| Rol | Descripción Operativa | Alcance (Scope) | Acceso a Betf4 |
| :--- | :--- | :--- | :--- |
| **`SUPER_ADMIN`** | Dueño del sistema. Configura integraciones (Chatwoot, Betf4 API Keys), roles, seguridad y auditoría. | `ALL` | Total (configuración y auditoría) |
| **`ADMIN_OPERACIONES`** | Gerente operativo. Administra equipos, pipelines, workflows, plantillas, campañas y reportes globales. | `ALL` | Lectura global + aprobaciones |
| **`SUPERVISOR_B2B`** | Líder de captación y soporte de agencias/vendedores. Revisa SLAs, reasigna chats, aprueba documentos KYC y altas. | `TEAM` (B2B / Zona) | Lectura agencias de su zona + aprobación de alta |
| **`ASESOR_B2B`** | Atiende interesados en vender loterías y da soporte a agencias asignadas. Mueve tarjetas en pipeline B2B. | `OWN` / `TEAM` (sin exportar) | Lectura limitada de agencias asignadas |
| **`SUPERVISOR_B2C`** | Líder de ventas y atención a jugadores. Supervisa bandeja, tiempos de respuesta y campañas B2C. | `TEAM` (B2C) | Lectura resúmenes de jugadores |
| **`AGENTE_B2C`** | Atiende chats de jugadores (ventas, dudas, seguimiento). No ve datos B2B ni puede exportar bases. | `OWN` (o cola sin asignar) | Lectura básica del jugador en chat activo |
| **`FINANZAS_VALIDACION`** | Valida comprobantes, recargas, liquidaciones o solicitudes escaladas desde soporte de agencias. | `ALL` (solo tickets/finanzas) | Lectura de transacciones + acciones financieras autorizadas |
| **`AUDITOR_SOLO_LECTURA`** | Acceso de solo lectura a reportes, conversaciones y Audit Logs para cumplimiento y control interno. | `ALL` (Read-Only) | Solo lectura |

---

## 3. Matriz Granular de Permisos (Ejemplos por Módulo)

Los permisos siguen la convención `recurso:accion[:restriccion]`:

| Permiso | Super Admin | Admin Op. | Sup. B2B | Asesor B2B | Sup. B2C | Agente B2C | Finanzas | Auditor |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `inbox:view_own` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| `inbox:view_team` / `reassign` | ✅ | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ |
| `inbox:view_all` | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| `contacts:reveal_full_phone` *(enmascaramiento)* | ✅ | ✅ | ✅ | Config. | ✅ | Config. | ✅ | ❌ |
| `contacts:export_csv` | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `pipelines:b2b_manage` | ✅ | ✅ | ✅ | ✅ (mov.) | ❌ | ❌ | ❌ | ❌ |
| `pipelines:b2c_manage` | ✅ | ✅ | ❌ | ❌ | ✅ | ✅ (mov.) | ❌ | ❌ |
| `agencies:approve_kyc` | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ✅ | ❌ |
| `betf4:read_player` | ✅ | ✅ | ❌ | ❌ | ✅ | ✅ (chat) | ✅ | ✅ |
| `betf4:read_agency` | ✅ | ✅ | ✅ | ✅ (prop.) | ❌ | ❌ | ✅ | ✅ |
| `betf4:create_agency` | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `workflows:manage` | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `campaigns:launch` | ✅ | ✅ | ✅ (B2B) | ❌ | ✅ (B2C) | ❌ | ❌ | ❌ |
| `settings:api_keys_manage` | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `audit:read` | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |

> **Protección anti-fuga de cartera (muy importante en loterías):** Se incluye el permiso configurable `contacts:reveal_full_phone` y el bloqueo total de `contacts:export_csv` para agentes rasos, evitando que un operador pueda descargar o robar la base de datos de jugadores o agencias.

---

## 4. Mapeo con los Permisos Existentes de Betf4

Betf4 ya tiene su propia estructura de permisos. Para mantener coherencia sin duplicar errores:
1. Cada usuario del CRM puede vincularse opcionalmente a un `betf4_user_id` y un `betf4_role_code`.
2. Si Betf4 ofrece SSO/OAuth o validación de permisos vía API en el futuro, el CRM sincronizará los permisos de Betf4 en caché (TTL corto) y aplicará la **intersección más restrictiva** (`Permiso CRM ∩ Permiso Betf4`).
3. Si un usuario es suspendido o desactivado en Betf4 (o en el CRM), sus sesiones JWT/Refresh Tokens se revocan de inmediato vía Redis Blacklist.

---

## 5. Controles de Seguridad ("Super Seguro")

### A. Autenticación y Sesiones
- **Contraseñas:** Hash con **Argon2id** (resistente a GPU/ASIC).
- **Tokens:** JWT de corta duración (`15 min`) + Refresh Token en cookie `HttpOnly`, `Secure`, `SameSite=Strict` con rotación automática y detección de reutilización (si un refresh token robado se reutiliza, se revoca toda la familia de sesiones).
- **MFA (2FA TOTP):** Obligatorio para `SUPER_ADMIN`, `ADMIN_OPERACIONES` y `FINANZAS_VALIDACION`; opcional/recomendado para supervisores.
- **Control de sesiones activas:** Panel para ver dispositivos conectados y cerrar sesiones remotamente.

### B. Protección de Datos y Secretos
- **Cifrado en tránsito:** HTTPS / TLS 1.3 obligatorio en todos los endpoints y comunicación interna con Chatwoot y Betf4.
- **Cifrado en reposo (App-Level Encryption):** API Keys de Betf4, tokens de Chatwoot y datos KYC sensibles cifrados con **AES-256-GCM** usando llave maestra en variables de entorno/Secret Manager (nunca en código ni BD en plano).
- **Documentos KYC (B2B):** Guardados en bucket privado (S3/R2/MinIO) con cifrado SSE; acceso solo mediante URLs firmadas con expiración de 2 minutos y registro en Audit Log cada vez que alguien descarga/visualiza un documento.

### C. Seguridad de API e Infraestructura
- **Red Privada:** PostgreSQL, Redis y la instancia interna de Chatwoot NO se exponen a internet público (solo accesibles desde la red interna Docker/VPC; únicamente el proxy de webhooks y la web app tienen salida pública).
- **Rate Limiting & Anti-Brute Force:** Límites por IP y por usuario en Redis (ej. bloqueo temporal tras 5 intentos fallidos de login).
- **Cabeceras de Seguridad:** Helmet / CSP estricta, HSTS, X-Frame-Options, protección CSRF y CORS restringido estrictamente al dominio del frontend.
- **Validación de Webhooks:** Verificación obligatoria de firma HMAC-SHA256 en webhooks de Chatwoot y Betf4 + protección contra replay attacks (ventana de timestamp de 5 minutos).
- **Sanitización de Logs:** Redacción automática (Pino redact) de campos `password`, `token`, `authorization`, `apiKey`, `phone`, `documentId` en todos los logs de servidor.

### D. Auditoría Inmutable (`audit_logs`)
Toda acción crítica registra: `actor_user_id`, `actor_role`, `ip_address`, `user_agent`, `action`, `resource_type`, `resource_id`, `before_json`, `after_json`, `betf4_request_id` y `created_at`. La tabla es **append-only** (sin permisos de `UPDATE` ni `DELETE` para el usuario de aplicación).
