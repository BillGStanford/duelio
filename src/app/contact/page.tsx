import type { Metadata } from 'next';
import { CONTACT_EMAIL, DISCORD_URL } from '@/lib/site';

export const metadata: Metadata = { title: 'Contact' };
export default function Contact() {
  return (
    <div className="wrap page narrow prose">
      <h1><mark>Contact</mark> us</h1>
      <p>Want something listed, changed or taken down? Found a bug?</p>
      {CONTACT_EMAIL && <p>Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>}
      <p><a className="btn" href={DISCORD_URL} target="_blank" rel="noopener noreferrer">Join the Discord</a></p>
      <p>To report a take, profile or listing, use the Report button next to it. It goes straight to staff.</p>
    </div>
  );
}
