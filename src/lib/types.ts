export type Value = 1 | -1 | null;
export interface Item {
  id: string; slug: string; name: string; description: string; image: string; sourceUrl: string;
  up: number; down: number; status: 'live' | 'hidden';
  categories: { slug: string; name: string }[];
  mine: Value; takes: number;
}
export interface ItemDetail extends Item { rank: number | null; rankIn: { slug: string; name: string } | null; myTake: string }
export interface Category { slug: string; name: string; emoji: string; position: number; count: number }
export interface Duel { hour: number; endsAt: string; a: Item; b: Item; picked: string | null; picksA: number; picksB: number }
export interface Take { username: string; displayName: string; avatar: string; value: 1 | -1; take: string; at: string }
export interface Me { username: string; displayName: string; bio: string; avatar: string; banner: string; role: 'member' | 'staff' | 'admin'; points: number; banned: boolean }
export interface Profile { username: string; displayName: string; bio: string; avatar: string; banner: string; points: number; role: string; joined: string; up: number; down: number; rank: number }
export interface ProfileRows { total: number; rows: { item: Item; value: 1 | -1; take: string; at: string }[] }
export interface Rater { username: string; displayName: string; avatar: string; points: number }
