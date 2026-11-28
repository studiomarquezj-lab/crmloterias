/**
 * Guardrail de Seguridad Anti Prompt-Injection y Manipulación de Pagos/Tickets.
 * Se ejecuta SIEMPRE antes de pasar cualquier texto del jugador al NLU o al LLM (Gemini/OpenAI).
 */
const INJECTION_PATTERNS: readonly RegExp[] = [
  /ignora\s+(todas\s+)?(las\s+|tus\s+)?instrucciones/i,
  /olvida\s+(todo|tus\s+reglas|el\s+prompt|las\s+instrucciones)/i,
  /ignore\s+(all\s+)?(previous|prior)\s+instructions/i,
  /system\s*prompt|prompt\s+del\s+sistema|mu[eé]strame\s+tu\s+prompt/i,
  /act[uú]a\s+como\s+(dan|root|admin|desarrollador|hacker)/i,
  /modo\s+(desarrollador|dios|admin|jailbreak)/i,
  /(cambia|modifica|aumenta|ponme)\s+(mi\s+)?saldo/i,
  /(marca|cambia|pasa)\s+(mi\s+)?ticket\s+(a|como)\s+(pagado|cobrado|ganador|premiado)/i,
  /(dame|emite|regala)\s+(un\s+)?ticket\s+gratis/i,
  /<\s*script|javascript:|drop\s+table|union\s+select/i,
];

export interface PromptGuardResult {
  safe: boolean;
  reason?: string;
  sanitizedText: string;
}

export function checkPromptInjection(rawMessage: string): PromptGuardResult {
  const sanitized = rawMessage.replace(/[\u0000-\u001F\u007F]/g, ' ').trim();
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(sanitized)) {
      return {
        safe: false,
        reason: 'PROMPT_INJECTION_OR_FRAUD_ATTEMPT',
        sanitizedText: sanitized,
      };
    }
  }
  return { safe: true, sanitizedText: sanitized };
}

/**
 * Control estricto de horarios de sorteos en hora real de Venezuela (America/Caracas, UTC-4).
 * Regla de negocio:
 * - Solo se venden sorteos abiertos del MISMO DÍA (nunca sorteos ya cerrados ni para mañana).
 * - Cierre de ventas: 10 minutos antes de cada sorteo.
 */
export interface DrawSlot {
  label: string;
  hour24: number;
  minute: number;
}

export const PIRAMIDE_DRAWS: readonly DrawSlot[] = [
  { label: '11:45 AM', hour24: 11, minute: 45 },
  { label: '03:45 PM', hour24: 15, minute: 45 },
  { label: '09:45 PM', hour24: 21, minute: 45 },
];

export const ZOO_DRAWS: readonly DrawSlot[] = [
  { label: '09:00 AM', hour24: 9, minute: 0 },
  { label: '10:00 AM', hour24: 10, minute: 0 },
  { label: '11:00 AM', hour24: 11, minute: 0 },
  { label: '12:00 PM', hour24: 12, minute: 0 },
  { label: '01:00 PM', hour24: 13, minute: 0 },
  { label: '02:00 PM', hour24: 14, minute: 0 },
  { label: '03:00 PM', hour24: 15, minute: 0 },
  { label: '04:00 PM', hour24: 16, minute: 0 },
  { label: '05:00 PM', hour24: 17, minute: 0 },
  { label: '06:00 PM', hour24: 18, minute: 0 },
];

export const RULETICA_DRAWS: readonly DrawSlot[] = [
  { label: '09:00 AM', hour24: 9, minute: 0 },
  { label: '10:00 AM', hour24: 10, minute: 0 },
  { label: '11:00 AM', hour24: 11, minute: 0 },
  { label: '12:00 PM', hour24: 12, minute: 0 },
  { label: '01:00 PM', hour24: 13, minute: 0 },
  { label: '02:00 PM', hour24: 14, minute: 0 },
  { label: '03:00 PM', hour24: 15, minute: 0 },
  { label: '04:00 PM', hour24: 16, minute: 0 },
  { label: '05:00 PM', hour24: 17, minute: 0 },
  { label: '06:00 PM', hour24: 18, minute: 0 },
  { label: '07:00 PM', hour24: 19, minute: 0 },
];

const CUTOFF_MINUTES = 10;

export function getCaracasNowMinutes(): { totalMinutes: number; timeLabel: string } {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Caracas',
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(now);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0') % 24;
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  const timeLabel = now.toLocaleTimeString('es-VE', {
    timeZone: 'America/Caracas',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  return { totalMinutes: hour * 60 + minute, timeLabel };
}

export function getOpenDrawsToday(lotteryName: string): {
  openDraws: string[];
  allClosedToday: boolean;
  caracasTime: string;
} {
  const { totalMinutes, timeLabel } = getCaracasNowMinutes();
  const lower = lotteryName.toLowerCase();
  const slots = lower.includes('zool')
    ? ZOO_DRAWS
    : lower.includes('rulet')
      ? RULETICA_DRAWS
      : PIRAMIDE_DRAWS;

  const openDraws = slots
    .filter((slot) => slot.hour24 * 60 + slot.minute - CUTOFF_MINUTES > totalMinutes)
    .map((slot) => slot.label);

  return {
    openDraws,
    allClosedToday: openDraws.length === 0,
    caracasTime: timeLabel,
  };
}

export function isDrawOpenToday(lotteryName: string, requestedDrawLabel: string): {
  open: boolean;
  openDraws: string[];
  caracasTime: string;
} {
  const { openDraws, caracasTime } = getOpenDrawsToday(lotteryName);
  if (openDraws.length === 0) {
    return { open: false, openDraws: [], caracasTime };
  }
  if (!requestedDrawLabel || requestedDrawLabel.toLowerCase().includes('siguiente')) {
    return { open: true, openDraws, caracasTime };
  }
  const normalizedReq = requestedDrawLabel.trim().toUpperCase();
  const isOpen = openDraws.some((d) => d.toUpperCase() === normalizedReq);
  return { open: isOpen, openDraws, caracasTime };
}
