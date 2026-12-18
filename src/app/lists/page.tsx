import type { Metadata } from 'next';
import Link from 'next/link';
import { safeRpc } from '@/lib/server/db';
import type { Category } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Ranked lists', alternates: { canonical: '/lists' } };

export default async function Lists() {
  const categories = (await safeRpc<Category[]>('api_categories', {}, [])).filter((c) => c.count > 0);
  return (
    <div className="wrap page">
      <h1><mark>Ranked</mark> lists</h1>
      <p className="lead">The standings in each category, decided by everyone’s thumbs.</p>
      {categories.length === 0 && <p className="card empty">No lists yet.</p>}
      <div className="grid">
        {categories.map((c) => (
          <Link className="card list-card" key={c.slug} href={`/lists/${c.slug}`}><span>{c.emoji}</span><h3>{c.name}</h3><p className="muted">{c.count} ranked</p></Link>
        ))}
      </div>
    </div>
  );
}
