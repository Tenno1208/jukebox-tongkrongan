import { NextResponse } from 'next/server';

interface LyricLine {
  time: number;
  text: string;
}

function parseLRC(lrc: string): LyricLine[] {
  const lines = lrc.split('\n');
  const parsed: LyricLine[] = [];
  const timeRegex = /\[(\d{2}):(\d{2})\.(\d{2,3})\](.*)/;

  for (const line of lines) {
    const match = line.match(timeRegex);
    if (match) {
      const minutes = parseInt(match[1], 10);
      const seconds = parseInt(match[2], 10);
      const msStr = match[3];
      const ms = parseInt(msStr, 10) / (msStr.length === 3 ? 1000 : 100);
      const text = match[4].trim();

      if (text) {
        parsed.push({
          time: minutes * 60 + seconds + ms,
          text,
        });
      }
    }
  }
  return parsed;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawTitle = searchParams.get('title');

  if (!rawTitle) {
    return NextResponse.json({ synced: [], plain: '' });
  }

  // Bersihkan teks tambahan khas judul YouTube agar cocok di database lirik
  const cleanTitle = rawTitle
    .replace(/\(.*?\)|\[.*?\]/g, '')
    .replace(/official\s*(music\s*)?video|lyric\s*video|lyrics|audio|mv|hd|4k/gi, '')
    .replace(/\|.*$/, '')
    .trim();

  try {
    const res = await fetch(
      `https://lrclib.net/api/search?q=${encodeURIComponent(cleanTitle)}`,
      {
        headers: {
          'User-Agent': 'JukeboxTongkrongan/1.0',
        },
      }
    );

    if (!res.ok) {
      return NextResponse.json({ synced: [], plain: '' });
    }

    const results = await res.json();
    if (!Array.isArray(results) || results.length === 0) {
      return NextResponse.json({ synced: [], plain: '' });
    }

    // Prioritaskan hasil yang punya timestamp sinkron (syncedLyrics)
    const bestMatch =
      results.find((item: any) => item.syncedLyrics) || results[0];

    const synced = bestMatch.syncedLyrics
      ? parseLRC(bestMatch.syncedLyrics)
      : [];

    return NextResponse.json({
      synced,
      plain: bestMatch.plainLyrics || '',
    });
  } catch (error) {
    console.error('Lyrics fetch error:', error);
    return NextResponse.json({ synced: [], plain: '' });
  }
}