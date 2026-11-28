import type { Metadata } from 'next';
import { Montserrat } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';

const montserrat = Montserrat({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800', '900'],
  variable: '--font-montserrat',
});

export const metadata: Metadata = {
  title: 'BETF4 CRM · Tu Sistema de Apuestas Confiable',
  description:
    'Plataforma CRM Omnicanal oficial de Betf4: Taquilla Online, Agente IA 24/7, Verificación de Pagos Multimoneda y Cierre Diario.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={montserrat.variable}>
      <body className={montserrat.className}>{children}</body>
    </html>
  );
}
