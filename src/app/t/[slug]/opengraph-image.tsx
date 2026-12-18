import { rpc } from '@/lib/server/db';
import { approval } from '@/lib/levels';
import type { ItemDetail } from '@/lib/types';
import { card, OG_SIZE } from '@/lib/server/og';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default async function Image({ params }: { params: { slug: string } }) {
  const item = await rpc<ItemDetail | null>('api_item', { p_slug: params.slug, p_viewer: null }).catch(() => null);
  const pct = item && approval(item.up, item.down);
  return card(item?.name ?? 'Duelio', pct === null || pct === undefined ? 'Thumbs up or thumbs down?' : `${pct}% approval. What do you say?`);
}
