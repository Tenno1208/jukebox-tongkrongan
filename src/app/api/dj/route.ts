import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  let title = 'lagu pilihan';
  let addedBy = 'teman tongkrongan';
  let dedication = '';

  try {
    const body = await req.json();
    title = body.title || title;
    addedBy = body.addedBy || addedBy;
    dedication = body.dedication || '';

    const fallbackScript = dedication
      ? `Lagu ${title} dari ${addedBy}, titip salam katanya: ${dedication}!`
      : `Selanjutnya ada ${title}, request spesial dari ${addedBy}!`;

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ script: fallbackScript });
    }

    const dedicationPrompt = dedication
      ? `Ada titipan salam/pesan dari ${addedBy}: "${dedication}". Bacakan dan komentari pesan ini dengan gaya penyiar radio tongkrongan yang asik.`
      : '';

    const prompt = `Kamu adalah penyiar radio tongkrongan Indonesia yang gaul, santai, lucu, dan sedikit sarkas. 
Buatkan 1-2 kalimat singkat (maksimal 25 kata) dalam bahasa Indonesia gaul untuk memperkenalkan lagu "${title}" yang direquest oleh "${addedBy}". 
${dedicationPrompt}
Langsung tulis kalimat siarannya saja tanpa tanda kutip atau emoji.`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    );

    const data = await res.json();
    const script =
      data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || fallbackScript;

    return NextResponse.json({ script });
  } catch (error) {
    console.error('AI DJ API error:', error);
    const fallbackScript = dedication
      ? `Lagu ${title} dari ${addedBy}, titip salam katanya: ${dedication}!`
      : `Selanjutnya ada ${title}, request spesial dari ${addedBy}!`;
    return NextResponse.json({ script: fallbackScript }, { status: 200 });
  }
}