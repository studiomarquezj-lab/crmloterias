# ADR-002: Estrategia de 3 Canales B2C, Chat Web Oficial Móvil (PWA) y Diseño Claro Unificado

- **Fecha:** 2026-11-27
- **Estado:** Aprobado
- **Motivación:** Reducir el riesgo de bloqueos de Meta/WhatsApp en ventas de loterías, eliminar dependencias externas visibles para los agentes y ofrecer a los jugadores una experiencia móvil tipo WhatsApp/Telegram 100% propia y oficial.

---

## 1. Estrategia Oficial de 3 Canales (Unificados en 1 Solo Inbox)

Todos los mensajes de los 3 canales entran y se responden desde la **misma Bandeja Omnicanal** dentro de nuestro CRM, diferenciados por badge de canal y prioridad:

| Canal | Uso Estratégico | Motor Técnico | Por qué conviene |
| :--- | :--- | :--- | :--- |
| **1. WhatsApp** | **Solo Atención Urgente / Soporte VIP** | Chatwoot (Cloud API) | Protege el número contra bloqueos de Meta al no hacer ventas masivas ni spam por WhatsApp. |
| **2. Telegram** | **Ventas Rápidas y Resultados** | Chatwoot (Telegram Bot API) | Cero riesgo de bloqueo por loterías, API 100% gratuita, soporta comprobantes sin compresión y bots rápidos. |
| **3. Chat Web Oficial (Móvil / PWA)** | **Canal Principal de Compra Online** | Módulo nativo de nuestro CRM (`apps/web/chat` + `apps/api` + MinIO/S3) | Cero bloqueos, cero costo por mensaje, no requiere instalar Telegram, abre directo en el navegador móvil (instalable como PWA) y se siente como WhatsApp Web / Telegram. |

---

## 2. Especificación del Chat Web Oficial del Jugador (Móvil-First / PWA)

Ruta dedicada orientada 100% al consumidor final (ej. `jugar.tudominio.com` o `/play-chat`):
- **Acceso simple para el jugador:** Login rápido por teléfono venezolano (`+58`) + PIN/OTP o enlace mágico vinculado a su contacto y `betf4PlayerId`.
- **Experiencia tipo WhatsApp / Telegram móvil:**
  - Mensajes de texto en tiempo real (WebSockets / SSE).
  - **Notas de voz:** Grabación nativa en navegador (`MediaRecorder` → audio guardado en S3/MinIO y reproducible en el CRM y en el chat del cliente).
  - **Imágenes / Comprobantes:** Subida rápida desde cámara o galería del teléfono (comprobantes de Pago Móvil / transferencias en `VES`).
- **Mini-Panel "Mis Tickets Comprados":**
  - Pestaña/drawer desplegable dentro del mismo chat del jugador.
  - Muestra en **solo lectura** los tickets confirmados del jugador (consultados desde **Betf4** vía API o confirmados en el CRM) con sorteo, monto en `VES`, fecha y estado (`Activo`, `Premiado`, `Finalizado`).
  - **Impacto operativo:** Genera confianza oficial y elimina ~70% de consultas repetitivas de *"¿ya me montaron el ticket?"*.

---

## 3. Estándar Visual del CRM (Modo Claro Unificado)

- **Tema principal:** **Modo Claro (Light Mode)** limpio, luminoso y de alto contraste (fondo `#F8FAFC`, tarjetas `#FFFFFF`, bordes sutiles `#E2E8F0`, tipografía oscura nítida y acentos azul/esmeralda).
- **Experiencia 100% integrada:** Los agentes nunca ven enlaces externos de "Abrir Chatwoot" o "Abrir n8n" en el menú operativo; todo se opera desde una sola plataforma (las integraciones quedan reservadas al `SUPER_ADMIN` en Configuración).
