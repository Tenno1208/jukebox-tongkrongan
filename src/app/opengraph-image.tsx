import { ImageResponse } from 'next/og';

export const alt = 'Jukebox Tongkrongan — Collaborative Music & Karaoke';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          background: 'radial-gradient(circle at 20% 20%, #065f46 0%, #09090b 65%)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 72px',
          color: '#fafafa',
          fontFamily: 'sans-serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            background: 'rgba(16, 185, 129, 0.15)',
            border: '2px solid rgba(16, 185, 129, 0.5)',
            padding: '10px 24px',
            borderRadius: 999,
            color: '#34d399',
            fontSize: 24,
            fontWeight: 700,
          }}
        >
          ● LIVE COLLABORATIVE JUKEBOX
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div
            style={{
              fontSize: 76,
              fontWeight: 900,
              letterSpacing: '-0.03em',
              lineHeight: 1.05,
            }}
          >
            Jukebox Tongkrongan
          </div>
          <div
            style={{
              fontSize: 32,
              color: '#a1a1aa',
              maxWidth: 920,
              lineHeight: 1.35,
            }}
          >
            Scan QR • Request & Vote Lagu • Live Lirik Karaoke • Wireless Mic HP • AI Radio DJ
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 24,
            fontSize: 22,
            color: '#71717a',
          }}
        >
          <span>🎧 Real-Time Sync</span>
          <span>•</span>
          <span>🎤 Mobile Karaoke Mic</span>
          <span>•</span>
          <span>📻 AI DJ Shoutout</span>
        </div>
      </div>
    ),
    { ...size }
  );
}