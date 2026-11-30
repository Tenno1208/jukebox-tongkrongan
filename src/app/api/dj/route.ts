import { NextResponse } from 'next/server';

const GEMINI_MODEL = 'gemini-3.8-flash';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate',
};

export async function POST(req: Request) {
  let title = 'lagu pilihan';
  let addedBy = 'teman tongkrongan';
  let dedication = '';

  try {
    const body = await req.json();
    title = (body?.title || title).toString().trim();
    addedBy = (body?.addedBy || addedBy).toString().trim();
    dedication = (body?.dedication || '').toString().trim();

    const isSadVibe =
      /galau|sedih|hujan|sakit|kecewa|mantan|sendiri|pergi|luka|nangis|merana|kenangan|tanpa kamu|bukan dia/i.test(
        title
      );

    const fallbackScript = dedication
      ? `Waduh, ${addedBy} nyetel ${title} terus nitip salam katanya: ${dedication}. Tahan dulu ya, jangan nangis di meja!`
      : isSadVibe
      ? `Eh, ${addedBy} mulai galau nih nyetel ${title}. Tongkrongan bukan tempat curhat mantan ya bro!`
      : `Lagu ${title} dari ${addedBy}. Semoga aja kali ini gak bikin satu meja ngantuk.`;

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        {
          script: fallbackScript,
          source: 'fallback',
          reason: 'missing_api_key',
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    const dedicationPrompt = dedication
      ? `Pengirim juga nitip salam/pesan: "${dedication}". Sindir atau ledek halus isi pesan dan pengirimnya dengan kocak tapi tetap asik.`
      : '';

    const prompt = `Kamu adalah penyiar radio tongkrongan Indonesia yang jahil, nyinyir santai, sarkas tipis, dan lucu seperti teman nongkrong yang suka ngeledek.
Tugasmu memperkenalkan lagu "${title}" yang direquest oleh "${addedBy}".
${dedicationPrompt}
Aturan gaya bicara:
- Kalau judul lagunya bernuansa galau, sedih, patah hati, atau mantan, ledek pengirimnya dengan kocak karena bawa suasana sendu ke tongkrongan.
- Kalau lagunya dangdut, koplo, upbeat, atau lagu lama/aneh, beri celetukan nyinyir lucu yang pas.
- Tulis 1 sampai 2 kalimat pendek saja (maksimal 26 kata) dalam bahasa Indonesia santai/gaul.
- Langsung tulis kalimat siarannya saja tanpa tanda kutip, tanpa label, dan tanpa emoji.`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    let res: Response;
    try {
      res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
          }),
        }
      );
    } finally {
      clearTimeout(timeoutId);
    }

    const rawBody = await res.text();
    let data: any = null;
    try {
      data = rawBody ? JSON.parse(rawBody) : null;
    } catch {
      return NextResponse.json(
        {
          script: fallbackScript,
          source: 'fallback',
          reason: `invalid_json_${res.status}`,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    if (!res.ok || data?.error) {
      const reason = data?.error?.message || `http_${res.status}`;
      console.error(`Gemini model ${GEMINI_MODEL} error:`, reason);
      return NextResponse.json(
        {
          script: fallbackScript,
          source: 'fallback',
          reason,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    const rawText =
      data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';

    if (!rawText) {
      return NextResponse.json(
        {
          script: fallbackScript,
          source: 'fallback',
          reason: 'empty_gemini_text',
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    const cleanScript = rawText.replace(/^["“']+|["”']+$/g, '').trim();

    return NextResponse.json(
      {
        script: cleanScript || fallbackScript,
        source: 'gemini',
        model: GEMINI_MODEL,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error: any) {
    console.error('AI DJ API error:', error);
    const detail =
      error?.name === 'AbortError'
        ? 'timeout_15s'
        : error?.message || 'request_exception';
    const fallbackScript = dedication
      ? `Lagu ${title} dari ${addedBy}, titip salamnya: ${dedication}. Kuat-kuat ya mentalnya!`
      : `Selanjutnya ${title} dari ${addedBy}. Silakan dinikmati sebelum di-vote turun!`;
    return NextResponse.json(
      { script: fallbackScript, source: 'fallback', reason: detail },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  }
}