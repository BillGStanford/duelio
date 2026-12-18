import type { Metadata } from 'next';
import Browser from '@/components/Browser';
import { safeRpc } from '@/lib/server/db';
import type { Category, Item } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Browse things to rate', alternates: { canonical: '/browse' } };

export default async function Browse({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const one = (k: string) => String([searchParams[k]].flat()[0] ?? '').slice(0, 100);
  const q = one('q'), category = one('category');
  const sort = ['popular', 'top', 'divisive', 'new'].includes(one('sort')) ? one('sort') : 'popular';
  const [categories, initial] = await Promise.all([
    safeRpc<Category[]>('api_categories', {}, []),
    safeRpc('api_items', { p_q: q, p_category: category, p_sort: sort, p_limit: 24, p_offset: 0, p_viewer: null }, { total: 0, items: [] as Item[] }),
  ]);
  return (
    <div className="wrap page">
      <h1><mark>Find</mark> things to rate</h1>
      <Browser categories={categories} q={q} category={category} sort={sort} initial={initial} />
    </div>
  );
}
