import type { Metadata } from 'next';
import Link from 'next/link';
import { Picture } from '@/components/ui';
import { levelFor, LEVELS } from '@/lib/levels';
import { safeRpc } from '@/lib/server/db';
import type { Rater } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Top raters', alternates: { canonical: '/top' } };

export default async function Top() {
  const raters = await safeRpc<Rater[]>('api_top_raters', {}, []);
  return (
    <div className="wrap page narrow">
      <h1><mark>Top</mark> raters</h1>
      <p className="lead">Rate, earn points, get promoted. One rating is one point.</p>
      <div className="tags">{LEVELS.map((l) => <span className="tag" key={l.name}>{l.name} · {l.min}+</span>)}</div>
      {raters.length === 0 && <p className="card empty">Nobody has points yet. Be the first.</p>}
      <ol className="standings">
        {raters.map((r, n) => (
          <li key={r.username}>
            <Link className="card" href={`/u/${r.username}`}>
              <b className="place">{n + 1}</b>
              <Picture src={r.avatar} name={r.displayName} className="avatar" />
              <span className="grow"><b>{r.displayName}</b><small className="muted">{levelFor(r.points).name}</small></span>
              <b>{r.points.toLocaleString('en-US')} pts</b>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
