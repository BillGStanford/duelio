'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useSession } from '@/components/Session';
import { auth } from '@/lib/client';

export default function Reset() {
  const { ready, me, say } = useSession();
  const router = useRouter();
  const [password, setPassword] = useState('');
  return (
    <div className="wrap page">
      <div className="card auth">
        <h1><mark>New</mark> password</h1>
        {!ready ? <p>Checking your link…</p> : !me ? <p>This link has expired. Ask for a new one from the sign-in page.</p> : (
          <form onSubmit={async (e) => {
            e.preventDefault();
            const res = await auth()!.updateUser({ password });
            if (res.error) return say(res.error.message);
            say('Password changed.'); router.push('/');
          }}>
            <label>New password<input className="input" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" /></label>
            <button className="btn">Save</button>
          </form>
        )}
      </div>
    </div>
  );
}
