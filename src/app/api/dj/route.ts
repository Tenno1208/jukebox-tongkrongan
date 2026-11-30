import { NextResponse } from 'next/server';

const GEMINI_MODEL = 'gemini-3.8-flash';
const GROQ_MODELS = [
  'openai/gpt-oss-20b',
  'qwen/qwen3.8-27b',
  'openai/gpt-oss-120b',
];

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate',
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const cleanSpeechText = (text: string) =>
  text
    .replace(/\*\*/g, '')
    .replace(/^["“']+|["”']+$/g, '')
    .replace(/^(AI DJ|Penyiar|DJ)\s*:\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();

async function callGemini(prompt: string, apiKey: string) {
  const maxAttempts = 2;
  let lastReason = 'gemini_unknown_error';

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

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
      lastReason = `gemini_invalid_json_${res.status}`;
      if (attempt < maxAttempts) {
        await sleep(400);
        continue;
      }
      return { ok: false as const, reason: lastReason };
    }

    if (!res.ok || data?.error) {
      const message = data?.error?.message || `gemini_http_${res.status}`;
      lastReason = message;
      console.error(`Gemini (${GEMINI_MODEL}) error:`, message);

      const isTransient =
        res.status === 429 ||
        res.status === 503 ||
        /high demand|overloaded|try again later|quota/i.test(message);

      if (isTransient && attempt < maxAttempts) {
        await sleep(500);
        continue;
      }
      return { ok: false as const, reason: lastReason };
    }

    const rawText =
      data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
    const cleaned = cleanSpeechText(rawText);

    if (!cleaned) {
      lastReason = 'gemini_empty_text';
      return { ok: false as const, reason: lastReason };
    }

    return {
      ok: true as const,
      script: cleaned,
      model: GEMINI_MODEL,
    };
  }

  return { ok: false as const, reason: lastReason };
}

async function callGroq(prompt: string, apiKey: string) {
  let lastReason = 'groq_unknown_error';

  for (const model of GROQ_MODELS) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    let res: Response;
    try {
      res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        cache: 'no-store',
        signal: controller.signal,
        body: JSON.stringify({
          model,
          temperature: 0.9,
          max_tokens: 140,
          messages: [
            {
              role: 'system',
              content:
                'Kamu penyiar radio tongkrongan Indonesia yang jahil, nyinyir santai, sarkas tipis, dan kocak. Jawab langsung kalimat siarannya saja tanpa tanda kutip, tanpa label, tanpa format markdown, dan tanpa emoji.',
            },
            {
              role: 'user',
              content: prompt,
            },
          ],
        }),
      });
    } catch (err: any) {
      lastReason = `${model}: ${
        err?.name === 'AbortError' ? 'timeout' : err?.message || 'fetch_error'
      }`;
      console.error(`Groq (${model}) exception:`, lastReason);
      continue;
    } finally {
      clearTimeout(timeoutId);
    }

    const rawBody = await res.text();
    let data: any = null;
    try {
      data = rawBody ? JSON.parse(rawBody) : null;
    } catch {
      lastReason = `${model}: invalid_json_${res.status}`;
      continue;
    }

    if (!res.ok || data?.error) {
      const message = data?.error?.message || `http_${res.status}`;
      lastReason = `${model}: ${message}`;
      console.error(`Groq (${model}) error:`, message);
      continue;
    }

    const rawText = data?.choices?.[0]?.message?.content?.trim() || '';
    const cleaned = cleanSpeechText(rawText);

    if (!cleaned) {
      lastReason = `${model}: empty_text`;
      continue;
    }

    return {
      ok: true as const,
      script: cleaned,
      model,
    };
  }

  return { ok: false as const, reason: lastReason };
}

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

    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    const groqKey = process.env.GROQ_API_KEY?.trim();

    if (!geminiKey && !groqKey) {
      return NextResponse.json(
        {
          script: fallbackScript,
          source: 'fallback',
          reason: 'missing_api_keys',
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
- Langsung tulis kalimat siarannya saja tanpa tanda kutip, tanpa label, tanpa tanda bintang, dan tanpa emoji.`;

    const reasons: string[] = [];

    if (geminiKey) {
      try {
        const geminiRes = await callGemini(prompt, geminiKey);
        if (geminiRes.ok) {
          return NextResponse.json(
            {
              script: geminiRes.script,
              source: 'gemini',
              model: geminiRes.model,
            },
            { headers: NO_STORE_HEADERS }
          );
        }
        reasons.push(`gemini: ${geminiRes.reason}`);
      } catch (err: any) {
        reasons.push(
          `gemini: ${
            err?.name === 'AbortError' ? 'timeout' : err?.message || 'error'
          }`
        );
      }
    }

    if (groqKey) {
      try {
        const groqRes = await callGroq(prompt, groqKey);
        if (groqRes.ok) {
          return NextResponse.json(
            {
              script: groqRes.script,
              source: 'groq',
              model: groqRes.model,
            },
            { headers: NO_STORE_HEADERS }
          );
        }
        reasons.push(`groq: ${groqRes.reason}`);
      } catch (err: any) {
        reasons.push(
          `groq: ${
            err?.name === 'AbortError' ? 'timeout' : err?.message || 'error'
          }`
        );
      }
    }

    return NextResponse.json(
      {
        script: fallbackScript,
        source: 'fallback',
        reason: reasons.join(' | ') || 'all_providers_failed',
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error: any) {
    console.error('AI DJ API error:', error);
    const fallbackScript = dedication
      ? `Lagu ${title} dari ${addedBy}, titip salamnya: ${dedication}. Kuat-kuat ya mentalnya!`
      : `Selanjutnya ${title} dari ${addedBy}. Silakan dinikmati sebelum di-vote turun!`;
    return NextResponse.json(
      {
        script: fallbackScript,
        source: 'fallback',
        reason: error?.message || 'request_exception',
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  }
}