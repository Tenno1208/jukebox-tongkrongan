import { NextResponse } from 'next/server';

const GEMINI_MODELS = ['gemini-3.8-flash', 'gemini-2.5-flash'];

export async function POST(req: Request) {
  let title = 'lagu pilihan';
  let addedBy = 'teman tongkrongan';
  let dedication = '';

  try {
    const body = await req.json();
    title = (body.title || title).toString().trim();
    addedBy = (body.addedBy || addedBy).toString().trim();
    dedication = (body.dedication || '').toString().trim();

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
      return NextResponse.json({
        script: fallbackScript,
        source: 'fallback',
        reason: 'missing_api_key',
      });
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

    let lastReason = 'unknown_error';

    for (const model of GEMINI_MODELS) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
          }),
        }
      );

      const data = await res.json();

      if (!res.ok || data?.error) {
        lastReason = data?.error?.message || `http_${res.status}`;
        console.error(`Gemini model ${model} error:`, lastReason);
        continue;
      }

      const rawText =
        data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';

      if (!rawText) {
        lastReason = 'empty_gemini_text';
        continue;
      }

      const cleanScript = rawText.replace(/^["“']+|["”']+$/g, '').trim();

      return NextResponse.json({
        script: cleanScript || fallbackScript,
        source: 'gemini',
        model,
      });
    }

    return NextResponse.json({
      script: fallbackScript,
      source: 'fallback',
      reason: lastReason,
    });
  } catch (error) {
    console.error('AI DJ API error:', error);
    const fallbackScript = dedication
      ? `Lagu ${title} dari ${addedBy}, titip salamnya: ${dedication}. Kuat-kuat ya mentalnya!`
      : `Selanjutnya ${title} dari ${addedBy}. Silakan dinikmati sebelum di-vote turun!`;
    return NextResponse.json(
      { script: fallbackScript, source: 'fallback', reason: 'request_exception' },
      { status: 200 }
    );
  }
}