'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { auth, call } from '@/lib/client';
import type { Me } from '@/lib/types';
import { useSession } from './Session';
import { Picture } from './ui';

/** Shrinks a chosen photo in the browser before it is saved. */
async function shrink(file: File, width: number, height: number) {
  const img = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const scale = Math.max(width / img.width, height / img.height);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, (width - img.width * scale) / 2, (height - img.height * scale) / 2, img.width * scale, img.height * scale);
  return canvas.toDataURL('image/jpeg', 0.8);
}

export default function Settings() {
  const { ready, me, setMe, say } = useSession();
  const router = useRouter();
  const [form, setForm] = useState<Pick<Me, 'displayName' | 'username' | 'bio' | 'avatar' | 'banner'> | null>(null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  useEffect(() => { if (me) setForm({ displayName: me.displayName, username: me.username, bio: me.bio, avatar: me.avatar, banner: me.banner }); }, [me?.username]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!ready) return <p className="card empty">Loading…</p>;
  if (!me || !form) return <p className="card empty"><Link href="/login?next=/settings">Sign in</Link> to edit your account.</p>;
  const set = (patch: Partial<NonNullable<typeof form>>) => setForm((f) => (f ? { ...f, ...patch } : f));
  const picture = async (e: React.ChangeEvent<HTMLInputElement>, key: 'avatar' | 'banner') => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try { set({ [key]: await shrink(file, key === 'avatar' ? 128 : 960, key === 'avatar' ? 128 : 130) }); }
    catch { say('That file is not a picture we can read.'); }
  };
  async function save(e: React.FormEvent) {
    e.preventDefault();
    try { setMe(await call<Me>('updateProfile', { patch: form })); say('Saved.'); }
    catch (err) { say((err as Error).message); }
  }

  return (
    <>
      <form className="card stack" onSubmit={save}>
        <div className="row"><Picture src={form.avatar} name={form.displayName || '?'} className="avatar xl" />
          <label className="btn ghost small">Change picture<input type="file" accept="image/*" hidden onChange={(e) => picture(e, 'avatar')} /></label>
          {form.avatar && <button type="button" className="link muted" onClick={() => set({ avatar: '' })}>Remove</button>}
        </div>
        <div className="banner preview" style={form.banner ? { backgroundImage: `url(${form.banner})` } : undefined} />
        <div className="row"><label className="btn ghost small">Upload banner<input type="file" accept="image/*" hidden onChange={(e) => picture(e, 'banner')} /></label>
          {form.banner && <button type="button" className="link muted" onClick={() => set({ banner: '' })}>Remove</button>}
        </div>
        <label>Name<input className="input" required maxLength={40} value={form.displayName} onChange={(e) => set({ displayName: e.target.value })} /></label>
        <label>Username<input className="input" required pattern="[a-z0-9_]{3,24}" title="3 to 24 lowercase letters, numbers or underscores" value={form.username} onChange={(e) => set({ username: e.target.value.toLowerCase() })} /></label>
        <label>Bio<textarea className="input" rows={3} maxLength={300} value={form.bio} onChange={(e) => set({ bio: e.target.value })} /></label>
        <button className="btn">Save changes</button>
      </form>
      <form className="card stack" onSubmit={async (e) => {
        e.preventDefault();
        const res = await auth()!.updateUser({ password });
        say(res.error ? res.error.message : 'Password changed.'); if (!res.error) setPassword('');
      }}>
        <h2>Password</h2>
        <label>New password<input className="input" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" /></label>
        <button className="btn ghost">Change password</button>
      </form>
      <div className="card stack">
        <h2>Sign out</h2>
        <button type="button" className="btn ghost" onClick={async () => { await auth()?.signOut(); router.push('/'); }}>Sign out</button>
      </div>
      <form className="card stack danger" onSubmit={async (e) => {
        e.preventDefault();
        try { await call('deleteAccount', { confirm }); await auth()?.signOut({ scope: 'local' }); router.push('/'); say('Your account was deleted.'); }
        catch (err) { say((err as Error).message); }
      }}>
        <h2>Delete account</h2>
        <p className="muted">Removes your profile, ratings and takes for good.</p>
        <label>Type DELETE to confirm<input className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></label>
        <button className="btn warn" disabled={confirm !== 'DELETE'}>Delete my account</button>
      </form>
    </>
  );
}
