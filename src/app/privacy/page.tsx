import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Privacy' };
export default function Privacy() {
  return (
    <div className="wrap page narrow prose">
      <h1><mark>Privacy</mark> policy</h1>
      <h2>What we store</h2>
      <ul>
        <li>Your email and password (the password is handled by our sign-in provider, Supabase, and is never readable by us).</li>
        <li>Your name, username, bio and pictures, if you add them.</li>
        <li>Your ratings, takes, duel picks, points and any reports you send.</li>
      </ul>
      <h2>What others can see</h2>
      <p>Your profile, pictures, ratings and takes are public. Your email is not shown.</p>
      <h2>Cookies and other services</h2>
      <p>Your sign-in is kept in your browser’s storage. We use Google Analytics to count visits and Google AdSense for ads; both may set cookies. See Google’s policy for how to limit them. Listing photos load from Wikimedia’s servers.</p>
      <h2>Your choices</h2>
      <p>Edit your profile in Settings, or delete your account there, which removes your ratings and takes. For anything else, use <Link href="/contact">Contact</Link>.</p>
    </div>
  );
}
