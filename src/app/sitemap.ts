import type { MetadataRoute } from 'next';
import { safeRpc } from '@/lib/server/db';
import { SITE_URL } from '@/lib/site';
import type { Category, Item } from '@/lib/types';

export const dynamic = 'force-dynamic';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const categories = await safeRpc<Category[]>('api_categories', {}, []);
  const items: Item[] = [];
  for (let offset = 0; offset < 5000; offset += 100) {
    const page = await safeRpc('api_items', { p_q: '', p_category: '', p_sort: 'new', p_limit: 100, p_offset: offset, p_viewer: null }, { total: 0, items: [] as Item[] });
    items.push(...page.items);
    if (page.items.length < 100) break;
  }
  return ['', '/browse', '/lists', '/rate', '/top', ...categories.map((c) => `/lists/${c.slug}`), ...items.map((i) => `/t/${i.slug}`)].map((p) => ({ url: `${SITE_URL}${p}` }));
}
