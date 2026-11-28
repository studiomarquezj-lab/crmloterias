import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'CRM Loterías · Plataforma Unificada B2C',
  description: 'CRM de ventas de loterías en Venezuela (VES): WhatsApp Urgente, Telegram Ventas, Chat Web Oficial y Betf4',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body className={inter.className}>{children}</body>
    </html>
  );
}
