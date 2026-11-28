export function formatMoney(amount: number | null | undefined, currency = 'VES'): string {
  const val = amount == null || Number.isNaN(amount) ? 0 : amount;
  const formatted = val.toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  switch (currency) {
    case 'USD':
      return `USD $${formatted}`;
    case 'COP':
      return `COP $${formatted}`;
    case 'BRL':
      return `R$ ${formatted}`;
    case 'VES':
    default:
      return `Bs. ${formatted}`;
  }
}

export const PAYMENT_METHODS_BY_CURRENCY: Record<
  'VES' | 'USD' | 'COP' | 'BRL',
  Array<{ code: string; label: string; hint: string }>
> = {
  VES: [
    { code: 'PAGO_MOVIL', label: 'Pago Móvil (Bs.)', hint: 'Banco + Teléfono + Cédula' },
    { code: 'TRANSFERENCIA', label: 'Transferencia Bancaria (Bs.)', hint: 'Número de cuenta 20 dígitos' },
  ],
  USD: [
    { code: 'ZELLE', label: 'Zelle (USD)', hint: 'Correo o teléfono Zelle + Titular' },
    { code: 'BINANCE', label: 'Binance Pay (USDT)', hint: 'Binance ID o correo Pay' },
  ],
  COP: [
    { code: 'NEQUI', label: 'Nequi (COP)', hint: 'Número celular Colombia' },
    { code: 'DAVIPLATA', label: 'Daviplata (COP)', hint: 'Número celular Colombia' },
    { code: 'BANCOLOMBIA', label: 'Bancolombia (COP)', hint: 'Cuenta de ahorros / corriente' },
  ],
  BRL: [{ code: 'PIX', label: 'PIX (Reales BRL)', hint: 'Clave PIX (CPF, correo, teléfono o aleatoria)' }],
};
