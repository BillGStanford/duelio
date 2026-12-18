import type { Metadata } from 'next';
import StaffDesk from '@/components/StaffDesk';

export const metadata: Metadata = { title: 'Staff desk', robots: { index: false } };
export default function Admin() {
  return <div className="wrap page narrow"><h1><mark>Staff</mark> desk</h1><StaffDesk /></div>;
}
