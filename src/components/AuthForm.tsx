'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { auth, safeNext } from '@/lib/client';
import { useSession } from './Session';

export default function AuthForm() {
  const params = useSearchParams();
  const router = useRouter();
  const { me } = useSession();
  const next = safeNext(params.get('next'));
  const [mode, setMode] = useState<'in' | 'up' | 'forgot'>(params.get('mode') === 'signup' ? 'up' : 'in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const a = auth();
    if (!a) return setNote({ text: 'Accounts are not set up on this site yet.', bad: true });
    setBusy(true); setNote(null);
    const res = mode === 'up'
      ? await a.signUp({ email, password, options: { data: { display_name: name.trim() }, emailRedirectTo: `${window.location.origin}/login` } })
      : mode === 'in' ? await a.signInWithPassword({ email, password })
      : await a.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset` });
    setBusy(false);
    if (res.error) return setNote({ text: /invalid login/i.test(res.error.message) ? 'That email and password do not match.' : res.error.message, bad: true });
    if (mode === 'forgot') return setNote({ text: 'If that email has an account, a reset link is on its way.' });
    if (mode === 'up' && !(res.data as { session?: unknown }).session) { setMode('in'); return setNote({ text: 'Check your email to confirm your account, then sign in.' }); }
    router.push(next);
  }

  if (me) return (
    <div className="card auth">
      <h1>You are signed in</h1>
      <p><Link className="btn" href={`/u/${me.username}`}>My ratings</Link></p>
      <p><button type="button" className="link muted" onClick={() => auth()?.signOut()}>Sign out</button></p>
    </div>
  );
  return (
    <div className="card auth">
      <h1>{mode === 'up' ? <><mark>Join</mark> Duelio</> : mode === 'in' ? <><mark>Welcome</mark> back</> : <><mark>Reset</mark> password</>}</h1>
      <p className="muted">{mode === 'up' ? 'Free. Your ratings are saved and each one earns a point.' : mode === 'in' ? 'Sign in to rate and see your history.' : 'We will email you a link.'}</p>
      <form onSubmit={submit}>
        {mode === 'up' && <label>Name<input className="input" required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} autoComplete="nickname" /></label>}
        <label>Email<input className="input" required type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
        {mode !== 'forgot' && <label>Password<input className="input" required type="password" minLength={mode === 'up' ? 8 : undefined} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'up' ? 'new-password' : 'current-password'} /></label>}
        {note && <p className={`note${note.bad ? ' error' : ''}`} role="alert">{note.text}</p>}
        <button className="btn" disabled={busy}>{busy ? 'One moment…' : mode === 'up' ? 'Create account' : mode === 'in' ? 'Sign in' : 'Send link'}</button>
      </form>
      {mode === 'up' && <p className="muted small-text">By joining you agree to the <Link href="/terms">Terms</Link> and <Link href="/guidelines">Guidelines</Link>.</p>}
      <div className="row between">
        <button type="button" className="link" onClick={() => { setMode(mode === 'up' ? 'in' : 'up'); setNote(null); }}>{mode === 'up' ? 'I already have an account' : 'Create an account'}</button>
        {mode === 'in' && <button type="button" className="link muted" onClick={() => { setMode('forgot'); setNote(null); }}>Forgot password?</button>}
      </div>
    </div>
  );
}
