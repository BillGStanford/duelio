import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import Listing from '@/components/Listing';
import { rpc } from '@/lib/server/db';
import type { ItemDetail, Take } from '@/lib/types';

export const dynamic = 'force-dynamic';
type Props = { params: { slug: string } };
const get = cache((slug: string) => rpc<ItemDetail | null>('api_item', { p_slug: slug, p_viewer: null }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = await get(params.slug).catch(() => null);
  if (!item) return { title: 'Not found' };
  return {
    title: `Rate ${item.name}`,
    description: `Thumbs up or thumbs down? ${item.description}`.slice(0, 160),
    alternates: { canonical: `/t/${item.slug}` },
  };
}

export default async function ListingPage({ params }: Props) {
  const item = await get(params.slug);
  if (!item) notFound();
  const takes = await rpc<Take[]>('api_takes', { p_slug: item.slug, p_offset: 0 });
  return <div className="wrap page narrow"><Listing key={item.id} initial={item} initialTakes={takes} /></div>;
}
