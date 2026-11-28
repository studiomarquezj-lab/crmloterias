# Sistema CRM Omnicanal para Loterías (Integrado con Chatwoot + Betf4)

> **Estado del proyecto:** Fase de Planeación y Arquitectura  
> **Visión:** Combinar la potencia de automatización y pipelines de **GoHighLevel (GHL)** con la agilidad operativa de un CRM diseñado específicamente para el negocio de loterías (**B2C Jugadores** y **B2B Agencias/Vendedores**), usando **Chatwoot** como motor omnicanal y **Betf4** como sistema transaccional de ventas.

---

## Mapa de Documentación (Fuente Única de Verdad)

Este repositorio está diseñado para ser desarrollado en paralelo por **múltiples agentes (humanos e IA)**. Antes de escribir código o proponer cambios, todo agente debe consultar los documentos correspondientes:

| Archivo | Propósito | Audiencia Principal |
| :--- | :--- | :--- |
| [AGENTS.md](AGENTS.md) | Reglas operativas, protocolos de coordinación multi-agente, estándares de código y seguridad. | Todos los agentes |
| [docs/01-VISION-Y-PRD.md](docs/01-VISION-Y-PRD.md) | Visión del producto, módulos estilo GHL, flujos B2C (jugadores) y B2B (vendedores/agencias). | Producto, Frontend, Backend, QA |
| [docs/02-ARQUITECTURA-Y-STACK.md](docs/02-ARQUITECTURA-Y-STACK.md) | Arquitectura del sistema, stack enfocado en **velocidad y seguridad**, y análisis de pros/contras de integración con **Chatwoot**. | Arquitectura, Backend, Frontend, DevOps |
| [docs/03-INTEGRACION-BETF4.md](docs/03-INTEGRACION-BETF4.md) | Integración con **Betf4**, patrón adaptador (modo manual/híbrido → API completa) y especificación de requerimientos de API para Betf4. | Integraciones, Backend, Equipo Betf4 |
| [docs/04-ROLES-PERMISOS-Y-SEGURIDAD.md](docs/04-ROLES-PERMISOS-Y-SEGURIDAD.md) | Matriz detallada de roles (RBAC/ABAC), jerarquías, mapeo con permisos de Betf4 y controles de seguridad. | Seguridad, Backend, Frontend |
| [docs/05-MODELO-DE-DATOS.md](docs/05-MODELO-DE-DATOS.md) | Entidades de dominio, relaciones (ERD) y convenciones de base de datos PostgreSQL. | Backend, Datos, Integraciones |
| [docs/06-ROADMAP-Y-FASES.md](docs/06-ROADMAP-Y-FASES.md) | Plan de ejecución por fases (MVP → Escala), entregables y división de módulos para trabajo paralelo. | Coordinación, Todos los agentes |

---

## Principios No Negociables del Proyecto

1. **Seguridad Primero:** Manejamos información comercial sensible, datos personales (PII), saldos y permisos operativos de loterías. Ninguna funcionalidad se despliega sin control de acceso (RBAC), validación estricta y trazabilidad (Audit Log).
2. **Velocidad Percibida y Real:** Los agentes de atención y ventas atienden chats en tiempo real. La interfaz debe responder en milisegundos, usando caché inteligente, actualizaciones en vivo (WebSockets) y colas asíncronas para tareas pesadas.
3. **Desacoplamiento Total de Terceros:** Ni Chatwoot ni Betf4 deben acoplar directamente el núcleo del CRM. Todo servicio externo se consume a través de **Adaptadores (Ports & Adapters)** con contratos tipados.
4. **Doble Operación Nativa (B2C + B2B):** El CRM debe separar limpiamente la venta/atención a **Jugadores** de la captación, onboarding y soporte a **Vendedores / Agencias** que comercializan nuestras loterías.
5. **Documentación Viva:** Cualquier cambio en contratos API, modelo de datos o arquitectura debe actualizar el `.md` correspondiente antes de cerrar la tarea.
