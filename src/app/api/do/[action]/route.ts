import { NextResponse } from 'next/server';
import { admin, rpc, UserError } from '@/lib/server/db';
import { lookupWiki, searchWiki } from '@/lib/server/wiki';

export const dynamic = 'force-dynamic';

type Body = Record<string, any>;
type Ctx = { user: string | null; body: Body };
type Action = { auth?: boolean; limit?: [number, number]; run: (c: Ctx) => Promise<unknown> };

const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');
const int = (v: unknown) => (Number.isInteger(v) ? (v as number) : 0);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const id = (v: unknown) => {
  if (typeof v !== 'string' || !UUID.test(v)) throw new UserError('That request is not valid.');
  return v;
};
const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 200) : []);
/** Staff check for actions that never reach a staff_ database function. */
const staffOnly = (p_actor: string | null) => rpc('staff_stats', { p_actor });

const ACTIONS: Record<string, Action> = {
  // anyone
  items: { run: ({ user, body }) => rpc('api_items', { p_q: str(body.q, 100), p_category: str(body.category, 60), p_sort: str(body.sort, 20), p_limit: int(body.limit) || 24, p_offset: int(body.offset), p_viewer: user }) },
  next: { run: ({ user, body }) => rpc('api_next', { p_viewer: user, p_category: str(body.category, 60), p_skip: ids(body.skip) }) },
  duel: { run: ({ user }) => rpc('api_hour_duel', { p_viewer: user }) },
  takes: { run: ({ body }) => rpc('api_takes', { p_slug: str(body.slug, 100), p_offset: int(body.offset) }) },
  item: { run: ({ user, body }) => rpc('api_item', { p_slug: str(body.slug, 100), p_viewer: user }) },
  profileRatings: { run: ({ user, body }) => rpc('api_profile_ratings', { p_username: str(body.username, 30), p_filter: str(body.filter, 10), p_q: str(body.q, 100), p_offset: int(body.offset), p_viewer: user }) },

  // signed in
  me: { auth: true, run: ({ user }) => rpc('api_me', { p_user: user }) },
  mine: { auth: true, run: ({ user, body }) => rpc('api_mine', { p_user: user, p_ids: ids(body.ids) }) },
  rate: { auth: true, limit: [60, 60], run: ({ user, body }) => rpc('api_rate', { p_user: user, p_item: id(body.item), p_value: int(body.value) }) },
  take: { auth: true, limit: [10, 60], run: ({ user, body }) => rpc('api_take', { p_user: user, p_item: id(body.item), p_take: str(body.take, 500) }) },
  duelPick: { auth: true, limit: [20, 60], run: ({ user, body }) => rpc('api_duel_pick', { p_user: user, p_hour: int(body.hour), p_item: id(body.item) }) },
  report: { auth: true, limit: [5, 600], run: ({ user, body }) => rpc('api_report', { p_user: user, p_item: body.item ? id(body.item) : null, p_username: str(body.username, 30), p_reason: str(body.reason, 300) }) },
  updateProfile: { auth: true, limit: [10, 60], run: ({ user, body }) => rpc('api_update_profile', { p_user: user, p_patch: body.patch ?? {} }) },
  deleteAccount: {
    auth: true,
    run: async ({ user, body }) => {
      if (body.confirm !== 'DELETE') throw new UserError('Type DELETE to confirm.');
      const { error } = await admin().auth.admin.deleteUser(user!);
      if (error) throw new Error(error.message);
      return true;
    },
  },

  // staff (each database function checks the role again)
  staffStats: { auth: true, run: ({ user }) => rpc('staff_stats', { p_actor: user }) },
  staffItems: { auth: true, run: ({ user, body }) => rpc('staff_items', { p_actor: user, p_q: str(body.q, 100), p_offset: int(body.offset) }) },
  staffSaveItem: { auth: true, run: ({ user, body }) => rpc('staff_save_item', { p_actor: user, p: body.item ?? {} }) },
  staffDeleteItem: { auth: true, run: ({ user, body }) => rpc('staff_delete_item', { p_actor: user, p_id: id(body.id) }) },
  staffWikiSearch: { auth: true, run: async ({ user, body }) => { await staffOnly(user); return searchWiki(str(body.q, 100)); } },
  staffWikiLookup: { auth: true, run: async ({ user, body }) => { await staffOnly(user); return lookupWiki(str(body.title, 150)); } },
  staffImport: {
    auth: true,
    run: async ({ user, body }) => {
      await staffOnly(user);
      const found = await lookupWiki(str(body.title, 150));
      return rpc('staff_save_item', { p_actor: user, p: { ...found, categories: ids(body.categories) } });
    },
  },
  staffSaveCategory: { auth: true, run: ({ user, body }) => rpc('staff_save_category', { p_actor: user, p_slug: str(body.slug, 60), p_name: str(body.name, 40), p_emoji: str(body.emoji, 8), p_position: int(body.position) || 100 }) },
  staffDeleteCategory: { auth: true, run: ({ user, body }) => rpc('staff_delete_category', { p_actor: user, p_slug: str(body.slug, 60) }) },
  staffReports: { auth: true, run: ({ user }) => rpc('staff_reports', { p_actor: user }) },
  staffResolve: { auth: true, run: ({ user, body }) => rpc('staff_resolve', { p_actor: user, p_report: id(body.id), p_remove: body.remove === true }) },
  staffMembers: { auth: true, run: ({ user, body }) => rpc('staff_members', { p_actor: user, p_q: str(body.q, 100) }) },
  staffSetRole: { auth: true, run: ({ user, body }) => rpc('staff_set_role', { p_actor: user, p_username: str(body.username, 30), p_role: str(body.role, 10) }) },
  staffBan: { auth: true, run: ({ user, body }) => rpc('staff_ban', { p_actor: user, p_username: str(body.username, 30), p_ban: body.ban === true }) },
};

async function userId(req: Request): Promise<string | null> {
  const token = req.headers.get('authorization')?.replace(/^Bearer /, '');
  if (!token) return null;
  const { data } = await admin().auth.getUser(token);
  return data.user?.id ?? null;
}

const reply = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

// Requests are authorised by a Bearer token, not a cookie, so another site cannot send them for you.
export async function POST(req: Request, { params }: { params: { action: string } }) {
  const action = Object.prototype.hasOwnProperty.call(ACTIONS, params.action) ? ACTIONS[params.action] : null;
  if (!action) return reply({ error: 'Not found.' }, 404);
  try {
    const text = await req.text();
    if (text.length > 320_000) throw new UserError('That is too large.', 413);
    let body: Body;
    try { body = JSON.parse(text || '{}') || {}; } catch { throw new UserError('That request is not valid.'); }
    const user = await userId(req);
    if (action.auth && !user) throw new UserError('Sign in to do that.', 401);
    if (action.limit) {
      const ok = await rpc<boolean>('api_hit', { p_key: `${params.action}:${user}`, p_limit: action.limit[0], p_seconds: action.limit[1] });
      if (!ok) throw new UserError('Slow down a little and try again in a minute.', 429);
    }
    return reply({ data: await action.run({ user, body }) });
  } catch (e) {
    if (e instanceof UserError) return reply({ error: e.message }, e.status);
    console.error(`[duelio] ${params.action}`, e);
    return reply({ error: 'Something went wrong. Try again.' }, 500);
  }
}
