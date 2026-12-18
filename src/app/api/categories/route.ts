import { NextResponse } from 'next/server';
import { safeRpc } from '@/lib/server/db';

export const dynamic = 'force-dynamic';
export async function GET() {
  return NextResponse.json(await safeRpc('api_categories', {}, []), { headers: { 'Cache-Control': 'no-store' } });
}
