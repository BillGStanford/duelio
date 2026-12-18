'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { call } from '@/lib/client';
import { STARTER } from '@/lib/starter';
import type { Category, Item } from '@/lib/types';
import { useSession } from './Session';
import { Picture } from './ui';

type Draft = { id?: string; name: string; description: string; image: string; sourceUrl: string; status: string; categories: string[] };
const EMPTY: Draft = { name: '', description: '', image: '', sourceUrl: '', status: 'live', categories: [] };
type Report = { id: string; reason: string; at: string; itemName: string | null; itemSlug: string | null; target: string | null; reporter: string; take: string | null };
type Member = { username: string; displayName: string; role: string; banned: boolean; points: number };
type Stats = { listings: number; members: number; ratings: number; ratingsToday: number; openReports: number };

export default function StaffDesk() {
  const { ready, me, say } = useSession();
  const staff = me?.role === 'staff' || me?.role === 'admin';
  const [tab, setTab] = useState('listings');
  const [stats, setStats] = useState<Stats | null>(null);
  const [cats, setCats] = useState<Category[]>([]);
  const loadTop = useCallback(async () => {
    setStats(await call<Stats>('staffStats'));
    setCats(await (await fetch('/api/categories', { cache: 'no-store' })).json());
  }, []);
  useEffect(() => { if (staff) void loadTop().catch((e) => say(e.message)); }, [staff, loadTop, say]);
  if (!ready) return <p className="card empty">Loading…</p>;
  if (!staff) return <p className="card empty">This page is for Duelio staff. {!me && <Link href="/login?next=/admin">Sign in</Link>}</p>;
  return (
    <>
      {stats && <div className="stats">{[['Listings', stats.listings], ['Members', stats.members], ['Ratings', stats.ratings], ['Rated today', stats.ratingsToday], ['Open reports', stats.openReports]].map(([l, v]) => <div className="card" key={l}><b>{v}</b><span className="muted">{l}</span></div>)}</div>}
      <div className="tabs" role="tablist">
        {['listings', 'categories', 'reports', 'members'].map((t) => <button type="button" role="tab" key={t} aria-selected={tab === t} onClick={() => setTab(t)}>{t[0].toUpperCase() + t.slice(1)}</button>)}
      </div>
      {tab === 'listings' && <Listings cats={cats} changed={loadTop} />}
      {tab === 'categories' && <Categories cats={cats} changed={loadTop} />}
      {tab === 'reports' && <Reports changed={loadTop} />}
      {tab === 'members' && <Members />}
    </>
  );
}

function CategoryPicks({ cats, value, onChange }: { cats: Category[]; value: string[]; onChange: (v: string[]) => void }) {
  return <div className="tags">{cats.map((c) => <button type="button" className="tag" key={c.slug} aria-pressed={value.includes(c.slug)} onClick={() => onChange(value.includes(c.slug) ? value.filter((x) => x !== c.slug) : [...value, c.slug])}>{c.emoji} {c.name}</button>)}</div>;
}

function Listings({ cats, changed }: { cats: Category[]; changed: () => Promise<void> }) {
  const { say } = useSession();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [search, setSearch] = useState('');
  const [found, setFound] = useState<{ title: string; description: string; thumbnail: string }[]>([]);
  const [q, setQ] = useState('');
  const [list, setList] = useState<{ total: number; items: Item[] }>({ total: 0, items: [] });
  const [offset, setOffset] = useState(0);
  const [bulk, setBulk] = useState('');
  const [bulkCats, setBulkCats] = useState<string[]>([]);
  const [progress, setProgress] = useState('');
  const [problems, setProblems] = useState<string[]>([]);
  const form = useRef<HTMLFormElement>(null);
  const request = useRef(0);
  const load = useCallback(async () => {
    const mine = ++request.current;
    const data = await call<{ total: number; items: Item[] }>('staffItems', { q, offset });
    if (mine === request.current) setList(data);
  }, [q, offset]);
  useEffect(() => { void load().catch((e) => say(e.message)); }, [load, say]);
  const done = async () => { await Promise.all([load(), changed()]); };
  const attempt = async (fn: () => Promise<unknown>) => { try { await fn(); } catch (e) { say((e as Error).message); } };

  async function importMany(jobs: { title: string; categories: string[] }[]) {
    const failed: string[] = [];
    setProblems([]);
    for (let i = 0; i < jobs.length; i++) {
      setProgress(`Adding ${i + 1} of ${jobs.length}: ${jobs[i].title}`);
      try { await call('staffImport', jobs[i]); }
      catch (e) { failed.push(`${jobs[i].title}: ${(e as Error).message}`); }
    }
    setProgress(''); setProblems(failed);
    say(`Added ${jobs.length - failed.length} of ${jobs.length}.`);
    await done();
  }

  return (
    <>
      <div className="card stack">
        <h2>Find on Wikipedia</h2>
        <form className="row" onSubmit={(e) => { e.preventDefault(); void attempt(async () => { const r = await call<typeof found>('staffWikiSearch', { q: search }); setFound(r); if (!r.length) say('No matches.'); }); }}>
          <input className="input grow" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Person, film, food, place…" aria-label="Search Wikipedia" />
          <button className="btn">Search</button>
        </form>
        {found.map((f) => (
          <button type="button" className="result" key={f.title} onClick={() => attempt(async () => {
            const d = await call<Omit<Draft, 'status' | 'categories'>>('staffWikiLookup', { title: f.title });
            setDraft((old) => ({ ...EMPTY, ...d, categories: old.categories })); setFound([]);
            form.current?.scrollIntoView({ behavior: 'smooth' });
          })}>
            <Picture src={f.thumbnail} name={f.title} className="small" /><span><b>{f.title}</b><small className="muted">{f.description}</small></span>
          </button>
        ))}
      </div>

      <form ref={form} className="card stack" onSubmit={(e) => { e.preventDefault(); void attempt(async () => { await call('staffSaveItem', { item: draft }); setDraft(EMPTY); say('Listing saved.'); await done(); }); }}>
        <h2>{draft.id ? `Edit ${draft.name}` : 'New listing'}</h2>
        <label>Name<input className="input" required maxLength={100} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></label>
        <label>Description<textarea className="input" rows={2} maxLength={500} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></label>
        <label>Picture link (https)<input className="input" type="url" value={draft.image} onChange={(e) => setDraft({ ...draft, image: e.target.value })} /></label>
        {draft.image && <Picture src={draft.image} name={draft.name || '?'} className="small" />}
        <label>Source link (https)<input className="input" type="url" value={draft.sourceUrl} onChange={(e) => setDraft({ ...draft, sourceUrl: e.target.value })} /></label>
        <CategoryPicks cats={cats} value={draft.categories} onChange={(categories) => setDraft({ ...draft, categories })} />
        <label>Visibility<select className="input" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })}><option value="live">Live</option><option value="hidden">Hidden</option></select></label>
        <div className="row"><button className="btn">{draft.id ? 'Save changes' : 'Publish'}</button>{(draft.id || draft.name) && <button type="button" className="link muted" onClick={() => setDraft(EMPTY)}>Clear</button>}</div>
      </form>

      <div className="card stack">
        <h2>Add many at once</h2>
        <label>One Wikipedia title per line<textarea className="input" rows={4} value={bulk} onChange={(e) => setBulk(e.target.value)} /></label>
        <CategoryPicks cats={cats} value={bulkCats} onChange={setBulkCats} />
        <div className="row">
          <button type="button" className="btn" disabled={!bulk.trim() || !!progress} onClick={() => importMany(bulk.split('\n').map((t) => t.trim()).filter(Boolean).map((title) => ({ title, categories: bulkCats })))}>Add all</button>
          <button type="button" className="btn ghost" disabled={!!progress} onClick={() => importMany(Object.entries(STARTER).flatMap(([c, titles]) => titles.map((title) => ({ title, categories: [c] }))))}>Add the 60-listing starter pack</button>
        </div>
        {progress && <p className="note" role="status">{progress}. Keep this page open.</p>}
        {problems.length > 0 && <ul className="note error">{problems.map((p) => <li key={p}>{p}</li>)}</ul>}
      </div>

      <div className="card stack">
        <h2>All listings ({list.total})</h2>
        <input className="input" type="search" value={q} onChange={(e) => { setQ(e.target.value); setOffset(0); }} placeholder="Search listings" aria-label="Search listings" />
        {list.items.map((i) => (
          <div className="admin-row" key={i.id}>
            <Picture src={i.image} name={i.name} className="small" />
            <span className="grow"><b>{i.name}</b><small className="muted">{i.categories.map((c) => c.name).join(', ') || 'No category'} · {i.up + i.down} ratings{i.status === 'hidden' ? ' · HIDDEN' : ''}</small></span>
            <button type="button" className="btn ghost small" onClick={() => { setDraft({ id: i.id, name: i.name, description: i.description, image: i.image, sourceUrl: i.sourceUrl, status: i.status, categories: i.categories.map((c) => c.slug) }); form.current?.scrollIntoView({ behavior: 'smooth' }); }}>Edit</button>
            <button type="button" className="link muted" onClick={() => { if (window.confirm(`Delete ${i.name} and all its ratings?`)) void attempt(async () => { await call('staffDeleteItem', { id: i.id }); await done(); }); }}>Delete</button>
          </div>
        ))}
        <div className="row center">
          <button type="button" className="btn ghost small" disabled={offset === 0} onClick={() => setOffset(offset - 30)}>← Newer</button>
          <button type="button" className="btn ghost small" disabled={offset + 30 >= list.total} onClick={() => setOffset(offset + 30)}>Older →</button>
        </div>
      </div>
    </>
  );
}

function Categories({ cats, changed }: { cats: Category[]; changed: () => Promise<void> }) {
  const { say } = useSession();
  const blank = { slug: '', name: '', emoji: '', position: 100 };
  const [draft, setDraft] = useState(blank);
  const run = async (action: string, body: object) => { try { await call(action, body); setDraft(blank); await changed(); } catch (e) { say((e as Error).message); } };
  return (
    <>
      <form className="card row" onSubmit={(e) => { e.preventDefault(); void run('staffSaveCategory', draft); }}>
        <input className="input emoji" value={draft.emoji} maxLength={8} placeholder="⭐" aria-label="Emoji" onChange={(e) => setDraft({ ...draft, emoji: e.target.value })} />
        <input className="input grow" required maxLength={40} value={draft.name} placeholder="Category name" aria-label="Name" onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
        <input className="input emoji" type="number" value={draft.position} aria-label="Order" onChange={(e) => setDraft({ ...draft, position: Number(e.target.value) })} />
        <button className="btn">{draft.slug ? 'Save' : 'Add'}</button>
        {draft.slug && <button type="button" className="link muted" onClick={() => setDraft(blank)}>Cancel</button>}
      </form>
      <div className="card stack">
        {cats.map((c) => (
          <div className="admin-row" key={c.slug}>
            <span>{c.emoji}</span><span className="grow"><b>{c.name}</b><small className="muted">{c.count} live listings</small></span>
            <button type="button" className="btn ghost small" onClick={() => setDraft({ slug: c.slug, name: c.name, emoji: c.emoji, position: c.position })}>Edit</button>
            <button type="button" className="link muted" onClick={() => window.confirm(`Delete the ${c.name} category? Listings stay.`) && run('staffDeleteCategory', { slug: c.slug })}>Delete</button>
          </div>
        ))}
      </div>
    </>
  );
}

function Reports({ changed }: { changed: () => Promise<void> }) {
  const { say } = useSession();
  const [reports, setReports] = useState<Report[] | null>(null);
  const load = useCallback(async () => setReports(await call<Report[]>('staffReports')), []);
  useEffect(() => { void load().catch((e) => say(e.message)); }, [load, say]);
  const resolve = async (id: string, remove: boolean) => { try { await call('staffResolve', { id, remove }); await Promise.all([load(), changed()]); } catch (e) { say((e as Error).message); } };
  if (!reports) return <p className="card empty">Loading…</p>;
  if (!reports.length) return <p className="card empty">No open reports.</p>;
  return (
    <>{reports.map((r) => (
      <div className="card stack" key={r.id}>
        <p><b>{r.target ? (r.itemName ? `Take by @${r.target} on ${r.itemName}` : `Profile of @${r.target}`) : `Listing: ${r.itemName}`}</b></p>
        {r.take && <p className="take-text">“{r.take}”</p>}
        <p className="muted">@{r.reporter} says: {r.reason}</p>
        <div className="row">
          <button type="button" className="btn warn small" onClick={() => resolve(r.id, true)}>{r.target ? (r.itemName ? 'Hide take' : 'Clear profile') : 'Hide listing'}</button>
          <button type="button" className="btn ghost small" onClick={() => resolve(r.id, false)}>Dismiss</button>
          {r.itemSlug && <Link href={`/t/${r.itemSlug}`}>View listing</Link>}
          {r.target && <Link href={`/u/${r.target}`}>View profile</Link>}
        </div>
      </div>
    ))}</>
  );
}

function Members() {
  const { me, say } = useSession();
  const [q, setQ] = useState('');
  const [members, setMembers] = useState<Member[]>([]);
  const request = useRef(0);
  const load = useCallback(async () => {
    const mine = ++request.current;
    const data = await call<Member[]>('staffMembers', { q });
    if (mine === request.current) setMembers(data);
  }, [q]);
  useEffect(() => { void load().catch((e) => say(e.message)); }, [load, say]);
  const run = async (action: string, body: object) => { try { await call(action, body); } catch (e) { say((e as Error).message); } await load(); };
  return (
    <div className="card stack">
      <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search members" aria-label="Search members" />
      {members.map((m) => (
        <div className="admin-row" key={m.username}>
          <span className="grow"><b><Link href={`/u/${m.username}`}>{m.displayName}</Link></b><small className="muted">@{m.username} · {m.points} pts{m.banned ? ' · BANNED' : ''}</small></span>
          {me?.role === 'admin' && m.username !== me.username
            ? <select className="input" value={m.role} aria-label={`Role of ${m.username}`} onChange={(e) => run('staffSetRole', { username: m.username, role: e.target.value })}><option value="member">Member</option><option value="staff">Staff</option><option value="admin">Admin</option></select>
            : <span className="tag">{m.role}</span>}
          {m.username !== me?.username && m.role !== 'admin' && <button type="button" className="link muted" onClick={() => window.confirm(m.banned ? `Unban @${m.username}?` : `Ban @${m.username} and remove all their ratings?`) && run('staffBan', { username: m.username, ban: !m.banned })}>{m.banned ? 'Unban' : 'Ban'}</button>}
        </div>
      ))}
    </div>
  );
}
