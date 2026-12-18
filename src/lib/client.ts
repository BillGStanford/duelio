'use client';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
let shared: SupabaseClient | null = null;
/** Used only for sign-in. All data goes through our own API. */
export function auth() {
  if (!url || !key) return null;
  if (!shared) shared = createClient(url, key);
  return shared.auth;
}

export async function call<T = unknown>(action: string, body: object = {}): Promise<T> {
  const session = (await auth()?.getSession())?.data.session;
  const res = await fetch(`/api/do/${action}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(session ? { authorization: `Bearer ${session.access_token}` } : {}) },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || 'Something went wrong. Try again.');
  return json.data as T;
}

/** Only allow redirects back into this site. */
export const safeNext = (v: string | null) => (v && /^\/(?![/\\])[^\\]*$/.test(v) ? v : '/');
