'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useSession } from '@/components/Session';

export default function MyRatings() {
  const { ready, me } = useSession();
  const router = useRouter();
  useEffect(() => { if (ready) router.replace(me ? `/u/${me.username}` : '/login?next=/me'); }, [ready, me, router]);
  return <div className="wrap page"><p className="card empty">Loading…</p></div>;
}
