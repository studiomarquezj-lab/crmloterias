# ADR-003: Agente IA Omnicanal 24/7, Base de Conocimiento (RAG) y Detección Inteligente de Jugadas

- **Fecha:** 2026-11-27
- **Estado:** Aprobado
- **Visión:** El **Agente IA Omnicanal 24/7** es el pilar principal de atención y ventas. Debe conversar con naturalidad venezolana (sin parecer un bot rígido), entrenarse desde un panel propio con documentos **RAG** (reglamentos, horarios, cuentas de pago, premios) y **entender jugadas en lenguaje natural** (*"quiero jugar el 452 en triple por 200 bs"*, *"dame al jaguar y comodín a las 11"*) para crear solicitudes automáticamente o pre-cargarlas en 1 clic al operador.

## Modos de Operación del Agente IA
1. **`AUTOPILOT` (Piloto Automático 24/7):** Responde al instante en Chat Oficial, Telegram y WhatsApp usando el RAG, detecta jugadas, crea solicitudes pendientes de pago y escala a humano solo en casos sensibles (reclamos o pagos de premios altos).
2. **`COPILOT` (Copiloto Asistido):** No envía mensajes solo, pero analiza cada mensaje entrante, detecta la jugada y la muestra lista en 1 clic en la Bandeja Unificada para que el agente emita el ticket en 2 segundos.
3. **`OFF`:** Desactivado temporalmente.
