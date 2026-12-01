'use client';

import { useEffect, useState, useRef, Suspense } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { playSoundEffect, SoundEffectType } from '@/lib/soundboard';
import {
  startGuestWirelessMic,
  createHostMicReceiver,
  MicSignalPayload,
} from '@/lib/karaokeMic';
import {
  loadMediaPipeHands,
  detectHandGesture,
  AirGesture,
} from '@/lib/gestureControl';
import { YouTubeProps } from 'react-youtube';
import RoomBackground from '@/components/room/RoomBackground';
import RoomHeader from '@/components/room/RoomHeader';
import RoomMembersBar from '@/components/room/RoomMembersBar';
import NowPlayingSection from '@/components/room/NowPlayingSection';
import SongSearchSection from '@/components/room/SongSearchSection';
import QueueSection from '@/components/room/QueueSection';
import BottomRoomDock from '@/components/room/BottomRoomDock';
import TvStageModal from '@/components/room/TvStageModal';
import RoomModals from '@/components/room/RoomModals';

interface QueueItem {
  id: string;
  youtube_id: string;
  title: string;
  added_by: string;
  dedication?: string | null;
  votes: number;
  is_played: boolean;
  is_playing: boolean;
  created_at: string;
}

interface SearchResult {
  youtube_id: string;
  title: string;
  channel: string;
  duration: string;
}

interface FloatingReaction {
  id: string;
  emoji: string;
  left: number;
}

interface RoomMember {
  name: string;
  isHost: boolean;
}

interface LyricLine {
  time: number;
  text: string;
}

type VibeSkin = 'aurora' | 'winamp' | 'cafe';

const SKIN_META: Record<VibeSkin, { label: string; next: VibeSkin }> = {
  aurora: { label: 'Noir Silk', next: 'winamp' },
  winamp: { label: 'Emerald Atelier', next: 'cafe' },
  cafe: { label: 'Gilded Lounge', next: 'aurora' },
};

const SOUND_BUTTONS: { id: SoundEffectType; label: string; emoji: string }[] = [
  { id: 'airhorn', label: 'Airhorn', emoji: '📣' },
  { id: 'badumtss', label: 'Ba-Dum-Tss', emoji: '🥁' },
  { id: 'cricket', label: 'Garing', emoji: '🦗' },
  { id: 'sad', label: 'Sedih', emoji: '🎺' },
];

const FALLBACK_PALETTES: [string, string, string][] = [
  ['#d4af37', '#a855f7', '#38bdf8'],
  ['#e2b857', '#ec4899', '#818cf8'],
  ['#34d399', '#eab308', '#38bdf8'],
  ['#f59e0b', '#c084fc', '#60a5fa'],
];

const TV_GRAIN_URL =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='180' height='180' filter='url(%23n)'/%3E%3C/svg%3E\")";

const getInitial = (name: string) => (name || '?').trim().charAt(0).toUpperCase() || '?';

const GESTURE_LABELS: Record<Exclude<AirGesture, null>, string> = {
  PALM: '✋ Play / Pause',
  PEACE: '✌️ Skip Lagu',
  THUMBS_DOWN: '👎 Veto Skip',
  ROCK: '🤘 Airhorn Party!',
};

function RoomContent() {
  const params = useParams();
  const router = useRouter();
  const code = ((params.code as string) || '').toUpperCase();

  const [roomId, setRoomId] = useState<string | null>(null);
  const [userName, setUserName] = useState<string>('');
  const [isHost, setIsHost] = useState<boolean>(false);
  const [members, setMembers] = useState<RoomMember[]>([]);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [manualOrderIds, setManualOrderIds] = useState<string[]>([]);
  const [playedHistory, setPlayedHistory] = useState<QueueItem[]>([]);
  const [currentTrack, setCurrentTrack] = useState<QueueItem | null>(null);

  const [vibeSkin, setVibeSkin] = useState<VibeSkin>('aurora');

  const [showVideo, setShowVideo] = useState<boolean>(false);
  const [aiDjEnabled, setAiDjEnabled] = useState<boolean>(true);
  const [autoPlayEnabled, setAutoPlayEnabled] = useState<boolean>(true);
  const [crossfadeEnabled, setCrossfadeEnabled] = useState<boolean>(true);
  const [crossfadeRatio, setCrossfadeRatio] = useState<number | null>(null);
  const [djSubtitle, setDjSubtitle] = useState<string>('');
  const [isPaused, setIsPaused] = useState<boolean>(false);

  const [quizMode, setQuizMode] = useState<boolean>(false);
  const [quizGuess, setQuizGuess] = useState<string>('');
  const [quizWinner, setQuizWinner] = useState<string | null>(null);
  const [quizScores, setQuizScores] = useState<Record<string, number>>({});
  const [quizHintVisible, setQuizHintVisible] = useState<boolean>(false);

  const [volume, setVolume] = useState<number>(100);
  const [isMuted, setIsMuted] = useState<boolean>(false);

  const [auroraColors, setAuroraColors] = useState<[string, string, string]>([
    '#d4af37',
    '#a855f7',
    '#38bdf8',
  ]);

  const accentColor =
    vibeSkin === 'winamp'
      ? '#34d399'
      : vibeSkin === 'cafe'
      ? '#eab308'
      : '#e5c158';

  const [tvMode, setTvMode] = useState<boolean>(false);
  const [showMiniPlayer, setShowMiniPlayer] = useState<boolean>(false);

  const [tvControlsVisible, setTvControlsVisible] = useState<boolean>(true);
  const [tvClock, setTvClock] = useState<string>('');
  const [isTvFullscreen, setIsTvFullscreen] = useState<boolean>(false);

  const [dedicationInput, setDedicationInput] = useState<string>('');
  const [dedicationMap, setDedicationMap] = useState<Record<string, string>>({});

  const [isMicOn, setIsMicOn] = useState<boolean>(false);
  const [activeSpeaker, setActiveSpeaker] = useState<string | null>(null);

  const [spectrumBars, setSpectrumBars] = useState<number[]>(new Array(20).fill(12));
  const [beatFlash, setBeatFlash] = useState<boolean>(false);
  const [fftLinked, setFftLinked] = useState<boolean>(false);

  const [gestureEnabled, setGestureEnabled] = useState<boolean>(false);
  const [detectedGesture, setDetectedGesture] = useState<string>('');

  const [progress, setProgress] = useState<{ current: number; duration: number }>({
    current: 0,
    duration: 0,
  });

  const [showLyrics, setShowLyrics] = useState<boolean>(true);
  const [syncedLyrics, setSyncedLyrics] = useState<LyricLine[]>([]);
  const [plainLyrics, setPlainLyrics] = useState<string>('');
  const [loadingLyrics, setLoadingLyrics] = useState<boolean>(false);
  const [lyricOffset, setLyricOffset] = useState<number>(0);

  const [soundToast, setSoundToast] = useState<string>('');
  const [partyMode, setPartyMode] = useState<boolean>(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [showWrapped, setShowWrapped] = useState(false);
  const [copied, setCopied] = useState(false);
  const [votedIds, setVotedIds] = useState<Record<string, 'up' | 'down'>>({});
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);

  const channelRef = useRef<any>(null);
  const playerRef = useRef<any>(null);
  const lastAnnouncedIdRef = useRef<string | null>(null);
  const djTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lyricContainerRef = useRef<HTMLDivElement | null>(null);
  const tvLyricContainerRef = useRef<HTMLDivElement | null>(null);
  const mainPlayerRef = useRef<HTMLElement | null>(null);
  const micAudioElementsRef = useRef<Record<string, HTMLAudioElement>>({});

  const isTransitioningRef = useRef<boolean>(false);
  const currentTrackRef = useRef<QueueItem | null>(null);
  const queueRef = useRef<QueueItem[]>([]);
  const playedHistoryRef = useRef<QueueItem[]>([]);
  const volumeRef = useRef<number>(100);
  const isMutedRef = useRef<boolean>(false);
  const lastKnownTimeRef = useRef<number>(0);
  const prevTrackIdRef = useRef<string | null>(null);
  const tvIdleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tvProgressSecondsRef = useRef<number>(0);
  const tvIsPausedRef = useRef<boolean>(false);
  const tvSeekHandlerRef = useRef<(time: number) => void>(() => {});
  const tvPlayHandlerRef = useRef<() => void>(() => {});

  const displayedQueue = [...queue].sort((a, b) => {
    const idxA = manualOrderIds.indexOf(a.id);
    const idxB = manualOrderIds.indexOf(b.id);
    if (idxA === -1 && idxB === -1) return 0;
    if (idxA === -1) return 1;
    if (idxB === -1) return -1;
    return idxA - idxB;
  });

  useEffect(() => {
    currentTrackRef.current = currentTrack;
  }, [currentTrack]);

  useEffect(() => {
    queueRef.current = displayedQueue;
  }, [displayedQueue]);

  useEffect(() => {
    playedHistoryRef.current = playedHistory;
  }, [playedHistory]);

  useEffect(() => {
    volumeRef.current = volume;
    isMutedRef.current = isMuted;
  }, [volume, isMuted]);

  const getEffectiveVolume = () => (isMutedRef.current ? 0 : volumeRef.current);

  useEffect(() => {
    if (!isHost || !currentTrack?.youtube_id) return;

    const isSameTrack = prevTrackIdRef.current === currentTrack.id;
    prevTrackIdRef.current = currentTrack.id;

    if (!isSameTrack) {
      lastKnownTimeRef.current = 0;
      setIsPaused(false);
      setProgress({ current: 0, duration: 0 });
    }

    const player = playerRef.current;
    if (!player) return;

    const resumeAt = isSameTrack ? lastKnownTimeRef.current : 0;

    const timer = setTimeout(() => {
      try {
        if (typeof player.loadVideoById === 'function') {
          player.loadVideoById({
            videoId: currentTrack.youtube_id,
            startSeconds: resumeAt > 0.5 ? resumeAt : 0,
            suggestedQuality: 'large',
          });
        } else if (typeof player.cueVideoById === 'function') {
          player.cueVideoById(currentTrack.youtube_id);
          if (resumeAt > 0.5) player.seekTo?.(resumeAt, true);
          player.playVideo?.();
        } else {
          if (resumeAt > 0.5) player.seekTo?.(resumeAt, true);
          player.playVideo?.();
        }
        player.setVolume?.(isTransitioningRef.current ? 0 : getEffectiveVolume());
      } catch (err) {
        console.error('Gagal memutar lagu:', err);
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [currentTrack?.id, currentTrack?.youtube_id, isHost]);

  const guestMicRef = useRef<Awaited<ReturnType<typeof startGuestWirelessMic>> | null>(null);
  const hostReceiversRef = useRef<
    Record<string, Awaited<ReturnType<typeof createHostMicReceiver>>>
  >({});
  const analyserRef = useRef<AnalyserNode | null>(null);
  const lastBeatTimeRef = useRef<number>(0);
  const webcamVideoRef = useRef<HTMLVideoElement | null>(null);
  const gestureCooldownRef = useRef<number>(0);

  const getPosterUrl = (youtubeId: string) =>
    `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`;

  const formatTime = (sec: number) => {
    if (!sec || isNaN(sec)) return '00:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const getTrackDedication = (track: QueueItem | null) => {
    if (!track) return '';
    return track.dedication || dedicationMap[track.id] || dedicationMap[track.youtube_id] || '';
  };

  const cycleVibeSkin = () => {
    const next = SKIN_META[vibeSkin].next;
    setVibeSkin(next);
    localStorage.setItem('jukebox_vibe_skin', next);
  };

  const startSongQuiz = () => {
    if (!isHost || !currentTrack) return;
    setQuizMode(true);
    setQuizWinner(null);
    setQuizHintVisible(false);
    setQuizGuess('');

    channelRef.current?.send({
      type: 'broadcast',
      event: 'quiz_state',
      payload: { active: true, winner: null, hint: false },
    });
  };

  const revealQuizHint = () => {
    if (!isHost || !quizMode) return;
    setQuizHintVisible(true);
    channelRef.current?.send({
      type: 'broadcast',
      event: 'quiz_state',
      payload: { active: true, winner: null, hint: true },
    });
  };

  const handleSubmitQuizGuess = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quizMode || !currentTrack || !quizGuess.trim()) return;

    const cleanAnswer = currentTrack.title
      .toLowerCase()
      .replace(/\(.*?\)|\[.*?\]/g, ' ')
      .replace(/\b(official|music|video|lyric|lyrics|audio|hd|4k|live|mv)\b/g, ' ')
      .replace(/[^\w\s]/g, ' ')
      .trim();

    const guess = quizGuess
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .trim();

    const answerTokens = cleanAnswer
      .split(/\s+/)
      .filter((w) => w.length >= 3);

    const matchedTokens = answerTokens.filter((token) => guess.includes(token));
    const isCorrect =
      guess.length >= 3 &&
      (cleanAnswer.includes(guess) ||
        (answerTokens.length > 0 &&
          matchedTokens.length >= Math.min(2, answerTokens.length)));

    if (isCorrect) {
      setQuizWinner(userName);
      setQuizMode(false);
      setQuizGuess('');
      setQuizScores((prev) => ({
        ...prev,
        [userName]: (prev[userName] || 0) + 1,
      }));

      channelRef.current?.send({
        type: 'broadcast',
        event: 'quiz_win',
        payload: { winner: userName, title: currentTrack.title },
      });
    } else {
      setSoundToast('❌ Belum tepat, coba tebak lagi!');
      setTimeout(() => setSoundToast(''), 1500);
    }
  };

  const handleVolumeChange = (nextVal: number) => {
    setVolume(nextVal);
    if (nextVal > 0 && isMuted) {
      setIsMuted(false);
    }
    if (isHost && playerRef.current?.setVolume) {
      playerRef.current.unMute?.();
      playerRef.current.setVolume(nextVal);
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (isHost && playerRef.current) {
      if (nextMuted) {
        playerRef.current.mute?.();
      } else {
        playerRef.current.unMute?.();
        playerRef.current.setVolume?.(volume);
      }
    }
  };

  const handleMoveQueueItem = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= displayedQueue.length) return;

    const nextList = [...displayedQueue];
    const [moved] = nextList.splice(index, 1);
    nextList.splice(targetIndex, 0, moved);
    setManualOrderIds(nextList.map((item) => item.id));
  };

  const cleanupMicAudioElement = (sender: string) => {
    const el = micAudioElementsRef.current[sender];
    if (el) {
      el.pause();
      el.srcObject = null;
      el.remove();
      delete micAudioElementsRef.current[sender];
    }
  };

  const attachRemoteMicStream = (sender: string, stream: MediaStream) => {
    cleanupMicAudioElement(sender);
    const audio = document.createElement('audio');
    audio.srcObject = stream;
    audio.autoplay = true;
    audio.setAttribute('playsinline', 'true');
    audio.muted = false;
    audio.volume = 1.0;
    document.body.appendChild(audio);
    micAudioElementsRef.current[sender] = audio;

    audio.play().catch(() => {
      const unlockOnce = () => {
        audio.play().catch(() => {});
        window.removeEventListener('touchstart', unlockOnce);
        window.removeEventListener('click', unlockOnce);
      };
      window.addEventListener('touchstart', unlockOnce, { once: true });
      window.addEventListener('click', unlockOnce, { once: true });
    });
  };

  const triggerAiDjAnnouncement = async (track: QueueItem) => {
    const shoutout = getTrackDedication(track);

    try {
      const res = await fetch('/api/dj', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: track.title,
          addedBy: track.added_by,
          dedication: shoutout,
        }),
      });
      const data = await res.json();
      const script =
        data?.script ||
        (shoutout
          ? `Lagu ${track.title} dari ${track.added_by}, titip salam: ${shoutout}!`
          : `Selanjutnya ada ${track.title}, request dari ${track.added_by}!`);

      setDjSubtitle(script);
      channelRef.current?.send({
        type: 'broadcast',
        event: 'dj_speech',
        payload: { script },
      });

      if (djTimerRef.current) clearTimeout(djTimerRef.current);
      djTimerRef.current = setTimeout(() => setDjSubtitle(''), 8500);

      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();

        setTimeout(() => {
          const utterance = new SpeechSynthesisUtterance(script);
          const voices = window.speechSynthesis.getVoices();
          const idVoice = voices.find((v) => v.lang.toLowerCase().includes('id'));
          if (idVoice) utterance.voice = idVoice;
          utterance.lang = 'id-ID';
          utterance.rate = 1.08;
          utterance.pitch = 1.05;

          const duckedVolume = Math.min(25, getEffectiveVolume());
          playerRef.current?.setVolume?.(duckedVolume);

          const safetyRestore = setTimeout(() => {
            playerRef.current?.setVolume?.(getEffectiveVolume());
          }, 9000);

          utterance.onend = () => {
            clearTimeout(safetyRestore);
            playerRef.current?.setVolume?.(getEffectiveVolume());
          };
          utterance.onerror = () => {
            clearTimeout(safetyRestore);
            playerRef.current?.setVolume?.(getEffectiveVolume());
          };

          window.speechSynthesis.speak(utterance);
        }, 120);
      }
    } catch (err) {
      console.error('AI DJ error:', err);
    }
  };

  useEffect(() => {
    if (!code) return;

    const savedSkin = localStorage.getItem('jukebox_vibe_skin') as VibeSkin | null;
    if (savedSkin && SKIN_META[savedSkin]) {
      setVibeSkin(savedSkin);
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
    }

    const savedName = localStorage.getItem('jukebox_user');
    if (!savedName) {
      const promptName = prompt('Masukkan nama panggilanmu untuk gabung room:');
      if (!promptName?.trim()) {
        router.push('/');
        return;
      }
      localStorage.setItem('jukebox_user', promptName.trim());
      setUserName(promptName.trim());
    } else {
      setUserName(savedName);
    }

    setIsHost(localStorage.getItem(`jukebox_host_${code}`) === 'true');
    setVotedIds(JSON.parse(localStorage.getItem(`jukebox_votes_${code}`) || '{}'));

    const initRoom = async () => {
      const { data: room, error } = await supabase
        .from('rooms')
        .select('*')
        .eq('code', code)
        .single();

      if (error || !room) {
        alert('Room tidak ditemukan!');
        router.push('/');
        return;
      }
      setRoomId(room.id);
      fetchQueue(room.id);
    };

    initRoom();

    return () => {
      guestMicRef.current?.stop();
      Object.values(hostReceiversRef.current).forEach((r) => r.close());
      Object.keys(micAudioElementsRef.current).forEach(cleanupMicAudioElement);
    };
  }, [code, router]);

  useEffect(() => {
    const handleScroll = () => {
      if (!mainPlayerRef.current) return;
      const rect = mainPlayerRef.current.getBoundingClientRect();
      setShowMiniPlayer(rect.bottom < 70);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!currentTrack) {
      setAuroraColors(['#d4af37', '#a855f7', '#38bdf8']);
      return;
    }

    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.src = getPosterUrl(currentTrack.youtube_id);

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = 24;
        canvas.height = 24;
        ctx.drawImage(img, 0, 0, 24, 24);
        const data = ctx.getImageData(0, 0, 24, 24).data;

        const samples: [number, number, number][] = [];
        for (let i = 0; i < data.length; i += 16) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const brightness = (r + g + b) / 3;
          if (brightness > 40 && brightness < 215) {
            samples.push([
              Math.min(255, Math.round(r * 1.12)),
              Math.min(255, Math.round(g * 1.12)),
              Math.min(255, Math.round(b * 1.12)),
            ]);
          }
        }

        if (samples.length >= 3) {
          const c1 = samples[0];
          const c2 = samples[Math.floor(samples.length / 2)];
          const c3 = samples[samples.length - 1];
          setAuroraColors([
            `rgb(${c1[0]}, ${c1[1]}, ${c1[2]})`,
            `rgb(${c2[0]}, ${c2[1]}, ${c2[2]})`,
            `rgb(${c3[0]}, ${c3[1]}, ${c3[2]})`,
          ]);
        }
      } catch {
        const hash = currentTrack.youtube_id
          .split('')
          .reduce((acc, c) => acc + c.charCodeAt(0), 0);
        setAuroraColors(FALLBACK_PALETTES[hash % FALLBACK_PALETTES.length]);
      }
    };

    img.onerror = () => {
      setAuroraColors(['#d4af37', '#a855f7', '#38bdf8']);
    };
  }, [currentTrack?.youtube_id]);

  const fetchQueue = async (rId: string) => {
    const { data } = await supabase
      .from('queue_items')
      .select('*')
      .eq('room_id', rId)
      .order('votes', { ascending: false })
      .order('created_at', { ascending: true });

    if (data) {
      const activeItems = data.filter((item) => !item.is_played);
      const historyItems = data
        .filter((item) => item.is_played)
        .sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );

      const playing = activeItems.find((item) => item.is_playing) || null;
      const upcoming = activeItems.filter((item) => !item.is_playing);

      setCurrentTrack(playing);
      setQueue(upcoming);
      setManualOrderIds((prev) =>
        prev.filter((id) => upcoming.some((item) => item.id === id))
      );
      setPlayedHistory(historyItems);

      if (
        localStorage.getItem(`jukebox_host_${code}`) === 'true' &&
        !playing &&
        upcoming.length > 0 &&
        !isTransitioningRef.current
      ) {
        isTransitioningRef.current = true;
        await playTrack(upcoming[0]);
        isTransitioningRef.current = false;
      }
    }
  };

  useEffect(() => {
    if (!roomId || !userName) return;

    const hostFlag = localStorage.getItem(`jukebox_host_${code}`) === 'true';

    const channel = supabase.channel(`room_${roomId}`, {
      config: {
        presence: {
          key: userName,
        },
      },
    });

    channel
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'queue_items',
          filter: `room_id=eq.${roomId}`,
        },
        () => {
          fetchQueue(roomId);
        }
      )
      .on('broadcast', { event: 'dedication_added' }, ({ payload }) => {
        setDedicationMap((prev) => ({
          ...prev,
          [payload.key]: payload.dedication,
        }));
      })
      .on('broadcast', { event: 'crossfade_status' }, ({ payload }) => {
        setCrossfadeRatio(payload.ratio);
      })
      .on('broadcast', { event: 'reaction' }, ({ payload }) => {
        spawnReaction(payload.emoji);
      })
      .on('broadcast', { event: 'beat_drop' }, () => {
        setBeatFlash(true);
        setTimeout(() => setBeatFlash(false), 160);
      })
      .on('broadcast', { event: 'quiz_state' }, ({ payload }) => {
        setQuizMode(Boolean(payload.active));
        setQuizWinner(payload.winner || null);
        setQuizHintVisible(Boolean(payload.hint));
      })
      .on('broadcast', { event: 'quiz_win' }, ({ payload }) => {
        setQuizWinner(payload.winner);
        setQuizMode(false);
        setQuizScores((prev) => ({
          ...prev,
          [payload.winner]: (prev[payload.winner] || 0) + 1,
        }));
        setSoundToast(`🎯 ${payload.winner} menebak lagu dengan tepat!`);
        setTimeout(() => setSoundToast(''), 3500);
      })
      .on('broadcast', { event: 'progress' }, ({ payload }) => {
        if (!hostFlag) {
          setProgress({
            current: payload.current,
            duration: payload.duration,
          });
          if (typeof payload.isPaused === 'boolean') {
            setIsPaused(payload.isPaused);
          }
        }
      })
      .on('broadcast', { event: 'toggle_play' }, ({ payload }) => {
        setIsPaused(payload.isPaused);
        if (hostFlag && playerRef.current) {
          if (payload.isPaused) {
            playerRef.current.pauseVideo?.();
          } else {
            playerRef.current.playVideo?.();
          }
        }
      })
      .on('broadcast', { event: 'seek' }, ({ payload }) => {
        if (hostFlag && playerRef.current?.seekTo) {
          lastKnownTimeRef.current = payload.time;
          playerRef.current.seekTo(payload.time, true);
          setProgress((prev) => ({ ...prev, current: payload.time }));
        }
      })
      .on('broadcast', { event: 'soundboard' }, ({ payload }) => {
        if (hostFlag) {
          playSoundEffect(payload.sound);
        }
        setSoundToast(`${payload.sender} memutar efek ${payload.label}!`);
        setTimeout(() => setSoundToast(''), 2500);
      })
      .on('broadcast', { event: 'dj_speech' }, ({ payload }) => {
        setDjSubtitle(payload.script);
        if (djTimerRef.current) clearTimeout(djTimerRef.current);
        djTimerRef.current = setTimeout(() => setDjSubtitle(''), 8500);
      })
      .on('broadcast', { event: 'mic_signal' }, async ({ payload }: { payload: MicSignalPayload }) => {
        if (payload.target === 'HOST') {
          if (payload.type === 'offer' && payload.sdp) {
            hostReceiversRef.current[payload.sender]?.close();
            setActiveSpeaker(payload.sender);
            if (hostFlag) {
              playerRef.current?.setVolume?.(Math.min(35, getEffectiveVolume()));
            }

            const receiver = await createHostMicReceiver(
              payload.sender,
              payload.sdp,
              (reply) => {
                channelRef.current?.send({
                  type: 'broadcast',
                  event: 'mic_signal',
                  payload: reply,
                });
              },
              (stream, _ctx, analyser) => {
                if (stream) {
                  attachRemoteMicStream(payload.sender, stream);
                }
                if (!fftLinked && analyser) {
                  analyserRef.current = analyser;
                }
              }
            );
            hostReceiversRef.current[payload.sender] = receiver;
          } else if (payload.type === 'ice' && payload.candidate) {
            await hostReceiversRef.current[payload.sender]?.handleIce(payload.candidate);
          } else if (payload.type === 'stop') {
            hostReceiversRef.current[payload.sender]?.close();
            delete hostReceiversRef.current[payload.sender];
            cleanupMicAudioElement(payload.sender);
            if (Object.keys(hostReceiversRef.current).length === 0) {
              setActiveSpeaker(null);
              if (hostFlag) {
                playerRef.current?.setVolume?.(getEffectiveVolume());
              }
            }
          }
        }

        if (payload.target === userName) {
          if (payload.type === 'answer' && payload.sdp) {
            await guestMicRef.current?.handleAnswer(payload.sdp);
          } else if (payload.type === 'ice' && payload.candidate) {
            await guestMicRef.current?.handleIce(payload.candidate);
          }
        }
      })
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const activeMembers: RoomMember[] = [];

        Object.values(state).forEach((presences: any) => {
          if (presences && presences.length > 0) {
            const user = presences[0];
            activeMembers.push({
              name: user.name,
              isHost: user.isHost,
            });
          }
        });

        activeMembers.sort((a, b) => Number(b.isHost) - Number(a.isHost));
        setMembers(activeMembers);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({
            name: userName,
            isHost: hostFlag,
          });
        }
      });

    channelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
    };
  }, [roomId, userName, code, fftLinked]);

  useEffect(() => {
    let animId: number;
    let phase = 0;

    const updateVisualizer = () => {
      if (analyserRef.current) {
        const bufferLength = analyserRef.current.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        analyserRef.current.getByteFrequencyData(dataArray);

        const bars: number[] = [];
        const step = Math.max(1, Math.floor(bufferLength / 20));
        for (let i = 0; i < 20; i++) {
          const val = dataArray[i * step] || 0;
          bars.push(Math.max(10, Math.round((val / 255) * 100)));
        }
        setSpectrumBars(bars);

        const bassEnergy = (dataArray[0] + dataArray[1] + dataArray[2]) / 3;
        const now = Date.now();
        if (bassEnergy > 210 && now - lastBeatTimeRef.current > 380) {
          lastBeatTimeRef.current = now;
          setBeatFlash(true);
          setTimeout(() => setBeatFlash(false), 150);

          if (isHost && partyMode) {
            channelRef.current?.send({
              type: 'broadcast',
              event: 'beat_drop',
              payload: {},
            });
          }
        }
      } else if (currentTrack && !isPaused) {
        phase += 0.16;
        const bars = Array.from({ length: 20 }, (_, i) => {
          const wave = Math.sin(phase + i * 0.45) * 30 + Math.cos(phase * 1.7 - i * 0.3) * 25;
          return Math.max(12, Math.min(95, Math.round(45 + wave)));
        });
        setSpectrumBars(bars);
      } else {
        setSpectrumBars(new Array(20).fill(10));
      }

      animId = requestAnimationFrame(updateVisualizer);
    };

    animId = requestAnimationFrame(updateVisualizer);
    return () => cancelAnimationFrame(animId);
  }, [currentTrack, isPaused, isHost, partyMode]);

  useEffect(() => {
    if (!isHost || !gestureEnabled) return;

    let active = true;
    let stream: MediaStream | null = null;
    let handsInstance: any = null;
    let animFrame: number;

    const initAirDj = async () => {
      try {
        const HandsClass = await loadMediaPipeHands();
        if (!active) return;

        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 320, height: 240, facingMode: 'user' },
        });

        if (webcamVideoRef.current) {
          webcamVideoRef.current.srcObject = stream;
          await webcamVideoRef.current.play();
        }

        handsInstance = new HandsClass({
          locateFile: (file: string) =>
            `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
        });

        handsInstance.setOptions({
          maxNumHands: 1,
          modelComplexity: 0,
          minDetectionConfidence: 0.65,
          minTrackingConfidence: 0.6,
        });

        handsInstance.onResults((results: any) => {
          if (!active) return;
          const landmarks = results.multiHandLandmarks?.[0];
          const gesture = detectHandGesture(landmarks);

          if (gesture) {
            const now = Date.now();
            if (now - gestureCooldownRef.current > 2400) {
              gestureCooldownRef.current = now;
              setDetectedGesture(GESTURE_LABELS[gesture]);
              setTimeout(() => setDetectedGesture(''), 2000);

              if (gesture === 'PALM') {
                handleTogglePlay();
              } else if (gesture === 'PEACE' || gesture === 'THUMBS_DOWN') {
                triggerCrossfadeNext();
              } else if (gesture === 'ROCK') {
                triggerSoundboard('airhorn', 'Airhorn');
                sendReaction('🤘');
              }
            }
          }
        });

        const processFrame = async () => {
          if (!active) return;
          if (
            webcamVideoRef.current &&
            webcamVideoRef.current.readyState >= 2 &&
            handsInstance
          ) {
            await handsInstance.send({ image: webcamVideoRef.current });
          }
          animFrame = requestAnimationFrame(processFrame);
        };

        processFrame();
      } catch (err) {
        console.error('Air-DJ Gesture error:', err);
        alert('Gagal mengaktifkan kamera untuk Air-DJ Gesture.');
        setGestureEnabled(false);
      }
    };

    initAirDj();

    return () => {
      active = false;
      cancelAnimationFrame(animFrame);
      stream?.getTracks().forEach((t) => t.stop());
      handsInstance?.close?.();
    };
  }, [isHost, gestureEnabled]);

  useEffect(() => {
    if (!currentTrack) return;

    if (isHost) {
      const interval = setInterval(async () => {
        if (
          !isTransitioningRef.current &&
          playerRef.current &&
          typeof playerRef.current.getCurrentTime === 'function'
        ) {
          const current = await playerRef.current.getCurrentTime();
          const duration = await playerRef.current.getDuration();
          const playerState = await playerRef.current.getPlayerState?.();
          const pausedNow = playerState === 2;

          lastKnownTimeRef.current = current;
          setProgress({ current, duration });
          setIsPaused(pausedNow);

          channelRef.current?.send({
            type: 'broadcast',
            event: 'progress',
            payload: { current, duration, isPaused: pausedNow },
          });

          const remaining = duration - current;
          if (
            crossfadeEnabled &&
            !pausedNow &&
            duration > 15 &&
            remaining > 0 &&
            remaining <= 3.5 &&
            queueRef.current.length > 0
          ) {
            triggerCrossfadeNext();
          } else if (
            !pausedNow &&
            duration > 5 &&
            remaining <= 0.6
          ) {
            isTransitioningRef.current = true;
            handleNextTrack().finally(() => {
              isTransitioningRef.current = false;
            });
          }
        }
      }, 400);

      return () => clearInterval(interval);
    } else {
      const smoothTicker = setInterval(() => {
        setProgress((prev) => {
          if (isPaused || !prev.duration || prev.current >= prev.duration) return prev;
          const nextCurrent = prev.current + 0.1;
          lastKnownTimeRef.current = nextCurrent;
          return { ...prev, current: nextCurrent };
        });
      }, 100);

      return () => clearInterval(smoothTicker);
    }
  }, [isHost, currentTrack, isPaused, crossfadeEnabled]);

  useEffect(() => {
    if (!currentTrack) {
      setSyncedLyrics([]);
      setPlainLyrics('');
      return;
    }

    setLyricOffset(0);
    setIsPaused(false);
    setQuizMode(false);
    setQuizWinner(null);
    setQuizHintVisible(false);
    setQuizGuess('');

    const fetchLyrics = async () => {
      setLoadingLyrics(true);
      setSyncedLyrics([]);
      setPlainLyrics('');

      try {
        const res = await fetch(
          `/api/lyrics?title=${encodeURIComponent(currentTrack.title)}`
        );
        const data = await res.json();
        setSyncedLyrics(data.synced || []);
        setPlainLyrics(data.plain || '');
      } catch {
        setSyncedLyrics([]);
        setPlainLyrics('');
      } finally {
        setLoadingLyrics(false);
      }
    };

    fetchLyrics();
  }, [currentTrack?.id]);

  const effectiveTime = progress.current + lyricOffset + 0.15;
  const activeLyricIndex = syncedLyrics.reduce((acc, line, idx) => {
    return effectiveTime >= line.time ? idx : acc;
  }, -1);

  useEffect(() => {
    if (tvMode && tvLyricContainerRef.current && activeLyricIndex >= 0) {
      const tvContainer = tvLyricContainerRef.current;
      const activeTvEl = tvContainer.children[activeLyricIndex] as HTMLElement | undefined;
      if (activeTvEl) {
        const targetTop =
          activeTvEl.offsetTop - tvContainer.clientHeight / 2 + activeTvEl.clientHeight / 2;
        tvContainer.scrollTo({
          top: Math.max(0, targetTop),
          behavior: 'smooth',
        });
      }
    }
  }, [activeLyricIndex, tvMode]);

  useEffect(() => {
    if (!isHost || !aiDjEnabled || !currentTrack) return;
    if (lastAnnouncedIdRef.current === currentTrack.id) return;

    lastAnnouncedIdRef.current = currentTrack.id;

    const waitTimer = setTimeout(() => {
      triggerAiDjAnnouncement(currentTrack);
    }, 350);

    return () => clearTimeout(waitTimer);
  }, [currentTrack?.id, isHost, aiDjEnabled]);

  const triggerCrossfadeNext = async () => {
    if (!isHost || isTransitioningRef.current) return;
    isTransitioningRef.current = true;

    try {
      if (!crossfadeEnabled || queueRef.current.length === 0) {
        await handleNextTrack();
        return;
      }

      const steps = 10;
      const stepDelay = 140;
      const startVol = getEffectiveVolume();

      for (let i = 1; i <= steps; i++) {
        const ratio = Math.round((i / steps) * 50);
        setCrossfadeRatio(ratio);
        channelRef.current?.send({
          type: 'broadcast',
          event: 'crossfade_status',
          payload: { ratio },
        });

        const vol = Math.max(0, Math.round(startVol - (i / steps) * startVol));
        playerRef.current?.setVolume?.(vol);
        await new Promise((r) => setTimeout(r, stepDelay));
      }

      await handleNextTrack();

      const targetVol = getEffectiveVolume();
      for (let i = 1; i <= steps; i++) {
        const ratio = Math.round(50 + (i / steps) * 50);
        setCrossfadeRatio(ratio);
        channelRef.current?.send({
          type: 'broadcast',
          event: 'crossfade_status',
          payload: { ratio },
        });

        const vol = Math.min(targetVol, Math.round((i / steps) * targetVol));
        playerRef.current?.setVolume?.(vol);
        await new Promise((r) => setTimeout(r, 120));
      }
    } finally {
      playerRef.current?.setVolume?.(getEffectiveVolume());
      setCrossfadeRatio(null);
      channelRef.current?.send({
        type: 'broadcast',
        event: 'crossfade_status',
        payload: { ratio: null },
      });
      isTransitioningRef.current = false;
    }
  };

  const handleToggleWirelessMic = async () => {
    if (isMicOn) {
      guestMicRef.current?.stop();
      guestMicRef.current = null;
      channelRef.current?.send({
        type: 'broadcast',
        event: 'mic_signal',
        payload: { type: 'stop', sender: userName, target: 'HOST' },
      });
      setIsMicOn(false);
      return;
    }

    try {
      const micSession = await startGuestWirelessMic(userName, (payload) => {
        channelRef.current?.send({
          type: 'broadcast',
          event: 'mic_signal',
          payload,
        });
      });
      guestMicRef.current = micSession;
      setIsMicOn(true);
    } catch (err) {
      console.error('Mic error:', err);
      alert('Izin mikrofon ditolak atau pastikan aplikasi dibuka lewat HTTPS di HP.');
    }
  };

  const handleLinkTabAudioFFT = async () => {
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });

      const audioTracks = displayStream.getAudioTracks();
      if (audioTracks.length === 0) {
        displayStream.getTracks().forEach((t) => t.stop());
        alert('Centang "Share tab audio" saat memilih tab browser agar bass terdeteksi!');
        return;
      }

      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(new MediaStream([audioTracks[0]]));
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      source.connect(analyser);

      analyserRef.current = analyser;
      setFftLinked(true);

      audioTracks[0].onended = () => {
        analyserRef.current = null;
        setFftLinked(false);
        displayStream.getTracks().forEach((t) => t.stop());
      };
    } catch {
      // Pengguna membatalkan dialog
    }
  };

  const handleTogglePlay = () => {
    const nextPaused = !isPaused;
    setIsPaused(nextPaused);

    if (isHost && playerRef.current) {
      if (nextPaused) {
        playerRef.current.pauseVideo?.();
      } else {
        playerRef.current.playVideo?.();
      }
    }

    channelRef.current?.send({
      type: 'broadcast',
      event: 'toggle_play',
      payload: { isPaused: nextPaused },
    });
  };

  const handleSeekTo = (targetTime: number) => {
    if (!progress.duration) return;
    const clamped = Math.max(0, Math.min(progress.duration - 1, targetTime));

    lastKnownTimeRef.current = clamped;
    setProgress((prev) => ({ ...prev, current: clamped }));

    if (isHost && playerRef.current?.seekTo) {
      playerRef.current.seekTo(clamped, true);
    }

    channelRef.current?.send({
      type: 'broadcast',
      event: 'seek',
      payload: { time: clamped },
    });
  };

  useEffect(() => {
    tvProgressSecondsRef.current = progress.current;
  }, [progress]);

  useEffect(() => {
    tvIsPausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    tvSeekHandlerRef.current = handleSeekTo;
    tvPlayHandlerRef.current = handleTogglePlay;
  });

  // Redam audio player utama saat TV Mode + Mode Video aktif agar tidak tumpang tindih
  useEffect(() => {
    if (!isHost || !playerRef.current) return;
    if (tvMode && showVideo) {
      playerRef.current.mute?.();
    } else if (!isMutedRef.current) {
      playerRef.current.unMute?.();
      playerRef.current.setVolume?.(volumeRef.current);
    }
  }, [tvMode, showVideo, isHost]);

  const wakeTvControls = () => {
    setTvControlsVisible(true);
    if (tvIdleTimerRef.current) clearTimeout(tvIdleTimerRef.current);
    tvIdleTimerRef.current = setTimeout(() => {
      if (!tvIsPausedRef.current) {
        setTvControlsVisible(false);
      }
    }, 4500);
  };

  const exitTvMode = () => {
    setTvMode(false);
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      const exitPromise = document.exitFullscreen?.();
      exitPromise?.catch(() => {});
    }
  };

  const toggleTvFullscreen = () => {
    try {
      if (document.fullscreenElement) {
        const exitPromise = document.exitFullscreen?.();
        exitPromise?.catch(() => {});
      } else {
        const requestPromise = document.documentElement.requestFullscreen?.();
        requestPromise?.catch(() => {});
      }
    } catch {
      // Browser tidak mendukung Fullscreen API
    }
  };

  const handleTvSurfaceTap = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, input, a, [data-tv-interactive]')) return;
    wakeTvControls();
  };

  useEffect(() => {
    if (!tvMode) {
      if (tvIdleTimerRef.current) clearTimeout(tvIdleTimerRef.current);
      setTvControlsVisible(true);
      return;
    }
    if (tvIsPausedRef.current || isPaused) {
      if (tvIdleTimerRef.current) clearTimeout(tvIdleTimerRef.current);
      setTvControlsVisible(true);
    } else {
      wakeTvControls();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tvMode, isPaused]);

  useEffect(() => {
    const syncFullscreen = () => setIsTvFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, []);

  useEffect(() => {
    if (!tvMode) return;
    const tick = () =>
      setTvClock(
        new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
      );
    tick();
    const clockInterval = setInterval(tick, 15000);
    return () => clearInterval(clockInterval);
  }, [tvMode]);

  useEffect(() => {
    if (!tvMode) return;
    const onTvKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ') {
        e.preventDefault();
        tvPlayHandlerRef.current();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        tvSeekHandlerRef.current(tvProgressSecondsRef.current - 10);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        tvSeekHandlerRef.current(tvProgressSecondsRef.current + 10);
      } else if (e.key === 'Escape') {
        exitTvMode();
      } else if (e.key === 'f' || e.key === 'F') {
        toggleTvFullscreen();
      }
    };
    window.addEventListener('keydown', onTvKeyDown);
    return () => window.removeEventListener('keydown', onTvKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tvMode]);

  const triggerSoundboard = (sound: SoundEffectType, label: string) => {
    if (isHost) {
      playSoundEffect(sound);
    }
    setSoundToast(`${userName} memutar efek ${label}!`);
    setTimeout(() => setSoundToast(''), 2500);

    channelRef.current?.send({
      type: 'broadcast',
      event: 'soundboard',
      payload: { sound, label, sender: userName },
    });
  };

  const spawnReaction = (emoji: string) => {
    const id = Math.random().toString(36).substring(2, 9);
    const left = Math.floor(Math.random() * 75) + 10;
    setReactions((prev) => [...prev, { id, emoji, left }]);
    setTimeout(() => {
      setReactions((prev) => prev.filter((r) => r.id !== id));
    }, 2500);
  };

  const sendReaction = (emoji: string) => {
    spawnReaction(emoji);
    channelRef.current?.send({
      type: 'broadcast',
      event: 'reaction',
      payload: { emoji },
    });
  };

  const playTrack = async (track: QueueItem) => {
    lastKnownTimeRef.current = 0;
    setProgress({ current: 0, duration: 0 });
    setIsPaused(false);
    setCurrentTrack({ ...track, is_playing: true });
    setQueue((prev) => prev.filter((q) => q.id !== track.id));
    setManualOrderIds((prev) => prev.filter((id) => id !== track.id));

    await supabase
      .from('queue_items')
      .update({ is_playing: true, is_played: false })
      .eq('id', track.id);
  };

  const handleNextTrack = async () => {
    const finishedTrack = currentTrackRef.current;
    const upcomingQueue = queueRef.current;

    const safetyTimer = setTimeout(() => {
      isTransitioningRef.current = false;
    }, 8000);

    try {
      if (finishedTrack) {
        await supabase
          .from('queue_items')
          .update({ is_playing: false, is_played: true })
          .eq('id', finishedTrack.id);
      }

      if (upcomingQueue.length > 0) {
        await playTrack(upcomingQueue[0]);
        if (roomId) await fetchQueue(roomId);
        return;
      }

      if (isHost && autoPlayEnabled && finishedTrack && roomId) {
        try {
          const rawTitle = finishedTrack.title
            .replace(/\(.*?\)|\[.*?\]/g, ' ')
            .replace(
              /\b(official|music|video|lyric|lyrics|audio|hd|4k|live|mv|visualizer)\b/gi,
              ' '
            )
            .replace(/[^\w\s-]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();

          const lowerTitle = finishedTrack.title.toLowerCase();
          const detectedVibes: string[] = [];
          if (/galau|sakit|sedih|kecewa|hujan|sendiri|luka|baper|mellow/.test(lowerTitle)) {
            detectedVibes.push('galau');
          }
          if (/remix|dj|jedag|bass|club|house|breakbeat/.test(lowerTitle)) {
            detectedVibes.push('remix');
          }
          if (/rock|punk|metal|grunge|band|indie/.test(lowerTitle)) {
            detectedVibes.push('band indie');
          }
          if (/rap|hip hop|hiphop|trap/.test(lowerTitle)) {
            detectedVibes.push('hip hop');
          }
          if (/koplo|dangdut|ambyar|campursari/.test(lowerTitle)) {
            detectedVibes.push('koplo');
          }

          const mainSubject = rawTitle.split(/[-–—|]/)[0]?.trim() || rawTitle;
          const vibeTag = detectedVibes[0] || 'pop';

          const queryCandidates = [
            `${mainSubject} lagu sejenis ${vibeTag}`,
            `rekomendasi lagu ${vibeTag} terbaru`,
            `${vibeTag} playlist hits`,
            `${rawTitle} similar songs`,
          ];
          const chosenQuery =
            queryCandidates[Math.floor(Math.random() * queryCandidates.length)];

          const res = await fetch(
            `/api/search?q=${encodeURIComponent(chosenQuery)}`
          );
          const results: SearchResult[] = await res.json();

          const blockedIds = new Set([
            finishedTrack.youtube_id,
            ...queueRef.current.map((q) => q.youtube_id),
            ...playedHistoryRef.current.slice(0, 25).map((h) => h.youtube_id),
          ]);

          const normalizedFinishedWords = new Set(
            rawTitle
              .toLowerCase()
              .split(/\s+/)
              .filter((w) => w.length > 2)
          );

          const safeResults = Array.isArray(results) ? results : [];
          const candidates = safeResults.filter((item) => {
            if (!item?.youtube_id || blockedIds.has(item.youtube_id)) return false;

            const itemWords = item.title
              .toLowerCase()
              .replace(/[^\w\s]/g, ' ')
              .split(/\s+/)
              .filter((w) => w.length > 2);

            const overlap = itemWords.filter((w) => normalizedFinishedWords.has(w)).length;
            const similarityRatio =
              itemWords.length > 0 ? overlap / itemWords.length : 0;

            return similarityRatio < 0.7;
          });

          const pool =
            candidates.length > 0
              ? candidates
              : safeResults.filter((r) => r?.youtube_id && !blockedIds.has(r.youtube_id));
          const topSlice = pool.slice(0, 6);
          const nextRec =
            topSlice.length > 0
              ? topSlice[Math.floor(Math.random() * topSlice.length)]
              : null;

          if (nextRec) {
            const { data: inserted } = await supabase
              .from('queue_items')
              .insert([
                {
                  room_id: roomId,
                  youtube_id: nextRec.youtube_id,
                  title: nextRec.title,
                  added_by: `Auto-DJ (${vibeTag}) 🤖`,
                  votes: 1,
                  is_playing: true,
                },
              ])
              .select()
              .single();

            if (inserted) {
              lastKnownTimeRef.current = 0;
              setCurrentTrack(inserted);
            }
          } else {
            setCurrentTrack(null);
          }
        } catch (err) {
          console.error('Auto-play error:', err);
          setCurrentTrack(null);
        }
      } else {
        setCurrentTrack(null);
      }

      if (roomId) await fetchQueue(roomId);
    } finally {
      clearTimeout(safetyTimer);
      isTransitioningRef.current = false;
    }
  };

  const handleDeleteTrack = async (item: QueueItem) => {
    await supabase.from('queue_items').delete().eq('id', item.id);
    setQueue((prev) => prev.filter((q) => q.id !== item.id));
    setManualOrderIds((prev) => prev.filter((id) => id !== item.id));
  };

  const runSearch = async (rawQuery: string) => {
    const q = rawQuery.trim();
    if (!q) {
      setSearchResults([]);
      return;
    }

    const ytMatch = q.match(
      /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/
    );
    if (ytMatch) return;

    setSearching(true);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      setSearchResults(Array.isArray(data) ? data : []);
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(() => {
      runSearch(searchQuery);
    }, 500);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    const ytMatch = searchQuery.match(
      /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/
    );
    if (ytMatch) {
      setSearching(true);
      await addSongToQueue(ytMatch[1], `Lagu dari Link (${ytMatch[1]})`);
      setSearchQuery('');
      setSearching(false);
      return;
    }

    await runSearch(searchQuery);
  };

  const addSongToQueue = async (youtube_id: string, title: string) => {
    if (!roomId) return;
    const cleanDedication = dedicationInput.trim();

    const basePayload = {
      room_id: roomId,
      youtube_id,
      title,
      added_by: userName,
      votes: 1,
      is_played: false,
      is_playing: false,
    };

    const { data, error } = await supabase
      .from('queue_items')
      .insert([cleanDedication ? { ...basePayload, dedication: cleanDedication } : basePayload])
      .select()
      .single();

    if (error && cleanDedication) {
      const { data: fallbackData } = await supabase
        .from('queue_items')
        .insert([basePayload])
        .select()
        .single();

      if (fallbackData) {
        setDedicationMap((prev) => ({
          ...prev,
          [fallbackData.id]: cleanDedication,
          [youtube_id]: cleanDedication,
        }));
        channelRef.current?.send({
          type: 'broadcast',
          event: 'dedication_added',
          payload: { key: fallbackData.id, dedication: cleanDedication },
        });
      }
    } else if (data && cleanDedication) {
      setDedicationMap((prev) => ({
        ...prev,
        [data.id]: cleanDedication,
        [youtube_id]: cleanDedication,
      }));
      channelRef.current?.send({
        type: 'broadcast',
        event: 'dedication_added',
        payload: { key: data.id, dedication: cleanDedication },
      });
    }

    setSearchResults([]);
    setSearchQuery('');
    setDedicationInput('');
    await fetchQueue(roomId);
  };

  const handleVote = async (item: QueueItem, direction: 'up' | 'down') => {
    if (votedIds[item.id] === direction) return;

    const prevVote = votedIds[item.id];
    let delta = direction === 'up' ? 1 : -1;
    if (prevVote) delta *= 2;

    const newVotes = item.votes + delta;
    const updatedVoted = { ...votedIds, [item.id]: direction };
    setVotedIds(updatedVoted);
    localStorage.setItem(`jukebox_votes_${code}`, JSON.stringify(updatedVoted));

    if (item.is_playing && newVotes <= -3 && isHost) {
      triggerCrossfadeNext();
      return;
    }

    await supabase
      .from('queue_items')
      .update({ votes: newVotes })
      .eq('id', item.id);
  };

  const copyRoomLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getWrappedStats = () => {
    const allTracks = [...playedHistory, ...(currentTrack ? [currentTrack] : []), ...queue].filter(
      (t) => t.added_by !== 'Auto-DJ 🤖'
    );
    const userScores: Record<string, { votes: number; count: number }> = {};

    allTracks.forEach((t) => {
      if (!userScores[t.added_by]) {
        userScores[t.added_by] = { votes: 0, count: 0 };
      }
      userScores[t.added_by].votes += t.votes;
      userScores[t.added_by].count += 1;
    });

    const entries = Object.entries(userScores);
    const mvp = entries.sort((a, b) => b[1].votes - a[1].votes)[0] || null;
    const worst =
      entries.length > 1 ? [...entries].sort((a, b) => a[1].votes - b[1].votes)[0] : null;

    return { mvp, worst, totalPlayed: playedHistory.length };
  };

  const wrappedStats = getWrappedStats();
  const roomUrl = typeof window !== 'undefined' ? window.location.href : '';
  const progressPercent =
    progress.duration > 0 ? Math.min(100, (progress.current / progress.duration) * 100) : 0;
  const activeDedication = getTrackDedication(currentTrack);

  const displayTrack = currentTrack
    ? quizMode
      ? {
          ...currentTrack,
          title: '??? (Tebak Judul Lagu Ini!)',
          dedication: null,
        }
      : currentTrack
    : null;

  const displaySyncedLyrics = quizMode ? [] : syncedLyrics;
  const displayPlainLyrics = quizMode
    ? 'Lirik disembunyikan selama ronde Tebak Lagu Kilat berlangsung.'
    : plainLyrics;

  const bassGlow = Math.min(
    1,
    (spectrumBars[0] + spectrumBars[1] + spectrumBars[2]) / 300
  );

  const rootSkinClass =
    vibeSkin === 'winamp'
      ? 'bg-[#070d0b] text-emerald-50 selection:bg-emerald-400/20'
      : vibeSkin === 'cafe'
      ? 'bg-[#0e0b07] text-amber-50 selection:bg-amber-400/20'
      : 'bg-[#09090c] text-zinc-100 selection:bg-amber-300/20';

  const cardSkinClass =
    vibeSkin === 'winamp'
      ? 'bg-[#0c1713]/75 backdrop-blur-2xl border border-emerald-400/15 shadow-[0_12px_40px_rgba(0,0,0,0.45)]'
      : vibeSkin === 'cafe'
      ? 'bg-[#17120c]/80 backdrop-blur-2xl border border-amber-300/15 shadow-[0_12px_40px_rgba(0,0,0,0.5)]'
      : 'bg-zinc-900/55 backdrop-blur-2xl border border-white/[0.08] shadow-[0_12px_40px_rgba(0,0,0,0.45)]';

  const onPlayerReady: YouTubeProps['onReady'] = (event) => {
    playerRef.current = event.target;
    event.target.setPlaybackQuality('large');

    if (lastKnownTimeRef.current > 0.5 && typeof event.target.seekTo === 'function') {
      event.target.seekTo(lastKnownTimeRef.current, true);
    }

    if (isTransitioningRef.current) {
      event.target.setVolume(0);
    } else if (isMutedRef.current) {
      event.target.mute();
    } else {
      event.target.setVolume(volumeRef.current);
    }
  };

  const onPlayerStateChange: YouTubeProps['onStateChange'] = (event) => {
    event.target.setPlaybackQuality('large');
    if (event.data === 2) setIsPaused(true);
    if (event.data === 1) setIsPaused(false);
    if (event.data === 0 && isHost && !isTransitioningRef.current) {
      isTransitioningRef.current = true;
      handleNextTrack().finally(() => {
        isTransitioningRef.current = false;
      });
    }
  };

  return (
    <main
      className={`min-h-screen relative overflow-x-clip transition-colors duration-700 ${
        partyMode ? 'bg-[#110b22] text-zinc-100' : rootSkinClass
      }`}
      style={{
        paddingBottom: 'calc(10.5rem + env(safe-area-inset-bottom))',
      }}
    >
      <RoomBackground
        vibeSkin={vibeSkin}
        partyMode={partyMode}
        isPaused={isPaused}
        auroraColors={auroraColors}
        accentColor={accentColor}
        beatFlash={beatFlash}
        reactions={reactions}
        soundToast={soundToast}
        detectedGesture={detectedGesture}
        isHost={isHost}
        gestureEnabled={gestureEnabled}
        webcamVideoRef={webcamVideoRef}
      />

      <RoomHeader
        code={code}
        userName={userName}
        vibeSkin={vibeSkin}
        skinMeta={SKIN_META}
        accentColor={accentColor}
        channel={channelRef.current}
        isHost={isHost}
        hasCurrentTrack={Boolean(currentTrack)}
        gestureEnabled={gestureEnabled}
        setGestureEnabled={setGestureEnabled}
        setTvMode={setTvMode}
        partyMode={partyMode}
        setPartyMode={setPartyMode}
        setShowWrapped={setShowWrapped}
        copied={copied}
        copyRoomLink={copyRoomLink}
        setShowQr={setShowQr}
        cycleVibeSkin={cycleVibeSkin}
        onBeforeLeave={async () => {
          if (isMicOn) {
            guestMicRef.current?.stop();
            guestMicRef.current = null;
            channelRef.current?.send({
              type: 'broadcast',
              event: 'mic_signal',
              payload: { type: 'stop', sender: userName, target: 'HOST' },
            });
          }
          await channelRef.current?.untrack?.().catch(() => {});
        }}
      />

      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-4 sm:pt-6 space-y-4 sm:space-y-5 relative z-10">
        <RoomMembersBar
          members={members}
          activeSpeaker={activeSpeaker}
          accentColor={accentColor}
          cardSkinClass={cardSkinClass}
          crossfadeRatio={crossfadeRatio}
          djSubtitle={djSubtitle}
        />

        {currentTrack && (quizMode || quizWinner || isHost) && (
          <div className={`${cardSkinClass} rounded-2xl p-4 sm:p-5 space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className="inline-block w-2 h-2 rounded-full"
                  style={{ backgroundColor: accentColor }}
                />
                <span className="text-xs sm:text-sm font-medium tracking-wide text-zinc-100">
                  Tebak Lagu Kilat
                </span>
                {quizWinner && (
                  <span className="px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-[11px] font-medium text-amber-200">
                    Kuping Tajam · {quizWinner}
                  </span>
                )}
              </div>

              {isHost && (
                <div className="flex items-center gap-2">
                  {!quizMode ? (
                    <button
                      type="button"
                      onClick={startSongQuiz}
                      className="px-3 py-1.5 rounded-xl text-xs font-medium bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-zinc-100 transition-colors"
                    >
                      Mulai Tebak
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={revealQuizHint}
                      className="px-3 py-1.5 rounded-xl text-xs font-medium bg-amber-400/15 hover:bg-amber-400/25 border border-amber-300/25 text-amber-200 transition-colors"
                    >
                      Buka Clue
                    </button>
                  )}
                </div>
              )}
            </div>

            {quizMode && (
              <>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Judul &amp; lirik disamarkan sementara ·{' '}
                  <span className="text-zinc-200 font-mono">
                    {quizHintVisible
                      ? `${currentTrack.title.length} huruf · awalan "${currentTrack.title.slice(0, 2)}..."`
                      : 'Simak intro lagunya'}
                  </span>
                </p>

                <form onSubmit={handleSubmitQuizGuess} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={quizGuess}
                    onChange={(e) => setQuizGuess(e.target.value)}
                    placeholder="Ketik judul lagu atau penyanyinya..."
                    className="flex-1 rounded-xl bg-black/40 border border-white/10 px-3.5 py-2.5 text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-white/25 transition-colors"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-zinc-950 tracking-wide transition-opacity hover:opacity-90 shrink-0"
                    style={{ backgroundColor: accentColor }}
                  >
                    Tebak
                  </button>
                </form>
              </>
            )}

            {Object.keys(quizScores).length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1 border-t border-white/[0.06]">
                {Object.entries(quizScores)
                  .sort((a, b) => b[1] - a[1])
                  .map(([player, score]) => (
                    <span
                      key={player}
                      className="text-[11px] px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-zinc-300"
                    >
                      {player} · {score} pts
                    </span>
                  ))}
              </div>
            )}
          </div>
        )}

        <NowPlayingSection
          mainPlayerRef={mainPlayerRef}
          cardSkinClass={cardSkinClass}
          vibeSkin={vibeSkin}
          accentColor={accentColor}
          code={code}
          isPaused={isPaused}
          currentTrack={displayTrack}
          isHost={isHost}
          showLyrics={showLyrics}
          setShowLyrics={setShowLyrics}
          fftLinked={fftLinked}
          handleLinkTabAudioFFT={handleLinkTabAudioFFT}
          crossfadeEnabled={crossfadeEnabled}
          setCrossfadeEnabled={setCrossfadeEnabled}
          aiDjEnabled={aiDjEnabled}
          setAiDjEnabled={setAiDjEnabled}
          triggerAiDjAnnouncement={triggerAiDjAnnouncement}
          autoPlayEnabled={autoPlayEnabled}
          setAutoPlayEnabled={setAutoPlayEnabled}
          showVideo={showVideo}
          setShowVideo={setShowVideo}
          triggerCrossfadeNext={triggerCrossfadeNext}
          onPlayerReady={onPlayerReady}
          onPlayerStateChange={onPlayerStateChange}
          getPosterUrl={getPosterUrl}
          spectrumBars={spectrumBars}
          activeDedication={quizMode ? '' : activeDedication}
          handleSeekTo={handleSeekTo}
          progress={progress}
          handleTogglePlay={handleTogglePlay}
          formatTime={formatTime}
          isMuted={isMuted}
          volume={volume}
          handleToggleMute={handleToggleMute}
          handleVolumeChange={handleVolumeChange}
          syncedLyrics={displaySyncedLyrics}
          lyricOffset={lyricOffset}
          setLyricOffset={setLyricOffset}
          lyricContainerRef={lyricContainerRef}
          loadingLyrics={loadingLyrics}
          activeLyricIndex={activeLyricIndex}
          plainLyrics={displayPlainLyrics}
          votedIds={votedIds}
          handleVote={handleVote}
        />

        <SongSearchSection
          accentColor={accentColor}
          cardSkinClass={cardSkinClass}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          setSearchResults={setSearchResults}
          searching={searching}
          handleSearch={handleSearch}
          dedicationInput={dedicationInput}
          setDedicationInput={setDedicationInput}
          searchResults={searchResults}
          addSongToQueue={addSongToQueue}
          getPosterUrl={getPosterUrl}
        />

        <QueueSection
          displayedQueue={displayedQueue}
          isHost={isHost}
          userName={userName}
          accentColor={accentColor}
          cardSkinClass={cardSkinClass}
          votedIds={votedIds}
          getTrackDedication={getTrackDedication}
          getPosterUrl={getPosterUrl}
          handleMoveQueueItem={handleMoveQueueItem}
          handleVote={handleVote}
          handleDeleteTrack={handleDeleteTrack}
        />
      </div>

      <BottomRoomDock
        showMiniPlayer={showMiniPlayer}
        currentTrack={displayTrack}
        tvMode={tvMode}
        cardSkinClass={cardSkinClass}
        getPosterUrl={getPosterUrl}
        formatTime={formatTime}
        progress={progress}
        progressPercent={progressPercent}
        accentColor={accentColor}
        isPaused={isPaused}
        handleTogglePlay={handleTogglePlay}
        isHost={isHost}
        triggerCrossfadeNext={triggerCrossfadeNext}
        soundButtons={SOUND_BUTTONS}
        triggerSoundboard={triggerSoundboard}
        isMicOn={isMicOn}
        handleToggleWirelessMic={handleToggleWirelessMic}
        sendReaction={sendReaction}
      />

      <TvStageModal
        tvMode={tvMode}
        showVideo={showVideo}
        onToggleTvVideo={() => setShowVideo((prev) => !prev)}
        currentTrack={displayTrack}
        tvControlsVisible={tvControlsVisible}
        isPaused={isPaused}
        wakeTvControls={wakeTvControls}
        handleTvSurfaceTap={handleTvSurfaceTap}
        getPosterUrl={getPosterUrl}
        tvGrainUrl={TV_GRAIN_URL}
        beatFlash={beatFlash}
        accentColor={accentColor}
        code={code}
        members={members}
        tvClock={tvClock}
        getInitial={getInitial}
        isTvFullscreen={isTvFullscreen}
        toggleTvFullscreen={toggleTvFullscreen}
        exitTvMode={exitTvMode}
        bassGlow={bassGlow}
        activeDedication={quizMode ? '' : activeDedication}
        spectrumBars={spectrumBars}
        tvLyricContainerRef={tvLyricContainerRef}
        loadingLyrics={loadingLyrics}
        syncedLyrics={displaySyncedLyrics}
        activeLyricIndex={activeLyricIndex}
        handleSeekTo={handleSeekTo}
        lyricOffset={lyricOffset}
        djSubtitle={djSubtitle}
        displayedQueue={displayedQueue}
        progress={progress}
        progressPercent={progressPercent}
        formatTime={formatTime}
        activeSpeaker={activeSpeaker}
        isHost={isHost}
        isMuted={isMuted}
        volume={volume}
        handleToggleMute={handleToggleMute}
        handleVolumeChange={handleVolumeChange}
        handleTogglePlay={handleTogglePlay}
        triggerCrossfadeNext={triggerCrossfadeNext}
        roomUrl={roomUrl}
      />

      <RoomModals
        code={code}
        roomUrl={roomUrl}
        accentColor={accentColor}
        showQr={showQr}
        setShowQr={setShowQr}
        showWrapped={showWrapped}
        setShowWrapped={setShowWrapped}
        wrappedStats={wrappedStats}
        playedHistory={playedHistory}
        getPosterUrl={getPosterUrl}
      />
    </main>
  );
}

export default function RoomPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#09090c] text-zinc-400 flex items-center justify-center text-sm font-mono">
          Memuat room...
        </main>
      }
    >
      <RoomContent />
    </Suspense>
  );
}