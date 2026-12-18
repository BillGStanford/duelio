import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Terms' };
export default function Terms() {
  return (
    <div className="wrap page narrow prose">
      <h1><mark>Terms</mark> of use</h1>
      <p>By using Duelio you agree to these terms and the <Link href="/guidelines">community guidelines</Link>.</p>
      <h2>Your account</h2>
      <p>You are responsible for your account and password. You must be at least 13, or older if your country requires it. You can delete your account in Settings at any time.</p>
      <h2>Your content</h2>
      <p>Your takes, pictures and profile stay yours. You give Duelio permission to show them on the site and in link previews. We may remove content or suspend accounts that break the guidelines.</p>
      <h2>Ratings</h2>
      <p>Scores show what Duelio users tapped. They are not a scientific poll and are not endorsements by Duelio. A listing does not mean the person or company listed takes part in or approves of Duelio. To ask for a listing to be removed, use <Link href="/contact">Contact</Link>.</p>
      <h2>Wikipedia material</h2>
      <p>Descriptions come from Wikipedia (CC BY-SA) and photos from Wikimedia Commons under each file’s own licence.</p>
      <h2>No warranty</h2>
      <p>Duelio is provided as is. To the extent the law allows, we are not liable for losses from using it. We may change these terms, and continued use means you accept the changes.</p>
    </div>
  );
}
