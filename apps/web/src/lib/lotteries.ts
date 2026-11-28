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

export const ZOO_HOURS = [
  '09:00 AM', '10:00 AM', '11:00 AM', '12:00 PM', '01:00 PM',
  '02:00 PM', '03:00 PM', '04:00 PM', '05:00 PM', '06:00 PM',
] as const;

export const PIRAMIDE_HOURS = ['11:45 AM', '03:45 PM', '09:45 PM'] as const;

export const RULETICA_HOURS = [
  '09:00 AM', '10:00 AM', '11:00 AM', '12:00 PM', '01:00 PM',
  '02:00 PM', '03:00 PM', '04:00 PM', '05:00 PM', '06:00 PM', '07:00 PM',
] as const;

export const ZODIAC_SIGNS = [
  'Aries', 'Tauro', 'Géminis', 'Cáncer', 'Leo', 'Virgo',
  'Libra', 'Escorpio', 'Sagitario', 'Capricornio', 'Acuario', 'Piscis',
] as const;
