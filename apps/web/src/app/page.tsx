'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { restoreCrmSession } from '../lib/api';

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    void restoreCrmSession().then((user) => {
      router.replace(user ? '/dashboard' : '/login');
    });
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-medium text-slate-500">
      Cargando CRM Loterías...
    </main>
  );
}
