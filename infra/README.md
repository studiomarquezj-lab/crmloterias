# Despliegue en VPS Contabo (Chatwoot + n8n + CRM Propio de Loterías)

Este directorio levanta el stack definitivo (ver `docs/adr/001-stack-opensource-chatwoot-twenty-n8n-contabo.md`) aislado en red privada Docker:

| Servicio | Puerto Interno | Subdominio Sugerido | Propósito |
| :--- | :---: | :--- | :--- |
| **CRM Loterías Web** | `127.0.0.1:3000` | `crm.tudominio.com` | Dashboard Ejecutivo `VES`, Kanban B2C, Clientes, Embed Betf4 |
| **CRM Loterías API** | `127.0.0.1:4000` | `api.tudominio.com` | Core RBAC, Puente Seguro Betf4, Webhooks Chatwoot, Auditoría (Neon) |
| **Chatwoot** | `127.0.0.1:3001` | `chat.tudominio.com` | Inbox Omnicanal (WhatsApp, IG, FB, Telegram + App Móvil) |
| **n8n** | `127.0.0.1:5678` | `auto.tudominio.com` | Motor Visual de Automatizaciones y Campañas |
| **MinIO (S3)** | `127.0.0.1:9000` | Privado / interno | Comprobantes de Pago Móvil y adjuntos |

## Arranque en VPS Contabo

1. Instalar Docker + Docker Compose (o Coolify) en Ubuntu 24.04 LTS.
2. Configurar `.env` desde `.env.example`.
3. Levantar Chatwoot + n8n + Redis + MinIO:
   ```bash
   docker compose --env-file .env -f infra/docker-compose.yml up -d
   docker compose -f infra/docker-compose.yml exec chatwoot-web bundle exec rails db:chatwoot_prepare
   ```
4. En **Chatwoot → Configuración → Integraciones → Dashboard Apps**, agregar `https://crm.tudominio.com/embed/betf4` para ver el Panel Betf4 directamente dentro de cada chat.
