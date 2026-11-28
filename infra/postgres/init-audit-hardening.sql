-- ============================================================================
-- Endurecimiento de Auditoría Inmutable (CRM Loterías)
-- Este script crea extensiones útiles en crm_db.
-- En producción, después de correr migraciones de Prisma, ejecutar:
--   REVOKE UPDATE, DELETE, TRUNCATE ON TABLE audit_logs FROM crm_app_user;
-- para garantizar inmutabilidad append-only a nivel de motor PostgreSQL.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "citext";
