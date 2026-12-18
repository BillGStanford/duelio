import { UserError } from './db';

const HEADERS = { accept: 'application/json', 'user-agent': 'Duelio/2.0 (https://duelio.ink)' };
export interface WikiResult { title: string; description: string; thumbnail: string }

async function get(url: string) {
  try {
    return await fetch(url, { headers: HEADERS, cache: 'no-store', signal: AbortSignal.timeout(6000) });
  } catch {
    throw new UserError('Wikipedia did not answer. Try again.', 502);
  }
}
const https = (u: string) => (u.startsWith('//') ? `https:${u}` : u);
/** Only Wikimedia Commons pictures are free to reuse; posters and covers on en.wikipedia often are not. */
const freeImage = (u?: string) => (u && https(u).includes('/wikipedia/commons/') ? https(u) : '');

export async function searchWiki(q: string): Promise<WikiResult[]> {
  if (q.trim().length < 2) return [];
  const res = await get(`https://en.wikipedia.org/w/rest.php/v1/search/page?limit=8&q=${encodeURIComponent(q.trim().slice(0, 100))}`);
  if (!res.ok) throw new UserError('Wikipedia search is busy. Try again.', 502);
  const data = (await res.json()) as { pages?: { title: string; description?: string; thumbnail?: { url?: string } }[] };
  return (data.pages || []).map((p) => ({ title: p.title, description: p.description || '', thumbnail: freeImage(p.thumbnail?.url) }));
}

export async function lookupWiki(title: string) {
  const res = await get(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.trim().replace(/ /g, '_'))}`);
  if (res.status === 404) throw new UserError(`Wikipedia has no page called "${title}".`, 404);
  if (!res.ok) throw new UserError('Wikipedia is busy. Try again.', 502);
  const s = (await res.json()) as { type?: string; title: string; description?: string; extract?: string; thumbnail?: { source?: string }; content_urls?: { desktop?: { page?: string } } };
  if (s.type === 'disambiguation') throw new UserError(`"${title}" could mean several things. Pick a more exact name.`);
  return {
    name: s.title.slice(0, 100),
    description: (s.description || s.extract || '').replace(/\s+/g, ' ').slice(0, 500),
    image: freeImage(s.thumbnail?.source),
    sourceUrl: s.content_urls?.desktop?.page || '',
  };
}
