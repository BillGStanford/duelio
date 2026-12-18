'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { call } from '@/lib/client';
import type { Category, Item } from '@/lib/types';
import { useSession } from './Session';
import { Picture, Score, ThumbButton } from './ui';

/** One thing at a time. Rate or skip and the next one loads. */
export default function QuickRate({ categories, initialCategory = '', compact }: { categories: Category[]; initialCategory?: string; compact?: boolean }) {
  const { ready, me, rate } = useSession();
  const [category, setCategory] = useState(initialCategory);
  const [item, setItem] = useState<Item | null | undefined>(undefined);
  const [done, setDone] = useState<Item | null>(null);
  const [error, setError] = useState('');
  const skip = useRef<string[]>([]);
  const request = useRef(0);
  const load = useCallback(async () => {
    const mine = ++request.current;
    try {
      let next = await call<Item | null>('next', { category, skip: skip.current });
      // Once everything has been skipped, start the pile again.
      if (!next && skip.current.length) { skip.current = []; next = await call<Item | null>('next', { category }); }
      if (mine === request.current) { setItem(next); setDone(null); setError(''); }
    } catch (e) { if (mine === request.current) setError((e as Error).message); }
  }, [category]);
  useEffect(() => { if (ready) void load(); }, [ready, me?.username, load]);

  const after = useCallback((n: Item) => {
    skip.current = [...skip.current, n.id].slice(-150);
    setDone(n);
    window.setTimeout(() => void load(), 900);
  }, [load]);
  const next = useCallback(() => { if (item) { skip.current = [...skip.current, item.id].slice(-150); void load(); } }, [item, load]);

  useEffect(() => {
    if (compact) return;
    const onKey = (e: KeyboardEvent) => {
      if (!item || done || e.repeat || e.metaKey || e.ctrlKey || (e.target as HTMLElement).closest('input,select,textarea')) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); void rate(item, e.key === 'ArrowRight' ? 1 : -1).then((n) => n && after(n)); }
      if (e.key === 'ArrowDown') { e.preventDefault(); next(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [compact, item, done, rate, after, next]);

  return (
    <div className="quick">
      {!compact && (
        <select className="input" value={category} aria-label="Category" onChange={(e) => { skip.current = []; setItem(undefined); setCategory(e.target.value); }}>
          <option value="">Everything</option>
          {categories.filter((c) => c.count > 0).map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
      )}
      {error ? <p className="card empty">{error}</p>
        : item === undefined ? <p className="card empty">Finding something…</p>
        : item === null ? <p className="card empty">You have rated everything here. <Link href="/browse">Browse your picks</Link></p>
        : (
          <article className="card quick-card" key={item.id}>
            <div className="quick-row">
              {done ? <span className="thumb big ghost" /> : <ThumbButton item={item} value={-1} onRated={after} big />}
              <Picture src={item.image} name={item.name} />
              {done ? <span className="thumb big ghost" /> : <ThumbButton item={item} value={1} onRated={after} big />}
            </div>
            <h2><Link href={`/t/${item.slug}`}>{item.name}</Link></h2>
            <p className="muted clamp">{item.description}</p>
            {done ? <Score up={done.up} down={done.down} /> : <button type="button" className="link muted" onClick={next}>Skip →</button>}
          </article>
        )}
      {!compact && <p className="muted small-text">Keyboard: ← thumbs down, → thumbs up, ↓ skip.</p>}
    </div>
  );
}
