'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { call } from '@/lib/client';
import type { ItemDetail, Take } from '@/lib/types';
import { useSession } from './Session';
import { Picture, ReportButton, Score, Thumb, ThumbButton } from './ui';

export default function Listing({ initial, initialTakes }: { initial: ItemDetail; initialTakes: Take[] }) {
  const { ready, me, say } = useSession();
  const [item, setItem] = useState(initial);
  const [takes, setTakes] = useState(initialTakes);
  const [draft, setDraft] = useState('');
  const [more, setMore] = useState(initialTakes.length === 20);
  useEffect(() => {
    if (!ready) return;
    void call<ItemDetail | null>('item', { slug: initial.slug }).then((x) => { if (x) { setItem(x); setDraft(x.myTake); } }).catch(() => {});
  }, [ready, me?.username, initial.slug]);
  const reload = async () => { const t = await call<Take[]>('takes', { slug: item.slug }); setTakes(t); setMore(t.length === 20); };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    try {
      await call('take', { item: item.id, take: draft });
      setItem({ ...item, myTake: draft.trim() });
      await reload();
      say(draft.trim() ? 'Your take is posted.' : 'Your take was removed.');
    } catch (err) { say((err as Error).message); }
  }
  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: `Rate ${item.name} on Duelio`, url });
      else { await navigator.clipboard.writeText(url); say('Link copied.'); }
    } catch { /* closing the share sheet is not an error */ }
  }
  const rated = (n: ItemDetail | typeof item) => {
    setItem((old) => ({ ...old, ...n, myTake: n.mine ? old.myTake : '' }));
    if (!n.mine) setDraft('');
    void reload().catch(() => {});
  };

  return (
    <>
      <section className="card listing">
        <Picture src={item.image} name={item.name} />
        <div>
          <div className="tags">{item.categories.map((c) => <Link key={c.slug} className="tag" href={`/browse?category=${c.slug}`}>{c.name}</Link>)}</div>
          <h1>{item.name}</h1>
          <p className="muted">{item.description}</p>
          {item.rank && item.rankIn && <p><Link className="rank-pill" href={`/lists/${item.rankIn.slug}`}>#{item.rank} in {item.rankIn.name}</Link></p>}
          <div className="row">
            <ThumbButton item={item} value={1} onRated={(n) => rated({ ...item, ...n })} big />
            <ThumbButton item={item} value={-1} onRated={(n) => rated({ ...item, ...n })} big />
            <button type="button" className="btn ghost small" onClick={share}>Share</button>
          </div>
          <Score up={item.up} down={item.down} />
          <p className="muted small-text">👍 {item.up.toLocaleString('en-US')} · 👎 {item.down.toLocaleString('en-US')}{item.sourceUrl && <> · <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer">Wikipedia ↗</a></>}</p>
          <ReportButton item={item.id} label="Report this listing" />
        </div>
      </section>

      <section className="takes">
        <h2>Takes</h2>
        {item.mine ? (
          <form className="card take-form" onSubmit={save}>
            <label htmlFor="take">Why {item.mine === 1 ? 'thumbs up' : 'thumbs down'}?</label>
            <textarea id="take" className="input" rows={3} maxLength={500} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Say it in a few lines" />
            <div className="row between"><span className="muted small-text">{draft.length}/500</span><button className="btn small" disabled={draft.trim() === item.myTake}>{item.myTake ? 'Update take' : 'Post take'}</button></div>
          </form>
        ) : <p className="muted">Give it a thumb to add your take.</p>}
        {takes.length === 0 && <p className="card empty">No takes yet.</p>}
        {takes.map((t) => (
          <article className="card take" key={t.username}>
            <Picture src={t.avatar} name={t.displayName} className="avatar" />
            <div>
              <p><Link href={`/u/${t.username}`}><b>{t.displayName}</b></Link> <span className={`verdict ${t.value === 1 ? 'up' : 'down'}`}><Thumb down={t.value === -1} size={14} /></span> <span className="muted small-text">{t.at.slice(0, 10)}</span></p>
              <p className="take-text">{t.take}</p>
              {me?.username !== t.username && <ReportButton item={item.id} username={t.username} />}
            </div>
          </article>
        ))}
        {more && <p className="center"><button type="button" className="btn ghost" onClick={async () => { const t = await call<Take[]>('takes', { slug: item.slug, offset: takes.length }); setTakes([...takes, ...t]); setMore(t.length === 20); }}>More takes</button></p>}
      </section>
    </>
  );
}
