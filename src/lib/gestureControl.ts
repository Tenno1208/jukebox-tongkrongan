export type AirGesture = 'PALM' | 'PEACE' | 'THUMBS_DOWN' | 'ROCK' | null;

/**
 * Memuat MediaPipe Hands dari CDN secara dinamis agar ringan & bebas error SSR
 */
export function loadMediaPipeHands(): Promise<any> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') return reject('No window');
    if ((window as any).Hands) {
      return resolve((window as any).Hands);
    }

    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/@mediapipe/hands/hands.js';
    script.crossOrigin = 'anonymous';
    script.onload = () => {
      if ((window as any).Hands) {
        resolve((window as any).Hands);
      } else {
        reject('MediaPipe Hands gagal dimuat');
      }
    };
    script.onerror = () => reject('Gagal mengunduh script MediaPipe');
    document.head.appendChild(script);
  });
}

/**
 * Klasifikasi 21 titik koordinat tangan menjadi perintah DJ
 */
export function detectHandGesture(landmarks: { x: number; y: number; z: number }[]): AirGesture {
  if (!landmarks || landmarks.length < 21) return null;

  // Cek apakah jari telunjuk, tengah, manis, kelingking terangkat (ujung jari lebih tinggi / y lebih kecil dari sendi tengah)
  const indexUp = landmarks[8].y < landmarks[6].y;
  const middleUp = landmarks[12].y < landmarks[10].y;
  const ringUp = landmarks[16].y < landmarks[14].y;
  const pinkyUp = landmarks[20].y < landmarks[18].y;

  // 1. Telapak Tangan Terbuka (Semua 4 jari utama terangkat) -> Play / Pause
  if (indexUp && middleUp && ringUp && pinkyUp) {
    return 'PALM';
  }

  // 2. Peace / Victory Sign (Telunjuk & Tengah terangkat, Manis & Kelingking terlipat) -> Skip Lagu
  if (indexUp && middleUp && !ringUp && !pinkyUp) {
    return 'PEACE';
  }

  // 3. Rock / Metal Sign (Telunjuk & Kelingking terangkat, Tengah & Manis terlipat) -> Airhorn + Fire
  if (indexUp && !middleUp && !ringUp && pinkyUp) {
    return 'ROCK';
  }

  // 4. Jempol ke Bawah (Ujung jempol jauh di bawah pergelangan & jari lain terlipat) -> Veto Skip
  const thumbDown =
    landmarks[4].y > landmarks[3].y &&
    landmarks[4].y > landmarks[0].y + 0.08 &&
    !indexUp &&
    !middleUp &&
    !ringUp &&
    !pinkyUp;

  if (thumbDown) {
    return 'THUMBS_DOWN';
  }

  return null;
}