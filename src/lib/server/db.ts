import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/** An error whose message is safe to show to the visitor. */
export class UserError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

let shared: SupabaseClient | null = null;
/** Server only: the service role key never reaches the browser. */
export function admin(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new UserError('Duelio is not connected to its database yet.', 503);
  if (!shared) {
    shared = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      // Next caches fetches by default; ratings must always be live.
      global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
    });
  }
  return shared;
}

export async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await admin().rpc(fn, args);
  if (error) {
    const at = error.message.indexOf('DUELIO:');
    if (at >= 0) throw new UserError(error.message.slice(at + 7), error.message.includes('Staff only') ? 403 : 400);
    console.error(`[duelio] ${fn}:`, error.message);
    throw new Error('Database error');
  }
  return data as T;
}

/** For public pages: show an empty state instead of crashing when the database is unreachable. */
export async function safeRpc<T>(fn: string, args: Record<string, unknown>, fallback: T): Promise<T> {
  try { return ((await rpc<T>(fn, args)) ?? fallback); } catch { return fallback; }
}
