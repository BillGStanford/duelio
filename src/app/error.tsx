'use client';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <div className="wrap page center"><h1><mark>Something</mark> broke</h1><p>That is on us. Try again in a moment.</p><p><button className="btn" onClick={reset}>Try again</button></p></div>;
}
