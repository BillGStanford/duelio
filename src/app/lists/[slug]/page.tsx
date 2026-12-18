import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Picture, Score } from '@/components/ui';
import { approval } from '@/lib/levels';
import { rpc } from '@/lib/server/db';
import type { Category, Item } from '@/lib/types';

export const dynamic = 'force-dynamic';
type Props = { params: { slug: string } };
const find = async (slug: string) => (await rpc<Category[]>('api_categories')).find((c) => c.slug === slug);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await find(params.slug).catch(() => undefined);
  return { title: c ? `Best ${c.name}, ranked` : 'List', alternates: { canonical: `/lists/${params.slug}` } };
}

export default async function RankedList({ params }: Props) {
  const category = await find(params.slug);
  if (!category) notFound();
  const { items } = await rpc<{ items: Item[] }>('api_items', { p_q: '', p_category: params.slug, p_sort: 'top', p_limit: 100, p_offset: 0, p_viewer: null });
  return (
    <div className="wrap page narrow">
      <p><Link href="/lists">← All lists</Link></p>
      <h1>{category.emoji} <mark>{category.name}</mark> ranked</h1>
      <p className="lead">Ordered by approval, weighted so a handful of ratings cannot top the table.</p>
      {items.length === 0 && <p className="card empty">Nothing listed here yet.</p>}
      <ol className="standings">
        {items.map((i, n) => (
          <li key={i.id}>
            <Link className="card" href={`/t/${i.slug}`}>
              <b className="place">{approval(i.up, i.down) === null ? '–' : n + 1}</b>
              <Picture src={i.image} name={i.name} className="small" />
              <span className="grow"><b>{i.name}</b><Score up={i.up} down={i.down} /></span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
