'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { getStoredUser } from '../lib/api';

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    const user = getStoredUser();
    router.replace(user ? '/dashboard' : '/login');
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">
      Cargando CRM Loterías...
    </main>
  );
}
