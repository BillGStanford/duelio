'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { auth, call } from '@/lib/client';
import type { Item, Me, Value } from '@/lib/types';

type Rated = { up: number; down: number; mine: Value; points: number };
interface Ctx {
  ready: boolean; me: Me | null; setMe: (m: Me | null) => void; refresh: () => Promise<void>;
  say: (message: string) => void;
  /** Sends signed-out visitors to sign up; returns false when that happens. */
  requireAccount: () => boolean;
  rate: (item: Item, value: 1 | -1) => Promise<Item | null>;
  /** Adds the signed-in person's own thumbs to items rendered by the server. */
  withMine: <T extends Item>(items: T[]) => Promise<T[]>;
}
const SessionContext = createContext<Ctx>(null as unknown as Ctx);
export const useSession = () => useContext(SessionContext);
const PENDING = 'duelio-pending-rating';

export default function SessionProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [me, setMe] = useState<Me | null>(null);
  const [toast, setToast] = useState('');
  const router = useRouter();
  const path = usePathname();
  const busy = useRef(new Set<string>());
  const timer = useRef<number>();
  const say = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(''), 3500);
  }, []);

  const refresh = useCallback(async () => {
    const session = (await auth()?.getSession())?.data.session;
    if (!session) { setMe(null); setReady(true); return; }
    try {
      // Finish the rating someone tapped before they had an account.
      let pending: string | null = null;
      try { pending = sessionStorage.getItem(PENDING); sessionStorage.removeItem(PENDING); } catch {}
      const profile = await call<Me>('me');
      if (pending) {
        const [item, value] = pending.split(':');
        try { const r = await call<Rated>('rate', { item, value: Number(value) }); profile.points = r.points; say('Your rating is in. +1 point'); } catch {}
      }
      setMe(profile);
    } catch { setMe(null); }
    setReady(true);
  }, [say]);

  useEffect(() => {
    void refresh();
    const sub = auth()?.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') window.setTimeout(() => void refresh(), 0);
    });
    return () => sub?.data.subscription.unsubscribe();
  }, [refresh]);

  const requireAccount = useCallback(() => {
    if (me) return true;
    router.push(`/login?mode=signup&next=${encodeURIComponent(path)}`);
    return false;
  }, [me, path, router]);

  const rate = useCallback(async (item: Item, value: 1 | -1) => {
    if (!me) {
      try { sessionStorage.setItem(PENDING, `${item.id}:${value}`); } catch {}
      requireAccount();
      return null;
    }
    if (busy.current.has(item.id)) return null;
    busy.current.add(item.id);
    try {
      // Tapping your current thumb again clears it.
      const r = await call<Rated>('rate', { item: item.id, value: item.mine === value ? 0 : value });
      setMe((m) => (m ? { ...m, points: r.points } : m));
      return { ...item, up: r.up, down: r.down, mine: r.mine };
    } catch (e) { say((e as Error).message); return null; }
    finally { busy.current.delete(item.id); }
  }, [me, requireAccount, say]);

  const withMine = useCallback(async <T extends Item>(items: T[]) => {
    if (!me || !items.length) return items;
    const mine = await call<Record<string, 1 | -1>>('mine', { ids: items.map((i) => i.id) }).catch(() => null);
    return mine ? items.map((i) => ({ ...i, mine: mine[i.id] ?? null })) : items;
  }, [me?.username]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <SessionContext.Provider value={{ ready, me, setMe, refresh, say, requireAccount, rate, withMine }}>
      {children}
      <div className="toast" role="status" aria-live="polite" data-on={!!toast}>{toast}</div>
    </SessionContext.Provider>
  );
}
