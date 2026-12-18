'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { approval } from '@/lib/levels';
import type { Item } from '@/lib/types';
import { useSession } from './Session';

export function Thumb({ down, size = 24 }: { down?: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={down ? { transform: 'rotate(180deg)' } : undefined}>
      <path d="M7 10v11H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h3Zm0 0 4-7a2.4 2.4 0 0 1 2.6 2.9L13 9h5.6a2 2 0 0 1 2 2.4l-1.4 7a2 2 0 0 1-2 1.6H7" />
    </svg>
  );
}

export function ThumbButton({ item, value, onRated, big }: { item: Item; value: 1 | -1; onRated: (i: Item) => void; big?: boolean }) {
  const { rate } = useSession();
  return (
    <button type="button" className={`thumb ${value === 1 ? 'up' : 'down'}${big ? ' big' : ''}`} aria-pressed={item.mine === value}
      aria-label={`Thumbs ${value === 1 ? 'up' : 'down'} for ${item.name}`}
      onClick={async () => { const next = await rate(item, value); if (next) onRated(next); }}>
      <Thumb down={value === -1} size={big ? 34 : 22} />
    </button>
  );
}

/** A photo, or a coloured initial when there is no free picture. */
export function Picture({ src, name, className = '' }: { src: string; name: string; className?: string }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [src]);
  if (!src || broken) {
    const hue = Array.from(name).reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
    return <span className={`pic pic-letter ${className}`} style={{ background: `hsl(${hue} 70% 88%)`, color: `hsl(${hue} 55% 28%)` }} role="img" aria-label={name}>{Array.from(name)[0]?.toUpperCase()}</span>;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={`pic ${className}`} src={src} alt={name} loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />;
}

export function Score({ up, down }: { up: number; down: number }) {
  const pct = approval(up, down);
  return (
    <div className="score">
      <div className="bar" data-empty={pct === null}><i style={{ width: `${pct ?? 0}%` }} /></div>
      <span>{pct === null ? 'No ratings yet' : `${pct}% approval · ${(up + down).toLocaleString('en-US')} ${up + down === 1 ? 'rating' : 'ratings'}`}</span>
    </div>
  );
}

export function ItemCard({ item, onRated }: { item: Item; onRated: (i: Item) => void }) {
  return (
    <article className="card item">
      <div className="item-top">
        <ThumbButton item={item} value={-1} onRated={onRated} />
        <Link href={`/t/${item.slug}`} tabIndex={-1} aria-hidden="true"><Picture src={item.image} name={item.name} /></Link>
        <ThumbButton item={item} value={1} onRated={onRated} />
      </div>
      <h3><Link href={`/t/${item.slug}`}>{item.name}</Link></h3>
      <p className="muted clamp">{item.description}</p>
      <div className="tags">{item.categories.map((c) => <Link key={c.slug} className="tag" href={`/browse?category=${c.slug}`}>{c.name}</Link>)}</div>
      <Score up={item.up} down={item.down} />
    </article>
  );
}

/** Server-rendered cards that then pick up the viewer's own thumbs. */
export function ItemGrid({ initial }: { initial: Item[] }) {
  const { withMine } = useSession();
  const [items, setItems] = useState(initial);
  useEffect(() => { let on = true; void withMine(initial).then((x) => on && setItems(x)); return () => { on = false; }; }, [initial, withMine]);
  return <div className="grid">{items.map((i) => <ItemCard key={i.id} item={i} onRated={(n) => setItems((all) => all.map((x) => (x.id === n.id ? n : x)))} />)}</div>;
}

export function ReportButton({ item, username, label = 'Report' }: { item?: string; username?: string; label?: string }) {
  const { requireAccount, say } = useSession();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  async function send(e: React.FormEvent) {
    e.preventDefault();
    const { call } = await import('@/lib/client');
    try { await call('report', { item, username, reason }); setOpen(false); setReason(''); say('Thanks. Staff will look at it.'); }
    catch (err) { say((err as Error).message); }
  }
  if (!open) return <button type="button" className="link muted" onClick={() => requireAccount() && setOpen(true)}>{label}</button>;
  return (
    <form className="row" onSubmit={send}>
      <input className="input" autoFocus required minLength={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="What is wrong?" aria-label="Reason for report" />
      <button className="btn small">Send</button>
      <button type="button" className="link muted" onClick={() => setOpen(false)}>Cancel</button>
    </form>
  );
}
