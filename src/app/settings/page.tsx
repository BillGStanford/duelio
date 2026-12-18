import type { Metadata } from 'next';
import Settings from '@/components/Settings';

export const metadata: Metadata = { title: 'Settings', robots: { index: false } };
export default function SettingsPage() {
  return <div className="wrap page narrow"><h1><mark>Your</mark> account</h1><Settings /></div>;
}
