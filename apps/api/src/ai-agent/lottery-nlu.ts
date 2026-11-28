/**
 * Catálogo oficial real de Zoológico Activo (75 figuras: 00, 0, 01..73)
 * y signos de Triple Pirámide de Oro.
 */
export const ZOO_ANIMALS: ReadonlyArray<{ code: string; name: string }> = [
  'Ballena', 'Delfín', 'Carnero', 'Toro', 'Ciempiés', 'Alacrán', 'León', 'Sapo', 'Loro', 'Ratón',
  'Águila', 'Tigre', 'Gato', 'Caballo', 'Mono', 'Paloma', 'Zorro', 'Oso', 'Pavo', 'Burro',
  'Cabra', 'Cochino', 'Gallo', 'Camello', 'Cebra', 'Iguana', 'Gallina', 'Vaca', 'Perro', 'Zamuro',
  'Elefante', 'Caimán', 'Lapa', 'Ardilla', 'Pescado', 'Venado', 'Jirafa', 'Conejo', 'Colibrí', 'Flamenco',
  'Gavilán', 'Halcón', 'Pelícano', 'Garza', 'Canguro', 'Culebra', 'Tortuga', 'Corocoro', 'Avestruz', 'Coyote',
  'Pingüino', 'Cisne', 'Búho', 'Lobo', 'Ganso', 'Tiburón', 'Gacela', 'Hiena', 'Buitre', 'Bisonte',
  'Pantera', 'Camaleón', 'Panda', 'Cachicamo', 'Comodín', 'Tucán', 'Chigüire', 'Jaguar', 'Pavo Real', 'Oso Hormiguero',
  'Guacamaya', 'Gorila', 'Hipopótamo', 'Turpial', 'Guacharaca',
].map((name, idx) => ({
  code: idx === 0 ? '00' : idx === 1 ? '0' : String(idx - 1).padStart(2, '0'),
  name,
}));

export const ZODIAC_SIGNS = [
  'Aries', 'Tauro', 'Géminis', 'Cáncer', 'Leo', 'Virgo',
  'Libra', 'Escorpio', 'Sagitario', 'Capricornio', 'Acuario', 'Piscis',
] as const;

export interface ParsedLotteryIntent {
  detected: boolean;
  confidence: number;
  lotteryName: string;
  playMode: string;
  drawTime: string;
  numbers: string;
  amount: number | null;
  currency: 'VES' | 'USD' | 'COP' | 'BRL';
  summary: string;
  asksForTomorrow?: boolean;
}

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Motor NLU estricto para jugadas reales (evita falsos positivos con chistes o historias).
 * Reglas:
 * 1) Requiere verbo/intención explícita de compra/apuesta (jugar, dame, ponme, montar, ticket, apostar).
 * 2) Si menciona Zodiacal, signo zodiacal, Triple, Terminal o un número de 3 dígitos -> Triple Pirámide de Oro (prioridad).
 * 3) Zoológico Activo tiene UNA sola modalidad ("Jugada Oficial").
 */
export function parseLotteryPlayFromMessage(message: string): ParsedLotteryIntent | null {
  const norm = normalizeText(message);

  // Exigir intención explícita de jugar/comprar (bloquea falsos positivos como "el perro negro de alejo")
  const explicitBuyIntent =
    /\b(quiero\s+jugar|quieero\s+jugar|jugar|juegame|ponme|dame|montame|montar|apostar|apuesto|comprar\s+ticket|un\s+ticket)\b/.test(
      norm,
    );
  if (!explicitBuyIntent) {
    return null;
  }

  const asksForTomorrow = /\b(manana|otro\s+dia|pasado\s+manana)\b/.test(norm);

  // 1. Detectar signos zodiacales
  const matchedSigns: string[] = [];
  for (const sign of ZODIAC_SIGNS) {
    const rx = new RegExp(`\\b${normalizeText(sign)}\\b`, 'i');
    if (rx.test(norm)) matchedSigns.push(sign);
  }

  // 2. Detectar animales de Zoológico Activo
  const matchedAnimals: Array<{ code: string; name: string }> = [];
  for (const animal of ZOO_ANIMALS) {
    const normName = normalizeText(animal.name);
    const rx = new RegExp(`\\b${normName}\\b`, 'i');
    if (rx.test(norm)) matchedAnimals.push(animal);
  }

  // 3. Detectar moneda y monto
  let currency: 'VES' | 'USD' | 'COP' | 'BRL' = 'VES';
  if (/(usd|dolar|dolares|\$|zelle|binance|usdt)/i.test(norm)) currency = 'USD';
  else if (/(cop|peso|pesos|nequi|daviplata)/i.test(norm)) currency = 'COP';
  else if (/(brl|real|reales|pix|r\$)/i.test(norm)) currency = 'BRL';

  let amount: number | null = null;
  const amountMatch =
    norm.match(/(?:por|de|con)\s+(\d+(?:[.,]\d+)?)\s*(?:bs|bolivares|usd|dolares|\$|cop|pesos|brl|reales)?/i) ??
    norm.match(/(\d+(?:[.,]\d+)?)\s*(?:bs|bolivares|usd|dolares|\$|cop|pesos|brl|reales)/i) ??
    norm.match(/\$\s*(\d+(?:[.,]\d+)?)/i);
  if (amountMatch?.[1]) {
    amount = Number(amountMatch[1].replace(',', '.'));
  }

  // 4. Detectar horario (ej. "a las 9:45", "1pm", "4:30 pm")
  let drawTime = 'Siguiente sorteo';
  const hourMatch = norm.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/);
  if (hourMatch?.[1]) {
    const h = Number(hourMatch[1]);
    const min = hourMatch[2] ?? '00';
    if (h >= 1 && h <= 12) {
      const suffix = hourMatch[3]?.toUpperCase() ?? (h >= 9 && h <= 11 ? 'AM' : 'PM');
      drawTime = `${String(h).padStart(2, '0')}:${min} ${suffix}`;
    }
  }

  // 5. Detectar números de 2 o 3 dígitos (excluyendo horas y monto)
  const rawNums = Array.from(norm.matchAll(/\b(\d{2,3})\b/g)).map((m) => m[1]!);
  const candidateNumbers = rawNums.filter((n) => {
    if (amount != null && Number(n) === amount) return false;
    if (hourMatch?.[2] && n === hourMatch[2]) return false;
    return true;
  });

  const has3Digit = candidateNumbers.some((n) => n.length === 3);
  const isExplicitPiramide =
    matchedSigns.length > 0 ||
    /\b(zodiacal|triple|terminal|piramide|tpdo)\b/.test(norm) ||
    has3Digit;

  // Prioridad a Triple Pirámide de Oro cuando hay zodiacal/triple/3 dígitos
  const isZoo = !isExplicitPiramide && (matchedAnimals.length > 0 || /\b(zoologico|animalito|comodin)\b/.test(norm));

  if (!isZoo && candidateNumbers.length === 0 && matchedSigns.length === 0) {
    return null;
  }

  let lotteryName = isZoo ? 'Zoológico Activo' : 'Triple Pirámide de Oro';
  let playMode = 'Jugada Oficial';

  if (isZoo) {
    // Zoológico Activo tiene UNA sola modalidad oficial
    playMode = 'Jugada Oficial';
  } else if (matchedSigns.length > 0 || /\bzodiacal\b/.test(norm)) {
    playMode = 'Zodiacal (×6.000)';
  } else if (/\bterminal\b/.test(norm) || (candidateNumbers.length > 0 && candidateNumbers.every((n) => n.length === 2))) {
    playMode = 'Terminal (×60)';
  } else {
    playMode = 'Triple (×600)';
  }

  const parts: string[] = [];
  if (isZoo && matchedAnimals.length > 0) {
    parts.push(...matchedAnimals.map((a) => `${a.code} ${a.name}`));
  } else {
    if (candidateNumbers.length > 0) parts.push(candidateNumbers.join(', '));
    if (matchedSigns.length > 0) parts.push(matchedSigns.join('/'));
  }

  const numbersStr = parts.join(' ').trim();
  if (!numbersStr) return null;

  return {
    detected: true,
    confidence: 0.94,
    lotteryName,
    playMode,
    drawTime,
    numbers: numbersStr,
    amount,
    currency,
    asksForTomorrow,
    summary: `${lotteryName} · ${playMode} · ${numbersStr}${amount ? ` · ${amount} ${currency}` : ''}`,
  };
}
