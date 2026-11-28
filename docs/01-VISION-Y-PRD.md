# Visión del Producto y Requerimientos (PRD)

## 1. Resumen Ejecutivo y Prioridad por Etapas

Construir un **CRM Omnicanal especializado en Loterías** con la potencia de automatización, embudos y gestión comercial de **GoHighLevel (GHL)**, con una separación clara de responsabilidades:

- **Betf4** se encarga de toda la operación de la lotería (sorteos, tickets, apuestas, premios, saldos).
- **Este CRM** se encarga al 100% de **los clientes** (atención omnicanal vía Chatwoot, ventas asistidas, seguimiento, pipelines, automatizaciones y fidelización).

### Alcance por Etapas
1. **Etapa 1 — MVP (100% B2C · Consumidor Final / Jugadores):** **[PRIORIDAD ACTUAL]**
   - Nosotros vendemos directamente al consumidor final. Todo el esfuerzo inicial (Inbox, Pipelines Kanban, Panel Betf4, Workflows y Campañas) se centra en captar, atender, vender y fidelizar **jugadores B2C** en Bolívares (`VES`).
2. **Etapa Futura — Expansión B2B (Vendedores / Agencias / Bancas):** **[FASE POSTERIOR]**
   - Captación, onboarding KYC por niveles (desde solo Cédula hasta CONALOT/IOBPAS) y soporte operativo a terceros que quieran vender nuestras loterías. La arquitectura queda preparada para activarlo sin rehacer el sistema, pero **no forma parte del MVP**.

---

## 2. Perfiles de Clientes en el CRM

El CRM distingue dos entidades principales (un mismo contacto humano podría tener relación con ambos mundos, por lo que el modelo debe ser flexible):

### A. Jugadores (B2C)
- Personas que compran tickets/jugadas, consultan resultados, solicitan recargas o cobran premios.
- **Necesidades clave:** Respuesta ultra rápida por WhatsApp/redes, historial de atención, vinculación con su ID en Betf4, segmentación por frecuencia de juego o lotería favorita, recordatorios de sorteos.

### B. Vendedores / Agencias / Puntos de Venta (B2B)
- Emprendedores, dueños de locales o vendedores independientes que **quieren vender nuestras loterías** o ya son aliados activos.
- **Necesidades clave:**
  - **Captación y Onboarding:** Recolección de datos, documentos (KYC/identidad/ubicación), evaluación, aprobación y alta en Betf4.
  - **Operación Diaria:** Soporte técnico/operativo, tickets de incidencias, solicitudes de recarga de cupo/saldo, reportes de ventas/comisiones (consultados desde Betf4) y alertas de inactividad.

---

## 3. Módulos Funcionales (Estilo GoHighLevel)

### Módulo 1: Bandeja Omnicanal Unificada (Inbox)
- Recepción y respuesta en tiempo real de conversaciones provenientes de **Chatwoot** (WhatsApp Business API, Instagram, Messenger, Telegram, Web Widget).
- **Vista 3 columnas (estilo GHL):**
  1. **Izquierda:** Lista de conversaciones con filtros (B2C / B2B, asignado a mí, sin asignar, canal, etiqueta, SLA por vencer).
  2. **Centro:** Hilo de conversación en vivo, notas internas (menciones `@agente`), respuestas rápidas (snippets), plantillas de WhatsApp (HSM), envío de archivos/comprobantes.
  3. **Derecha (Contexto 360° + Betf4):** Ficha del contacto, etapa actual en el Pipeline, etiquetas, tareas pendientes y **Panel en Vivo de Betf4** (ID Betf4, estado de cuenta, resumen de ventas/saldo, botones de acción rápida o registro asistido mientras la API está en fase manual).

### Módulo 2: Pipelines y Oportunidades (Kanban Visual)
- Múltiples embudos configurables con vista Kanban (drag-and-drop) y vista tabla.
- **Pipelines por defecto:**
  1. **Captación y Onboarding de Vendedores/Agencias (B2B):**
     - `Nuevo Interesado` → `Contactado` → `Recolección de Documentos` → `En Revisión / Aprobación` → `Alta en Betf4` → `Capacitación` → `Agencia Activa` / `Descartado`.
  2. **Ventas y Conversión de Jugadores (B2C):**
     - `Lead Nuevo` → `En Conversación` → `Primer Depósito / Jugada` → `Jugador Recurrente` → `VIP` / `Inactivo`.
  3. **Soporte y Gestión Operativa de Agencias (B2B Tickets):**
     - `Solicitud Recibida` → `En Validación` → `Escalado a Betf4 / Finanzas` → `Resuelto`.
- Cada tarjeta de oportunidad muestra valor estimado, responsable, tiempo en etapa (alertas de estancamiento), etiquetas y acceso directo al chat.

### Módulo 3: Gestión de Contactos y Agencias (CRM Core)
- Directorio unificado con filtros avanzados, búsqueda instantánea (nombre, teléfono, correo, ID Betf4, código de agencia).
- **Campos personalizados dinámicos** (como en GHL) para adaptar formularios sin tocar código.
- **Timeline Unificado:** Cada contacto/agencia tiene una línea de tiempo cronológica con chats, cambios de etapa, notas, llamadas, automatizaciones ejecutadas y eventos sincronizados de Betf4.
- **Gestión Documental B2B (Venezuela — KYC por Niveles):** Subida y verificación segura de recaudos según el perfil del vendedor/agencia (con estados `Pendiente`, `Aprobado`, `Rechazado`, `Vencido` y moneda principal `VES` con soporte referencial `USD`):
  - **Nivel 1 (Vendedor Independiente bajo nuestra licencia):** Solo Cédula de Identidad (`V-`/`E-`) + datos de contacto/pago.
  - **Nivel 2 (Punto de Venta / Firma Personal):** Cédula + RIF personal + foto/ubicación del punto.
  - **Nivel 3 (Agencia Formal / Centro de Apuestas CONALOT-IOBPAS):** Cédula representante legal, RIF jurídico (`J-`), Acta Constitutiva, Carta de Afiliación, Licencia IOBPAS/CONALOT y georreferenciación del local, con alertas automáticas de vencimiento.

### Módulo 4: Constructor de Automatizaciones (Workflows estilo GHL)
- Motor basado en eventos **Trigger → Filtros/Condiciones → Acciones**.
- **Ejemplos de Triggers:**
  - Nuevo mensaje entrante (por canal o palabra clave).
  - Contacto creado / Etiqueta agregada.
  - Oportunidad movida de etapa en Kanban.
  - Formulario de "Quiero ser vendedor" completado.
  - Evento de Betf4 (ej. agencia sin ventas en 7 días, recarga confirmada, primera venta).
  - Tiempo sin respuesta (SLA vencido).
- **Ejemplos de Acciones:**
  - Enviar mensaje de WhatsApp / plantilla HSM.
  - Asignar conversación por Round-Robin (rotación equitativa) o por zona/equipo.
  - Crear/mover oportunidad en un Pipeline.
  - Agregar/quitar etiqueta.
  - Esperar (Delay: minutos, horas, días o hasta una condición).
  - Bifurcación condicional (`If/Else` según tipo B2C/B2B, saldo, ciudad, horario laboral).
  - Llamar a Webhook externo / acción hacia Betf4.
  - Invocar Agente IA (clasificación de intención, pre-calificación de aspirantes a vendedores, respuestas frecuentes).

### Módulo 5: Campañas, Difusión (Broadcasts) y Segmentación
- Listas inteligentes (Smart Lists) dinámicas basadas en atributos del CRM + datos de Betf4 (ej. *"Agencias activas de Zona Norte con caída de ventas > 20%"* o *"Jugadores activos los viernes"*).
- Envío programado de campañas por WhatsApp (respetando plantillas aprobadas y rate-limits para evitar bloqueos de Meta).
- Seguimiento de tasa de entrega, lectura, respuesta y conversión.

### Módulo 6: Reportes, Analítica y Control Operativo
- **Dashboard Comercial B2B:** Leads de agencias, tasa de conversión a agencia activa, tiempo promedio de onboarding, ventas por agencia (desde Betf4).
- **Dashboard B2C:** Volumen de conversaciones, conversiones, retención.
- **Rendimiento de Equipo:** Tiempo de primera respuesta (FRT), tiempo de resolución, mensajes por agente, cumplimiento de SLA.
- **Auditoría y Control:** Reporte de acciones sensibles y uso de integraciones.

### Módulo 7: Administración, Roles y Seguridad
- Gestión granular de usuarios, equipos (Ventas B2C, Captación B2B, Soporte Agencias, Supervisores, Finanzas/Operaciones), roles y permisos.
- Ver detalle completo en [docs/04-ROLES-PERMISOS-Y-SEGURIDAD.md](04-ROLES-PERMISOS-Y-SEGURIDAD.md).

---

## 4. Requerimientos No Funcionales Críticos

| Categoría | Objetivo |
| :--- | :--- |
| **Velocidad / Latencia** | Tiempo de carga de inbox < 500ms; entrega de mensajes en UI < 300ms tras webhook; búsquedas de contactos < 200ms. |
| **Seguridad** | Encriptación en tránsito (TLS 1.3) y en reposo (AES-256 para secretos/PII sensible), MFA para administradores, RBAC estricto y Audit Log inmutable. |
| **Disponibilidad** | 99.9% uptime para la bandeja de atención y recepción de webhooks. Cero pérdida de mensajes mediante colas persistentes (Redis/BullMQ). |
| **Escalabilidad** | Soportar decenas de agentes simultáneos, miles de chats diarios y múltiples líneas de WhatsApp/canales sin degradación. |
| **Mantenibilidad** | Arquitectura modular en TypeScript con contratos estrictos para permitir desarrollo paralelo por múltiples agentes. |
