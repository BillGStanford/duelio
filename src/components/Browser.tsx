'use client';
import { useEffect, useRef, useState } from 'react';
import { call } from '@/lib/client';
import type { Category, Item } from '@/lib/types';
import { useSession } from './Session';
import { ItemCard } from './ui';

const SORTS = [['popular', 'Most rated'], ['top', 'Top approval'], ['divisive', 'Most divisive'], ['new', 'Newest']];
type Page = { total: number; items: Item[] };

export default function Browser({ categories, q: q0, category: c0, sort: s0, initial }: { categories: Category[]; q: string; category: string; sort: string; initial: Page }) {
  const { ready, me } = useSession();
  const [q, setQ] = useState(q0);
  const [category, setCategory] = useState(c0);
  const [sort, setSort] = useState(s0);
  const [page, setPage] = useState(initial);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const request = useRef(0);
  // A new search from the top bar changes the props without remounting.
  useEffect(() => { setQ(q0); setCategory(c0); setSort(s0); }, [q0, c0, s0]);
  useEffect(() => {
    if (!ready) return;
    const mine = ++request.current;
    const t = window.setTimeout(async () => {
      try {
        const next = await call<Page>('items', { q, category, sort });
        if (mine !== request.current) return;
        setPage(next); setError('');
        const p = new URLSearchParams();
        if (q) p.set('q', q);
        if (category) p.set('category', category);
        if (sort !== 'popular') p.set('sort', sort);
        window.history.replaceState(null, '', p.size ? `/browse?${p}` : '/browse');
      } catch (e) { if (mine === request.current) setError((e as Error).message); }
    }, 250);
    return () => window.clearTimeout(t);
  }, [ready, me?.username, q, category, sort]);

  async function more() {
    setBusy(true);
    const mine = request.current;
    try {
      const next = await call<Page>('items', { q, category, sort, offset: page.items.length });
      if (mine === request.current) setPage((p) => ({ total: next.total, items: [...p.items, ...next.items.filter((n) => !p.items.some((x) => x.id === n.id))] }));
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }

  return (
    <>
      <div className="filters">
        <input className="input" type="search" value={q} maxLength={100} onChange={(e) => setQ(e.target.value)} placeholder="Type to filter" aria-label="Filter by keyword" />
        <select className="input" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort by">{SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </div>
      <div className="tags scroll">
        <button type="button" className="tag" aria-pressed={!category} onClick={() => setCategory('')}>All</button>
        {categories.filter((c) => c.count > 0).map((c) => <button key={c.slug} type="button" className="tag" aria-pressed={category === c.slug} onClick={() => setCategory(c.slug)}>{c.emoji} {c.name}</button>)}
      </div>
      {error && <p className="note error" role="alert">{error}</p>}
      {page.items.length
        ? <div className="grid">{page.items.map((i) => <ItemCard key={i.id} item={i} onRated={(n) => setPage((p) => ({ ...p, items: p.items.map((x) => (x.id === n.id ? n : x)) }))} />)}</div>
        : <p className="card empty">Nothing matches. Try another word or category.</p>}
      {page.items.length < page.total && <p className="center"><button type="button" className="btn ghost" disabled={busy} onClick={more}>{busy ? 'Loading…' : 'Show more'}</button></p>}
    </>
  );
}
