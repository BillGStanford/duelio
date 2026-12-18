import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Community guidelines' };
export default function Guidelines() {
  return (
    <div className="wrap page narrow prose">
      <h1><mark>Community</mark> guidelines</h1>
      <p>Disagreeing is the point. Keep it about the thing you are rating.</p>
      <ul>
        <li>No harassment, threats or hate against any person or group.</li>
        <li>No private information about anyone: addresses, phone numbers, documents.</li>
        <li>No made-up factual claims about real people. A take is your opinion.</li>
        <li>No spam, ads or sexual content, in takes, names or pictures.</li>
        <li>One account per person. Accounts made to push a score are removed with their ratings.</li>
      </ul>
      <p>Use the Report button on any listing, take or profile. Staff can hide content and ban accounts.</p>
    </div>
  );
}
