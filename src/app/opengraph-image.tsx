import { card, OG_SIZE } from '@/lib/server/og';

export const runtime = 'nodejs';
export const size = OG_SIZE;
export const contentType = 'image/png';
export default function Image() { return card('Rate anything', 'Thumbs up, thumbs down, and a new duel every hour.'); }
