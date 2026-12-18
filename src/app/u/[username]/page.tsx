import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ProfileView from '@/components/ProfileView';
import { rpc } from '@/lib/server/db';
import type { Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';
type Props = { params: { username: string } };

export function generateMetadata({ params }: Props): Metadata {
  return { title: `@${params.username.slice(0, 24)}’s ratings`, robots: { index: false } };
}

export default async function ProfilePage({ params }: Props) {
  const profile = await rpc<Profile | null>('api_profile', { p_username: params.username });
  if (!profile) notFound();
  return <ProfileView key={profile.username} profile={profile} />;
}
