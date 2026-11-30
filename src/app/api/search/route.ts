import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get('q');

  if (!q) return NextResponse.json([]);

  try {
    const res = await fetch(
      `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
      {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        },
      }
    );
    const html = await res.text();
    const match = html.match(/var ytInitialData = ({.*?});<\/script>/);

    if (!match) return NextResponse.json([]);

    const data = JSON.parse(match[1]);
    const contents =
      data?.contents?.twoColumnSearchResultsRenderer?.primaryContents
        ?.sectionListRenderer?.contents?.[0]?.itemSectionRenderer?.contents || [];

    const videos = contents
      .filter((item: any) => item.videoRenderer)
      .slice(0, 6)
      .map((item: any) => {
        const v = item.videoRenderer;
        return {
          youtube_id: v.videoId,
          title: v.title?.runs?.[0]?.text || 'Tanpa Judul',
          channel: v.ownerText?.runs?.[0]?.text || '',
          duration: v.lengthText?.simpleText || '',
        };
      });

    return NextResponse.json(videos);
  } catch (error) {
    console.error('Search error:', error);
    return NextResponse.json([]);
  }
}