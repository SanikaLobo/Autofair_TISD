'use client';

// The fare check now lives on the home map ("Where to?"). Old links land there.
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function FareRedirect() {
  const router = useRouter();
  useEffect(() => { router.replace('/dashboard'); }, [router]);
  return null;
}
