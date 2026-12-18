'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CONTACT_EMAIL, DISCORD_URL } from '@/lib/site';
import { useSession } from './Session';
import { Picture, Thumb } from './ui';

export function Logo() {
  return <span className="logo"><span className="logo-mark"><Thumb size={18} /></span><span>Duel<em>io</em></span></span>;
}

export function Nav() {
  const { ready, me } = useSession();
  const path = usePathname();
  const link = (href: string, text: string) => <Link href={href} aria-current={path === href || path.startsWith(`${href}/`) ? 'page' : undefined}>{text}</Link>;
  return (
    <header className="nav">
      <div className="wrap nav-in">
        <Link href="/" aria-label="Duelio home"><Logo /></Link>
        <form className="search" action="/browse" role="search">
          <input name="q" type="search" placeholder="Search anything to rate" aria-label="Search" maxLength={100} />
          <button className="btn small">Go</button>
        </form>
        <nav aria-label="Main">
          {link('/browse', 'Browse')}
          {link('/lists', 'Lists')}
          {link('/rate', 'Quick rate')}
          {link('/top', 'Top raters')}
          {(me?.role === 'staff' || me?.role === 'admin') && link('/admin', 'Staff')}
        </nav>
        <div className="nav-me">
          {!ready ? null : me ? (
            <>
              <Link href={`/u/${me.username}`} className="me" title="My ratings">
                <Picture src={me.avatar} name={me.displayName} className="avatar" />
                <span><b>My ratings</b><small>{me.points.toLocaleString('en-US')} pts</small></span>
              </Link>
              <Link href="/settings" className="link muted">Settings</Link>
            </>
          ) : (
            <><Link href="/login" className="link">Sign in</Link><Link href="/login?mode=signup" className="btn small">Join free</Link></>
          )}
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="foot">
      <div className="wrap foot-in">
        <div><Logo /><p>Rate anything. See where everyone lands.</p></div>
        <div><h4>Rate</h4><Link href="/browse">Browse</Link><Link href="/lists">Lists</Link><Link href="/rate">Quick rate</Link><Link href="/top">Top raters</Link></div>
        <div><h4>Connect</h4><Link href="/contact">Contact</Link><a href={DISCORD_URL} target="_blank" rel="noopener noreferrer">Discord</a>{CONTACT_EMAIL && <a href={`mailto:${CONTACT_EMAIL}`}>Email</a>}</div>
        <div><h4>Legal</h4><Link href="/guidelines">Guidelines</Link><Link href="/terms">Terms</Link><Link href="/privacy">Privacy</Link></div>
      </div>
      <p className="wrap copy">© {new Date().getFullYear()} Duelio. Descriptions and photos come from Wikipedia and Wikimedia Commons under their own licences.</p>
    </footer>
  );
}
