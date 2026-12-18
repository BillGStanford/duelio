import type { Metadata } from 'next';
import { Suspense } from 'react';
import AuthForm from '@/components/AuthForm';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false } };
export default function Login() {
  return <div className="wrap page"><Suspense fallback={null}><AuthForm /></Suspense></div>;
}
