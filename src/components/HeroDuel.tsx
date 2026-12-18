'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { call } from '@/lib/client';
import type { Duel, Item } from '@/lib/types';
import { useSession } from './Session';
import { Picture, ThumbButton } from './ui';

export default function HeroDuel({ initial }: { initial: Duel | null }) {
  const { ready, me, requireAccount, say } = useSession();
  const [duel, setDuel] = useState(initial);
  const [left, setLeft] = useState('');
  const load = useCallback(async () => { try { setDuel(await call<Duel | null>('duel')); } catch {} }, []);
  useEffect(() => { if (ready) void load(); }, [ready, me?.username, load]);
  useEffect(() => {
    if (!duel) return;
    let asked = 0;
    const tick = () => {
      const ms = Date.parse(duel.endsAt) - Date.now();
      if (ms <= 0) { setLeft('0:00'); if (Date.now() - asked > 15000) { asked = Date.now(); void load(); } return; }
      setLeft(`${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`);
    };
    tick();
    const t = window.setInterval(tick, 1000);
    return () => window.clearInterval(t);
  }, [duel, load]);

  if (!duel) return <p className="card empty">The first duel appears as soon as staff list two things in the same category.</p>;
  const total = duel.picksA + duel.picksB;
  const side = (item: Item, picks: number, key: 'a' | 'b') => {
    const pct = total ? Math.round((picks / total) * 100) : 0;
    const chosen = duel.picked === item.id;
    return (
      <article className={`card fighter ${key}${chosen ? ' chosen' : ''}`}>
        <Link href={`/t/${item.slug}`} aria-label={item.name}><Picture src={item.image} name={item.name} /></Link>
        <h2><Link href={`/t/${item.slug}`}>{item.name}</Link></h2>
        <p className="muted clamp">{item.description}</p>
        {duel.picked ? (
          <div className="split"><b>{pct}%</b><span>{picks.toLocaleString('en-US')} {picks === 1 ? 'pick' : 'picks'}{chosen ? ' · yours' : ''}</span><div className="bar"><i style={{ width: `${pct}%` }} /></div></div>
        ) : (
          <button type="button" className="btn pick" onClick={async () => {
            if (!requireAccount()) return;
            try { setDuel(await call<Duel>('duelPick', { hour: duel.hour, item: item.id })); }
            catch (e) { say((e as Error).message); void load(); }
          }}>Pick {item.name}</button>
        )}
        <div className="row center">
          {([-1, 1] as const).map((v) => <ThumbButton key={v} item={item} value={v} onRated={(n) => setDuel((d) => d && { ...d, [key]: n })} />)}
        </div>
      </article>
    );
  };
  return (
    <div>
      <div className="versus">{side(duel.a, duel.picksA, 'a')}<span className="vs">VS</span>{side(duel.b, duel.picksB, 'b')}</div>
      <p className="clock">New duel in <b>{left || '…'}</b></p>
    </div>
  );
}
