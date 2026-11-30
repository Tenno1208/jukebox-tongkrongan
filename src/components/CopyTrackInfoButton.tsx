'use client';

import { useState } from 'react';
import { Copy, Check } from 'lucide-react';

interface CopyTrackInfoButtonProps {
  trackTitle?: string | null;
  addedBy?: string | null;
  roomCode: string;
  accentColor?: string;
}

export default function CopyTrackInfoButton({
  trackTitle,
  addedBy,
  roomCode,
  accentColor = '#10b981',
}: CopyTrackInfoButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const textToCopy = trackTitle
      ? `${trackTitle}${addedBy ? ` — req ${addedBy}` : ''} (Room ${roomCode})`
      : `Gabung Jukebox Tongkrongan • Kode Room: ${roomCode}`;

    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback kalau clipboard diblokir browser
      const textarea = document.createElement('textarea');
      textarea.value = textToCopy;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      textarea.remove();
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={trackTitle ? 'Salin info lagu yang sedang diputar' : 'Salin info room'}
      className="px-2.5 py-1 rounded-lg bg-black/40 hover:bg-black/60 border border-white/15 text-xs font-medium flex items-center gap-1 transition shrink-0"
    >
      {copied ? (
        <>
          <Check className="w-3.5 h-3.5 text-emerald-400" />
          <span className="text-emerald-300">Tersalin</span>
        </>
      ) : (
        <>
          <Copy className="w-3.5 h-3.5" style={{ color: accentColor }} />
          <span className="hidden sm:inline">Salin Info</span>
        </>
      )}
    </button>
  );
}