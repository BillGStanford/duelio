'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { call } from '@/lib/client';
import { levelFor } from '@/lib/levels';
import type { Profile, ProfileRows } from '@/lib/types';
import { useSession } from './Session';
import { Picture, ReportButton, Thumb, ThumbButton } from './ui';

export default function ProfileView({ profile }: { profile: Profile }) {
  const { ready, me } = useSession();
  const own = me?.username === profile.username;
  const [tab, setTab] = useState<'ratings' | 'about'>('ratings');
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const [data, setData] = useState<ProfileRows | null>(null);
  const [error, setError] = useState('');
  const request = useRef(0);
  useEffect(() => {
    if (!ready) return;
    const mine = ++request.current;
    const t = window.setTimeout(() => {
      void call<ProfileRows>('profileRatings', { username: profile.username, filter, q, offset: page * 10 })
        .then((d) => { if (mine === request.current) { setData(d); setError(''); } })
        .catch((e) => mine === request.current && setError(e.message));
    }, 200);
    return () => window.clearTimeout(t);
  }, [ready, me?.username, profile.username, filter, q, page]);
  const points = own ? me!.points : profile.points;
  const level = levelFor(points);
  const pages = data ? Math.ceil(data.total / 10) : 0;

  return (
    <>
      <div className="banner" style={profile.banner ? { backgroundImage: `url(${profile.banner})` } : undefined} />
      <div className="wrap profile">
        <aside className="card who">
          <Picture src={profile.avatar} name={profile.displayName} className="avatar xl" />
          <h1>{profile.displayName}</h1>
          <p className="muted">@{profile.username}</p>
          <p><b>Level {level.number} · {level.name}</b></p>
          <div className="bar"><i style={{ width: `${Math.round(level.progress * 100)}%` }} /></div>
          <p className="muted small-text">{points.toLocaleString('en-US')} points{level.next ? ` · ${level.next.min - points} to ${level.next.name}` : ''}</p>
          {own ? <Link href="/settings" className="btn ghost small">Edit profile</Link> : <ReportButton username={profile.username} label="Report profile" />}
        </aside>
        <section>
          <div className="tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'ratings'} onClick={() => setTab('ratings')}>Ratings ({profile.up + profile.down})</button>
            <button type="button" role="tab" aria-selected={tab === 'about'} onClick={() => setTab('about')}>About</button>
          </div>
          {tab === 'about' ? (
            <div className="card about">
              <p>{profile.bio || 'No bio yet.'}</p>
              <dl>
                <dt>Joined</dt><dd>{profile.joined.slice(0, 10)}</dd>
                <dt>Thumbs up</dt><dd>{profile.up}</dd>
                <dt>Thumbs down</dt><dd>{profile.down}</dd>
                <dt>Rank by points</dt><dd>#{profile.rank}</dd>
              </dl>
            </div>
          ) : (
            <>
              <div className="filters">
                <select className="input" value={filter} aria-label="Show" onChange={(e) => { setFilter(e.target.value); setPage(0); }}>
                  <option value="all">All ratings</option><option value="up">Thumbs up</option><option value="down">Thumbs down</option>
                </select>
                <input className="input" type="search" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} placeholder="Search in ratings" aria-label="Search in ratings" />
              </div>
              {error && <p className="note error">{error}</p>}
              {!own && !!data?.rows.length && <p className="rate-too">Rate it too!</p>}
              {!data ? <p className="card empty">Loading…</p> : data.rows.length === 0 ? (
                <p className="card empty">No ratings here yet. {own && <Link href="/rate">Start rating</Link>}</p>
              ) : data.rows.map((r) => (
                <article className="card rating-row" key={r.item.id}>
                  <span className={`verdict big ${r.value === 1 ? 'up' : 'down'}`} aria-label={r.value === 1 ? 'Rated thumbs up' : 'Rated thumbs down'}><Thumb down={r.value === -1} /></span>
                  <Picture src={r.item.image} name={r.item.name} className="small" />
                  <div className="grow">
                    <h3><Link href={`/t/${r.item.slug}`}>{r.item.name}</Link></h3>
                    <p className="muted clamp">{r.item.description}</p>
                    {r.take && <p className="take-text">“{r.take}”</p>}
                    <p className="muted small-text">Rated on {r.at.slice(0, 10)}</p>
                  </div>
                  <div className="row">
                    {([1, -1] as const).map((v) => <ThumbButton key={v} item={r.item} value={v} onRated={(n) => setData((d) => d && {
                      ...d, rows: d.rows.map((x) => (x.item.id === n.id ? { ...x, item: n, value: own && n.mine ? n.mine : x.value } : x)).filter((x) => !(own && x.item.id === n.id && !n.mine)),
                    })} />)}
                  </div>
                </article>
              ))}
              {pages > 1 && (
                <div className="row center">
                  <button type="button" className="btn ghost small" disabled={page === 0} onClick={() => setPage(page - 1)}>←</button>
                  <span className="muted">Page {page + 1} of {pages}</span>
                  <button type="button" className="btn ghost small" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>→</button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </>
  );
}
