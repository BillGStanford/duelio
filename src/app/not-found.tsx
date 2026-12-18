import Link from 'next/link';
export default function NotFound() {
  return <div className="wrap page center"><h1><mark>Nothing</mark> here</h1><p>That page does not exist or was removed.</p><p><Link className="btn" href="/browse">Find something to rate</Link></p></div>;
}
