# Arquitectura del Sistema, Stack Tecnológico y Análisis de Chatwoot

Este documento define la arquitectura técnica del CRM, justifica la elección del stack priorizando **velocidad y máxima seguridad**, y presenta el análisis comparativo de las opciones para integrar **Chatwoot**.

---

## 1. Análisis de Integración con Chatwoot (Pros y Contras)

Dado que queremos la potencia visual y funcional de **GoHighLevel (GHL)** pero aprovechando el motor probado de chats de **Chatwoot**, existen 3 enfoques posibles:

### Opción A: Chatwoot como Motor Omnicanal "Headless" (API + Webhooks) con Frontend CRM Propio ⭐ **(RECOMENDADA)**
Chatwoot corre en un servidor/contenedor privado encargándose exclusivamente de las conexiones difíciles (WhatsApp Cloud API, Instagram, Facebook, Telegram, Web Widget, gestión de canales y almacenamiento de adjuntos). Nuestro CRM propio se conecta a Chatwoot vía API REST + Webhooks y ofrece una interfaz 100% unificada estilo GHL.

| Ventajas (Pros) | Desventajas (Contras) |
| :--- | :--- |
| **Experiencia 100% estilo GHL:** Control total sobre la UI (Inbox + Kanban + Workflows + Panel Betf4 en una sola app sin iframes incómodos). | Requiere construir nuestra propia vista de bandeja de entrada (chat UI) en el frontend. |
| **Seguridad y RBAC unificados:** Los agentes solo entran a nuestro CRM; nosotros controlamos 100% los permisos, auditoría y qué chats puede ver cada rol. | Hay que mantener sincronización bidireccional de estado (mensajes, asignaciones, etiquetas) vía Webhooks + colas. |
| **Cero riesgo al actualizar Chatwoot:** Podemos actualizar Chatwoot a nuevas versiones sin romper nada porque no tocamos su código fuente. | Requiere cuidar idempotencia y latencia de webhooks (fácil de resolver con Redis/BullMQ + WebSockets). |
| **Ideal para múltiples agentes IA:** Todo nuestro desarrollo vive en un solo stack moderno (TypeScript), sin tener que mezclar Ruby on Rails + Vue. | — |

---

### Opción B: Chatwoot Estándar + Dashboard Apps (Panel Embebido) + App CRM Paralela
Los agentes atienden chats directamente en la interfaz nativa de Chatwoot. En la barra lateral derecha de Chatwoot se carga un iframe ("Dashboard App") con nuestra ficha de Betf4/CRM, y los pipelines/workflows viven en otra pestaña/URL.

| Ventajas (Pros) | Desventajas (Contras) |
| :--- | :--- |
| **Arranque más rápido (Fase 1):** No hay que construir la interfaz de chat desde cero. | **Experiencia fragmentada:** No se siente como GHL; el agente cambia constantemente entre dos plataformas y dos sistemas de login/permisos. |
| Todas las funciones nativas de chat de Chatwoot disponibles desde el día 1. | **Control de permisos limitado:** Chatwoot tiene un RBAC muy básico (Admin / Agente). Implementar permisos complejos de loterías y ocultamiento de datos/teléfonos es muy difícil. |
| Bajo esfuerzo de mantenimiento en la parte de mensajería. | Dificultad para disparar acciones complejas de CRM/Workflows directamente desde la UI del chat. |

---

### Opción C: Fork Directo del Código Fuente de Chatwoot (Ruby on Rails + Vue)
Clonar el repositorio de Chatwoot y programar dentro de él los pipelines, workflows, roles avanzados e integración con Betf4.

| Ventajas (Pros) | Desventajas (Contras) |
| :--- | :--- |
| Todo vive en un solo repositorio y una sola base de datos. | **Alto costo de mantenimiento:** Cada actualización oficial de Chatwoot (parches de seguridad, cambios de API de WhatsApp/Meta) generará conflictos masivos de merge. |
| Acceso directo a los modelos internos de Chatwoot. | **Stack mixto y más lento de escalar para el equipo:** Obliga a dominar Ruby on Rails + Vue 3 + convenciones internas de Chatwoot. |
| — | **Riesgo de seguridad:** Mezclar lógica financiera/operativa de loterías y Betf4 dentro de un monolito de terceros complica auditorías y aislamiento. |

---

### Decisión Recomendada (Estrategia Pragmática)
- **Arquitectura Objetivo: Opción A (Chatwoot Headless + CRM Propio estilo GHL).** Es la única que garantiza **máxima seguridad (RBAC estricto)**, **velocidad**, **UX tipo GHL** y **mantenibilidad limpia** para múltiples agentes.
- **Atajo opcional para pruebas tempranas:** Durante las primeras semanas de desarrollo, mientras el agente de Frontend termina la vista de Inbox propia, los operadores pueden usar Chatwoot + una mini Dashboard App como puente temporal sin perder trabajo, ya que el backend de sincronización es exactamente el mismo.

---

## 2. Arquitectura General del Sistema

```mermaid
flowchart TB
    subgraph Canales["Canales Externos"]
        WA["WhatsApp Business API"]
        IG["Instagram / Messenger"]
        TG["Telegram / Web Chat"]
    end

    subgraph ChatwootLayer["Motor Omnicanal (Privado)"]
        CW["Chatwoot Self-Hosted\n(Canales + Mensajería)"]
    end

    subgraph CRM["Plataforma CRM Loterías (Monorepo TypeScript)"]
        FE["Frontend Web App\nNext.js + React + Tailwind\n(Inbox, Kanban, Workflows, Admin)"]
        WS["Realtime Gateway\n(WebSockets / Socket.IO)"]
        API["Backend API Core\nNestJS + Fastify\n(Auth, RBAC, CRM, Auditoría)"]
        WF["Motor de Workflows & Campañas\n(BullMQ Workers)"]
        ACL_CW["Adaptador Chatwoot\n(REST + Webhook Verifier)"]
        ACL_B4["Adaptador Betf4\n(API Client + Modo Híbrido/Mock)"]
    end

    subgraph Data["Capa de Datos y Seguridad"]
        PG[("PostgreSQL 16\n(Datos CRM + Audit Log)")]
        RD[("Redis 7\n(Colas BullMQ, Caché, Rate Limit)")]
        S3[("Object Storage S3/MinIO\n(Documentos B2B Cifrados)")]
    end

    subgraph External["Sistema de Ventas Externo"]
        B4["Betf4\n(Ventas, Permisos, Agencias, Saldos)"]
    end

    Canales <--> CW
    FE <-->|"HTTPS / REST"| API
    FE <-->|"WSS Tiempo Real"| WS
    API --> PG
    API --> RD
    API --> S3
    API <--> ACL_CW
    API <--> ACL_B4
    API --> WF
    WF --> RD
    WF --> PG
    WF --> ACL_CW
    WF --> ACL_B4
    WF --> WS
    ACL_CW <-->|"API + Webhooks HMAC"| CW
    ACL_B4 <-->|"HTTPS API Key / JWT"| B4
```

---

## 3. Stack Tecnológico (Enfocado en Velocidad y Máxima Seguridad)

Se selecciona un **Monorepo TypeScript (`pnpm` + `Turborepo`)** por tres razones críticas: rendimiento de producción, seguridad por tipado extremo a extremo y productividad máxima para múltiples agentes trabajando en paralelo.

| Capa | Tecnología | Por qué se elige (Velocidad + Seguridad) |
| :--- | :--- | :--- |
| **Monorepo** | `pnpm` + `Turborepo` | Permite compartir esquemas de validación (`packages/contracts`) entre Frontend, Backend y Workers con builds cacheados ultra rápidos. |
| **Frontend** | **Next.js (App Router) + React + TypeScript + Tailwind CSS + shadcn/ui** | Renderizado rápido, interfaz moderna tipo GHL, componentes accesibles y control total sin dependencias pesadas. Estado remoto con **TanStack Query**. |
| **Backend API** | **NestJS sobre Fastify** (Node.js LTS) | **Fastify** es uno de los servidores HTTP más rápidos de Node; **NestJS** impone arquitectura modular estricta, Guards de seguridad (RBAC/ABAC), interceptores de auditoría e inyección de dependencias ideal para equipos multi-agente. |
| **Validación** | **Zod** | Validación estricta de todos los payloads HTTP, webhooks y variables de entorno. Cero datos no validados entran al sistema. |
| **Base de Datos** | **PostgreSQL 16 + Prisma ORM** | Integridad ACID, índices GIN/JSONB para campos personalizados estilo GHL, soporte de particionamiento para logs y consultas rápidas. |
| **Colas / Caché** | **Redis 7 + BullMQ** | Ejecución asíncrona y resiliente de workflows, envíos masivos con rate-limiting, reintentos con backoff exponencial y caché de lecturas de Betf4. |
| **Tiempo Real** | **Socket.IO (con Redis Adapter)** | Entrega instantánea de mensajes entrantes y cambios de Kanban a todos los agentes conectados, escalable horizontalmente. |
| **Almacenamiento** | **S3 / Cloudflare R2 / MinIO** | Almacenamiento cifrado de documentos KYC de agencias/vendedores y adjuntos, servidos únicamente mediante URLs firmadas temporales (pre-signed URLs). |
| **Infraestructura** | **Docker + Reverse Proxy (Nginx/Caddy/Cloudflare)** | Aislamiento de red (Chatwoot, PostgreSQL y Redis nunca expuestos a internet público), TLS 1.3 obligatorio, WAF y protección DDoS. |

---

## 4. Estructura Propuesta del Monorepo

```text
/
├── README.md
├── AGENTS.md
├── docs/                          # Documentación viva (este directorio)
├── apps/
│   ├── web/                       # Frontend Next.js (UI estilo GHL)
│   ├── api/                       # Backend NestJS + Fastify
│   └── worker/                    # Procesador de Workflows, Broadcasts y Syncs (BullMQ)
├── packages/
│   ├── contracts/                 # Esquemas Zod, DTOs, eventos y tipos compartidos
│   ├── database/                  # Esquema Prisma, migraciones y seeds
│   ├── ui/                        # Sistema de diseño compartido
│   └── security/                  # Utilidades de cifrado, HMAC, RBAC helpers
└── infra/
    ├── docker-compose.yml         # Stack local (Postgres, Redis, Chatwoot, MinIO)
    └── chatwoot/                  # Configuración y variables de Chatwoot
```

---

## 5. Estrategia de Rendimiento (Velocidad)

1. **Zero-Blocking Webhooks:** Cuando Chatwoot o Betf4 envían un webhook, nuestra API valida la firma HMAC, encola el evento en Redis/BullMQ y responde `200 OK` en `< 30ms`. El procesamiento ocurre en el worker.
2. **Caché Inteligente de Betf4:** Los resúmenes de cliente/agencia consultados en Betf4 se cachean en Redis por corto tiempo (ej. 30–60s) con botón de "Refrescar en vivo" para no saturar Betf4 ni frenar el chat.
3. **Paginación por Cursor:** Tanto el historial de mensajes como las listas de contactos y auditoría usan *cursor-based pagination* (no `OFFSET`), manteniendo velocidad constante incluso con millones de registros.
4. **Optimistic UI:** Al enviar un mensaje o arrastrar una tarjeta en el Kanban, la UI refleja el cambio al instante y reconcilia en segundo plano.
