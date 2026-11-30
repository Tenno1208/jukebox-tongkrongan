'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Cormorant_Garamond, Instrument_Sans } from 'next/font/google';
import { supabase } from '@/lib/supabase';
import { ScanLine, X } from 'lucide-react';

const display = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
});
const sans = Instrument_Sans({ subsets: ['latin'] });

/* Palet: aubergine-black #120d10 · panel #1a1317 · ivory #ece4d6
   brass #c2a36b · muted #8d8178 · wine #6b2234 */

function Record({ className = '' }: { className?: string }) {
  const grooves = Array.from({ length: 22 }, (_, i) => 118 + i * 5.2);
  return (
    <svg viewBox="0 0 460 460" aria-hidden="true" className={className}>
      <circle cx="230" cy="230" r="226" fill="#0b0809" stroke="#c2a36b" strokeOpacity="0.35" />
      {grooves.map((r, i) => (
        <circle
          key={r}
          cx="230"
          cy="230"
          r={r}
          fill="none"
          stroke="#c2a36b"
          strokeOpacity={i % 5 === 0 ? 0.22 : 0.09}
        />
      ))}
      <circle cx="230" cy="230" r="92" fill="#6b2234" />
      <circle cx="230" cy="230" r="92" fill="none" stroke="#c2a36b" strokeOpacity="0.5" />
      <circle cx="230" cy="230" r="78" fill="none" stroke="#c2a36b" strokeOpacity="0.2" />
      <circle cx="230" cy="230" r="7" fill="#120d10" />
    </svg>
  );
}

export default function HomePage() {
  const router = useRouter();
  const [userName, setUserName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [mode, setMode] = useState<'join' | 'create'>('join');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // State Scanner QR Kamera
  const [scanningQr, setScanningQr] = useState(false);
  const [qrStatus, setQrStatus] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const savedName = localStorage.getItem('jukebox_user');
    if (savedName) setUserName(savedName);
  }, []);

  const extractCodeFromInput = (raw: string) => {
    const trimmed = raw.trim();
    const match = trimmed.match(/\/room\/([A-Za-z0-9]{4,8})/i);
    if (match) return match[1].toUpperCase();
    return trimmed.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6);
  };

  const stopQrCamera = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setScanningQr(false);
    setQrStatus('');
  };

  const handleOpenQrScanner = async () => {
    setErrorMsg('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg('Kamera tidak tersedia di browser ini. Masukkan kode room secara manual.');
      return;
    }

    setScanningQr(true);
    setQrStatus('Arahkan kamera ke QR Code room...');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      const BarcodeDetectorCtor = (window as any).BarcodeDetector;
      if (!BarcodeDetectorCtor) {
        setQrStatus('Scanner otomatis belum didukung browser ini—ketik kode dari QR di kolom sebelah.');
        return;
      }

      const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });

      const scanLoop = async () => {
        if (!videoRef.current || videoRef.current.readyState < 2) {
          rafRef.current = requestAnimationFrame(scanLoop);
          return;
        }
        try {
          const barcodes = await detector.detect(videoRef.current);
          if (barcodes.length > 0 && barcodes[0].rawValue) {
            const code = extractCodeFromInput(barcodes[0].rawValue);
            stopQrCamera();
            if (code) {
              setRoomCode(code);
              setMode('join');
              if (userName.trim()) {
                localStorage.setItem('jukebox_user', userName.trim());
                router.push(`/room/${code}`);
              }
            }
            return;
          }
        } catch {
          // Lanjut ke frame berikutnya
        }
        rafRef.current = requestAnimationFrame(scanLoop);
      };

      rafRef.current = requestAnimationFrame(scanLoop);
    } catch {
      stopQrCamera();
      setErrorMsg('Izin kamera ditolak atau tidak dapat dibuka.');
    }
  };

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const generateRoomCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let result = '';
    for (let i = 0; i < 5; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!userName.trim()) {
      setErrorMsg('Isi nama panggilan dulu.');
      return;
    }

    setLoading(true);
    try {
      const code = generateRoomCode();
      const { error } = await supabase
        .from('rooms')
        .insert([{ code, host_name: userName.trim() }]);

      if (error) throw error;

      localStorage.setItem('jukebox_user', userName.trim());
      localStorage.setItem(`jukebox_host_${code}`, 'true');
      router.push(`/room/${code}`);
    } catch {
      setErrorMsg('Gagal membuat room. Cek koneksi atau konfigurasi Supabase.');
      setLoading(false);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const cleanCode = extractCodeFromInput(roomCode);

    if (!userName.trim()) {
      setErrorMsg('Isi nama panggilan dulu.');
      return;
    }
    if (cleanCode.length < 4) {
      setErrorMsg('Kode room minimal 4 karakter.');
      return;
    }

    setLoading(true);
    try {
      const { data: room, error } = await supabase
        .from('rooms')
        .select('code')
        .eq('code', cleanCode)
        .single();

      if (error || !room) {
        setErrorMsg(`Room "${cleanCode}" tidak ditemukan.`);
        setLoading(false);
        return;
      }

      localStorage.setItem('jukebox_user', userName.trim());
      router.push(`/room/${cleanCode}`);
    } catch {
      setErrorMsg('Gagal memeriksa room.');
      setLoading(false);
    }
  };

  const focusRing =
    'focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-[#c2a36b]';

  const features = [
    ['Antrean dan vote', 'Skor tertinggi diputar lebih dulu. Skor -3 otomatis dilewati.'],
    ['Karaoke dan mikrofon', 'Lirik berjalan sinkron, dan HP bisa jadi mikrofon ke speaker host.'],
    ['Penyiar dan transisi', 'Salam dibacakan penyiar AI, lagu berganti dengan crossfade, tampilan punya 3 skin.'],
  ];

  return (
    <main
      className={`${sans.className} relative min-h-screen overflow-hidden bg-[#120d10] text-[#ece4d6] flex flex-col px-6 py-7 sm:px-10 sm:py-9`}
    >
      {/* Satu elemen yang diingat: piringan hitam */}
      <Record className="pointer-events-none absolute -right-40 top-1/2 h-[46rem] w-[46rem] -translate-y-1/2 opacity-60 motion-safe:animate-[spin_90s_linear_infinite] lg:-right-24" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_left,rgba(18,13,16,0)_0%,#120d10_85%)]" />

      {/* Header */}
      <header className="relative mx-auto flex w-full max-w-6xl items-baseline justify-between">
        <span className={`${display.className} text-2xl italic tracking-wide text-[#ece4d6]`}>
          Jukebox Tongkrongan
        </span>
        <span className="hidden text-xs text-[#8d8178] sm:inline">
          Musik bersama, tanpa akun
        </span>
      </header>

      {/* Konten */}
      <div className="relative mx-auto my-auto grid w-full max-w-6xl grid-cols-1 items-center gap-14 py-14 lg:grid-cols-12 lg:gap-10">
        <section className="lg:col-span-7">
          <h1
            className={`${display.className} text-[2.75rem] font-medium leading-[1.04] tracking-tight sm:text-6xl lg:text-[4.5rem]`}
          >
            Satu ruangan,
            <br />
            satu antrean lagu.
          </h1>

          <p className="mt-7 max-w-md text-[15px] leading-7 text-[#a89d90]">
            Satu perangkat memutar audio ke speaker utama. Siapa pun di meja
            bisa mengirim lagu, memberi vote, dan ikut bernyanyi.
          </p>

          <dl className="mt-12 max-w-lg divide-y divide-[#c2a36b]/15 border-y border-[#c2a36b]/15">
            {features.map(([term, desc]) => (
              <div key={term} className="grid grid-cols-[8.5rem_1fr] gap-5 py-4 text-sm">
                <dt className={`${display.className} text-lg italic text-[#c2a36b]`}>{term}</dt>
                <dd className="leading-6 text-[#a89d90]">{desc}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Panel masuk */}
        <section className="lg:col-span-5">
          <div className="border border-[#c2a36b]/25 bg-[#1a1317]/90 p-7 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)] backdrop-blur-md sm:p-9">
            <div role="tablist" className="flex gap-7 border-b border-[#c2a36b]/15">
              {(
                [
                  ['join', 'Masuk ke room'],
                  ['create', 'Buat room'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  role="tab"
                  aria-selected={mode === key}
                  type="button"
                  onClick={() => {
                    setMode(key);
                    setErrorMsg('');
                  }}
                  className={`${display.className} -mb-px border-b pb-3 text-xl transition-colors ${focusRing} ${
                    mode === key
                      ? 'border-[#c2a36b] text-[#ece4d6]'
                      : 'border-transparent text-[#8d8178] hover:text-[#ece4d6]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {errorMsg && (
              <p
                role="alert"
                className="mt-6 border-l-2 border-[#b4475f] bg-[#6b2234]/25 px-4 py-3 text-sm text-[#f0c9d1]"
              >
                {errorMsg}
              </p>
            )}

            <form
              onSubmit={mode === 'join' ? handleJoinRoom : handleCreateRoom}
              className="mt-8 space-y-8"
            >
              <div>
                <label htmlFor="nickname" className="block text-sm text-[#8d8178]">
                  Nama panggilan
                </label>
                <input
                  id="nickname"
                  type="text"
                  maxLength={20}
                  placeholder="Misal: Tenno"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  className="mt-2 w-full border-0 border-b border-[#c2a36b]/30 bg-transparent pb-2.5 text-lg text-[#ece4d6] placeholder:text-[#5d534c] transition-colors focus:border-[#c2a36b] focus:outline-none focus:ring-0"
                />
              </div>

              {mode === 'join' ? (
                <div>
                  <div className="flex items-baseline justify-between">
                    <label htmlFor="roomcode" className="text-sm text-[#8d8178]">
                      Kode room
                    </label>
                    <button
                      type="button"
                      onClick={handleOpenQrScanner}
                      className={`inline-flex items-center gap-1.5 text-sm text-[#c2a36b] underline decoration-[#c2a36b]/40 underline-offset-4 transition-colors hover:decoration-[#c2a36b] ${focusRing}`}
                    >
                      <ScanLine className="h-3.5 w-3.5" aria-hidden="true" />
                      Pindai QR
                    </button>
                  </div>

                  <input
                    id="roomcode"
                    type="text"
                    maxLength={6}
                    placeholder="B9TZW"
                    value={roomCode}
                    onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                    className={`${display.className} mt-2 w-full border-0 border-b border-[#c2a36b]/30 bg-transparent pb-2 text-4xl font-medium uppercase tracking-[0.3em] text-[#ece4d6] placeholder:text-[#4a413b] transition-colors focus:border-[#c2a36b] focus:outline-none focus:ring-0`}
                  />
                </div>
              ) : (
                <p className="text-sm leading-6 text-[#a89d90]">
                  Perangkat ini menjadi <span className="text-[#ece4d6]">host</span> dan
                  memutar audio ke speaker utama. Setelah room dibuat, bagikan
                  kode atau QR ke perangkat lain.
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className={`w-full rounded-[2px] bg-[#c2a36b] px-5 py-3.5 text-[15px] font-semibold text-[#120d10] transition-colors hover:bg-[#d3b87f] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ece4d6]`}
              >
                {loading
                  ? 'Memproses...'
                  : mode === 'join'
                  ? 'Masuk ke room'
                  : 'Buat dan buka room'}
              </button>
            </form>
          </div>
        </section>
      </div>

      {/* Footer */}
      <footer className="relative mx-auto flex w-full max-w-6xl items-center justify-between border-t border-[#c2a36b]/15 pt-4 text-xs text-[#8d8178]">
        <span>Tanpa akun atau login</span>
        <span>Bisa dipasang sebagai aplikasi (PWA)</span>
      </footer>

      {/* Modal kamera */}
      {scanningQr && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pindai QR room"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0809]/90 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm border border-[#c2a36b]/30 bg-[#1a1317]">
            <div className="flex items-center justify-between border-b border-[#c2a36b]/15 px-5 py-3.5">
              <span className={`${display.className} text-xl italic text-[#ece4d6]`}>
                Pindai QR room
              </span>
              <button
                type="button"
                onClick={stopQrCamera}
                aria-label="Tutup"
                className={`text-[#8d8178] transition-colors hover:text-[#ece4d6] ${focusRing}`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div className="relative aspect-square w-full overflow-hidden bg-black">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="h-full w-full object-cover"
                />
                <span className="pointer-events-none absolute inset-6 border border-[#c2a36b]/60" />
              </div>
              <p className="text-center text-sm text-[#a89d90]">
                {qrStatus || 'Membuka kamera...'}
              </p>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}