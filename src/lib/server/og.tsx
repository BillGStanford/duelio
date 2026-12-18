import { readFile } from 'fs/promises';
import { join } from 'path';
import { ImageResponse } from 'next/og';

export const OG_SIZE = { width: 1200, height: 630 };

/** The share image used for link previews. */
export async function card(title: string, subtitle: string) {
  const font = await readFile(join(process.cwd(), 'src/assets/Poppins-Bold.ttf'));
  // The bundled font only covers Latin text; anything else is left out of the picture.
  const clean = (s: string) => s.replace(/[^\u0020-\u024F\u2018-\u201D]/g, '').trim() || 'Duelio';
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 72, background: '#fff8ee', color: '#1d1538', fontFamily: 'Poppins' }}>
        <div style={{ display: 'flex', fontSize: 44, color: '#5a35e0' }}>Duelio</div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', fontSize: title.length > 34 ? 60 : 88, lineHeight: 1.15 }}>{clean(title)}</div>
          <div style={{ display: 'flex', fontSize: 38, marginTop: 20, color: '#6b6485' }}>{clean(subtitle)}</div>
        </div>
        <div style={{ display: 'flex', height: 24, borderRadius: 12, overflow: 'hidden' }}><div style={{ width: '62%', height: '100%', background: '#5a35e0' }} /><div style={{ width: '38%', height: '100%', background: '#ff6b35' }} /></div>
      </div>
    ),
    { ...OG_SIZE, fonts: [{ name: 'Poppins', data: font, weight: 700 }] },
  );
}
