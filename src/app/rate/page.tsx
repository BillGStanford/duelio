import type { Metadata } from 'next';
import QuickRate from '@/components/QuickRate';
import { safeRpc } from '@/lib/server/db';
import type { Category } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Quick rating', alternates: { canonical: '/rate' } };

export default async function Rate({ searchParams }: { searchParams: { category?: string } }) {
  const categories = await safeRpc<Category[]>('api_categories', {}, []);
  return (
    <div className="wrap page narrow center">
      <h1><mark>Quick</mark> rating</h1>
      <QuickRate categories={categories} initialCategory={String(searchParams.category ?? '')} />
    </div>
  );
}
