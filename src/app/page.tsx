import Link from 'next/link';
import HeroDuel from '@/components/HeroDuel';
import QuickRate from '@/components/QuickRate';
import { ItemGrid } from '@/components/ui';
import { safeRpc } from '@/lib/server/db';
import type { Category, Duel, Item } from '@/lib/types';

export const dynamic = 'force-dynamic';
type Page = { total: number; items: Item[] };
const list = (sort: string) => safeRpc<Page>('api_items', { p_q: '', p_category: '', p_sort: sort, p_limit: 6, p_offset: 0, p_viewer: null }, { total: 0, items: [] });

export default async function Home() {
  const [duel, categories, popular, divisive] = await Promise.all([
    safeRpc<Duel | null>('api_hour_duel', { p_viewer: null }, null),
    safeRpc<Category[]>('api_categories', {}, []),
    list('popular'), list('divisive'),
  ]);
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <h1><mark>This hour’s</mark> duel</h1>
          <p className="lead">Two contenders, picked at random. Choose one before the clock runs out.</p>
          <HeroDuel initial={duel} />
        </div>
      </section>

      <section className="wrap find">
        <h2><mark>Find things</mark> to rate</h2>
        <div className="cats">
          {categories.filter((c) => c.count > 0).map((c) => <Link key={c.slug} className="cat" href={`/browse?category=${c.slug}`}><span>{c.emoji}</span>{c.name}</Link>)}
          <Link className="cat more" href="/browse"><span>→</span>See all</Link>
        </div>
        <form className="search wide" action="/browse" role="search">
          <input name="q" type="search" placeholder="Search for something to rate…" aria-label="Search for something to rate" maxLength={100} />
          <button className="btn">Go</button>
        </form>
      </section>

      {popular.total > 0 && (
        <>
          <section className="wrap please">
            <h2><mark>Please</mark> rate</h2>
            <QuickRate categories={categories} compact />
          </section>
          <section className="wrap">
            <div className="row between"><h2>Most rated</h2><Link href="/browse">See all →</Link></div>
            <ItemGrid initial={popular.items} />
            <div className="row between"><h2>Splitting the room</h2><Link href="/browse?sort=divisive">See all →</Link></div>
            <ItemGrid initial={divisive.items} />
          </section>
        </>
      )}

      <section className="wrap what">
        <h2><mark>What is</mark> Duelio?</h2>
        <div className="three">
          <div className="card"><h3>👍 Rate anything</h3><p>One tap, thumbs up or down. Add a short take if you have something to say.</p></div>
          <div className="card"><h3>⚔️ Settle the duel</h3><p>Every hour two contenders from the same category face off. Pick yours and see the split.</p></div>
          <div className="card"><h3>🏆 Climb the ranks</h3><p>Each rating is a point. Level up from Newcomer to Oracle and see where you rank.</p></div>
        </div>
        <p className="center"><Link href="/rate" className="btn">Start rating</Link></p>
      </section>
    </>
  );
}
