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
import YouTube, { YouTubeProps } from 'react-youtube';
import { QRCodeSVG } from 'qrcode.react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  Plus,
  ChevronUp,
  ChevronDown,
  ArrowUp,
  ArrowDown,
  SkipForward,
  QrCode,
  Music,
  X,
  Copy,
  Check,
  Users,
  Crown,
  Trash2,
  Video,
  Disc3,
  Radio,
  Sparkles,
  Trophy,
  Flame,
  ThumbsDown,
  Mic2,
  Mic,
  MicOff,
  Lightbulb,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  Play,
  Pause,
  Maximize2,
  Minimize2,
  Hand,
  Activity,
  MessageSquareHeart,
  SlidersHorizontal,
  Palette,
} from 'lucide-react';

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
  aurora: { label: 'Aurora', next: 'winamp' },
  winamp: { label: 'Winamp 98', next: 'cafe' },
  cafe: { label: 'Vinyl Café', next: 'aurora' },
};

const SOUND_BUTTONS: { id: SoundEffectType; label: string; emoji: string }[] = [
  { id: 'airhorn', label: 'Airhorn', emoji: '📣' },
  { id: 'badumtss', label: 'Ba-Dum-Tss', emoji: '🥁' },
  { id: 'cricket', label: 'Garing', emoji: '🦗' },
  { id: 'sad', label: 'Sedih', emoji: '🎺' },
];

const FALLBACK_PALETTES: [string, string, string][] = [
  ['#10b981', '#06b6d4', '#3b82f6'],
  ['#8b5cf6', '#ec4899', '#6366f1'],
  ['#f59e0b', '#ef4444', '#ec4899'],
  ['#06b6d4', '#3b82f6', '#8b5cf6'],
];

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

  const [volume, setVolume] = useState<number>(100);
  const [isMuted, setIsMuted] = useState<boolean>(false);

  const [auroraColors, setAuroraColors] = useState<[string, string, string]>([
    '#10b981',
    '#06b6d4',
    '#3b82f6',
  ]);

  const accentColor =
    vibeSkin === 'winamp'
      ? '#22c55e'
      : vibeSkin === 'cafe'
      ? '#f59e0b'
      : auroraColors[0];

  const [tvMode, setTvMode] = useState<boolean>(false);
  const [showMiniPlayer, setShowMiniPlayer] = useState<boolean>(false);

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
      setAuroraColors(['#10b981', '#06b6d4', '#3b82f6']);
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
          if (brightness > 35 && brightness < 225) {
            samples.push([
              Math.min(255, Math.round(r * 1.18)),
              Math.min(255, Math.round(g * 1.18)),
              Math.min(255, Math.round(b * 1.18)),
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
      setAuroraColors(['#10b981', '#06b6d4', '#3b82f6']);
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
          }
        }
      }, 400);

      return () => clearInterval(interval);
    } else {
      const smoothTicker = setInterval(() => {
        setProgress((prev) => {
          if (isPaused || !prev.duration || prev.current >= prev.duration) return prev;
          return { ...prev, current: prev.current + 0.1 };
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

  const effectiveTime = progress.current + lyricOffset;
  const activeLyricIndex = syncedLyrics.reduce((acc, line, idx) => {
    return effectiveTime >= line.time ? idx : acc;
  }, -1);

  useEffect(() => {
    if (showLyrics && lyricContainerRef.current && activeLyricIndex >= 0) {
      const container = lyricContainerRef.current;
      const activeEl = container.children[activeLyricIndex] as HTMLElement | undefined;
      if (activeEl) {
        const targetTop =
          activeEl.offsetTop - container.clientHeight / 2 + activeEl.clientHeight / 2;
        container.scrollTo({
          top: Math.max(0, targetTop),
          behavior: 'smooth',
        });
      }
    }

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
  }, [activeLyricIndex, showLyrics, tvMode]);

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
        const cleanQuery = finishedTrack.title.replace(/\(.*?\)|\[.*?\]/g, '').trim();
        const res = await fetch(`/api/search?q=${encodeURIComponent(cleanQuery + ' audio')}`);
        const results: SearchResult[] = await res.json();

        const playedYtIds = new Set([
          finishedTrack.youtube_id,
          ...playedHistoryRef.current.map((h) => h.youtube_id),
        ]);
        const nextRec =
          results.find((v) => !playedYtIds.has(v.youtube_id)) || results[1];

        if (nextRec) {
          const { data: inserted } = await supabase
            .from('queue_items')
            .insert([
              {
                room_id: roomId,
                youtube_id: nextRec.youtube_id,
                title: nextRec.title,
                added_by: 'Auto-DJ 🤖',
                votes: 1,
                is_playing: true,
              },
            ])
            .select()
            .single();

          if (inserted) {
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

  const rootSkinClass =
    vibeSkin === 'winamp'
      ? 'bg-[#191924] text-[#00ff66] font-mono'
      : vibeSkin === 'cafe'
      ? 'bg-[#1a120b] text-amber-50'
      : 'bg-zinc-950 text-zinc-100';

  const cardSkinClass =
    vibeSkin === 'winamp'
      ? 'bg-[#222230] border-2 border-zinc-500 shadow-[inset_1px_1px_0px_rgba(255,255,255,0.25)]'
      : vibeSkin === 'cafe'
      ? 'bg-[#261a10]/85 backdrop-blur-md border border-amber-900/60'
      : 'bg-zinc-900/70 backdrop-blur-md border border-zinc-800';

  const onPlayerReady: YouTubeProps['onReady'] = (event) => {
    playerRef.current = event.target;
    event.target.setPlaybackQuality('large');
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
      className={`min-h-screen pb-48 relative overflow-hidden transition-colors duration-700 ${
        partyMode ? 'bg-indigo-950 text-zinc-100' : rootSkinClass
      }`}
    >
      {vibeSkin === 'aurora' && (
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden opacity-35">
          <motion.div
            animate={{
              x: isPaused ? 0 : ['-10%', '18%', '-5%', '-10%'],
              y: isPaused ? 0 : ['-8%', '14%', '22%', '-8%'],
              scale: isPaused ? 1 : [1, 1.25, 0.95, 1],
            }}
            transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
            style={{ backgroundColor: auroraColors[0] }}
            className="absolute -top-24 -left-24 w-[28rem] h-[28rem] rounded-full blur-[110px] transition-colors duration-1000"
          />
          <motion.div
            animate={{
              x: isPaused ? 0 : ['12%', '-18%', '8%', '12%'],
              y: isPaused ? 0 : ['15%', '-10%', '20%', '15%'],
              scale: isPaused ? 1 : [1.1, 0.9, 1.25, 1.1],
            }}
            transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
            style={{ backgroundColor: auroraColors[1] }}
            className="absolute top-1/4 -right-24 w-[26rem] h-[26rem] rounded-full blur-[120px] transition-colors duration-1000"
          />
          <motion.div
            animate={{
              x: isPaused ? 0 : ['-15%', '12%', '-8%', '-15%'],
              y: isPaused ? 0 : ['10%', '-15%', '5%', '10%'],
              scale: isPaused ? 1 : [0.95, 1.2, 1, 0.95],
            }}
            transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
            style={{ backgroundColor: auroraColors[2] }}
            className="absolute bottom-10 left-1/4 w-[24rem] h-[24rem] rounded-full blur-[115px] transition-colors duration-1000"
          />
        </div>
      )}

      {vibeSkin === 'cafe' && (
        <div
          className="pointer-events-none fixed inset-0 z-0 opacity-30 blur-3xl"
          style={{
            background:
              'radial-gradient(circle at 50% 15%, #d97706 0%, #78350f 45%, transparent 75%)',
          }}
        />
      )}

      {beatFlash && (
        <div
          style={{ backgroundColor: accentColor }}
          className="pointer-events-none fixed inset-0 z-40 opacity-25 transition-opacity duration-150"
        />
      )}

      {partyMode && (
        <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
          <motion.div
            animate={{
              backgroundColor: [
                'rgba(236, 72, 153, 0.35)',
                'rgba(6, 182, 212, 0.35)',
                'rgba(168, 85, 247, 0.38)',
                'rgba(16, 185, 129, 0.35)',
                'rgba(245, 158, 11, 0.35)',
              ],
            }}
            transition={{ duration: 3.5, repeat: Infinity, ease: 'linear' }}
            className="absolute inset-0"
          />
          <motion.div
            animate={{
              rotate: [0, 360],
              scale: [1.1, 1.35, 1.1],
            }}
            transition={{
              rotate: { duration: 7, repeat: Infinity, ease: 'linear' },
              scale: { duration: 1.2, repeat: Infinity, ease: 'easeInOut' },
            }}
            className="absolute -inset-32 opacity-75 blur-2xl mix-blend-screen bg-[conic-gradient(from_0deg,transparent_0deg,#ff0080_45deg,transparent_90deg,#00f0ff_180deg,transparent_225deg,#a855f7_315deg,transparent_360deg)]"
          />
        </div>
      )}

      <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
        <AnimatePresence>
          {reactions.map((r) => (
            <motion.div
              key={r.id}
              initial={{ opacity: 1, y: '90vh', scale: 0.7 }}
              animate={{ opacity: 0, y: '15vh', scale: 1.5 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 2.3, ease: 'easeOut' }}
              style={{ left: `${r.left}%` }}
              className="absolute text-4xl"
            >
              {r.emoji}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {(soundToast || detectedGesture) && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-zinc-900/90 border border-fuchsia-400/50 backdrop-blur-md text-fuchsia-100 text-xs font-semibold flex items-center gap-2 shadow-2xl"
          >
            {detectedGesture ? (
              <>
                <Hand className="w-4 h-4 text-emerald-400 animate-bounce" />
                <span>Air-DJ: {detectedGesture}</span>
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5 text-fuchsia-300 animate-bounce" />
                <span>{soundToast}</span>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {isHost && gestureEnabled && (
        <div className="fixed top-16 right-4 z-50 w-36 rounded-2xl overflow-hidden border-2 border-emerald-400/70 bg-black shadow-2xl">
          <video
            ref={webcamVideoRef}
            muted
            playsInline
            className="w-full h-24 object-cover -scale-x-100"
          />
          <div className="bg-zinc-950/90 px-2 py-1 text-[10px] text-center text-emerald-300 font-medium truncate">
            {detectedGesture || '✋ ✌️ 👎 🤘 Aktif'}
          </div>
        </div>
      )}

      <header
        className={`border-b backdrop-blur sticky top-0 z-30 ${
          vibeSkin === 'winamp'
            ? 'bg-[#191924]/95 border-zinc-600'
            : vibeSkin === 'cafe'
            ? 'bg-[#1a120b]/85 border-amber-900/50'
            : 'bg-zinc-950/75 border-zinc-800/80'
        }`}
      >
        <div className="max-w-3xl mx-auto px-4 py-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              style={{ borderColor: accentColor, color: accentColor }}
              className="px-3 py-1 rounded-lg bg-black/40 border font-mono font-bold tracking-widest text-sm transition-colors duration-700"
            >
              {code}
            </div>
            <span className="text-xs opacity-75 hidden sm:inline">
              <strong>{userName}</strong>
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              onClick={cycleVibeSkin}
              title="Ganti tema tampilan (Aurora / Winamp 98 / Vinyl Café)"
              className="px-2.5 py-1.5 rounded-lg bg-black/30 hover:bg-black/50 border border-white/15 text-xs font-medium flex items-center gap-1.5 transition"
            >
              <Palette className="w-3.5 h-3.5" style={{ color: accentColor }} />
              <span className="hidden sm:inline">{SKIN_META[vibeSkin].label}</span>
            </button>

            {isHost && (
              <button
                onClick={() => setGestureEnabled((g) => !g)}
                title="Kontrol lagu pakai gestur tangan depan kamera"
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition ${
                  gestureEnabled
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 shadow-lg'
                    : 'bg-black/30 hover:bg-black/50 border-white/15 opacity-80'
                }`}
              >
                <Hand className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Air-DJ</span>
              </button>
            )}

            {currentTrack && (
              <button
                onClick={() => setTvMode(true)}
                title="Buka tampilan Stage / TV Layar Penuh"
                className="px-2.5 py-1.5 rounded-lg bg-black/30 hover:bg-black/50 border border-white/15 text-xs font-medium flex items-center gap-1.5 transition"
              >
                <Maximize2 className="w-3.5 h-3.5" style={{ color: accentColor }} />
                <span className="hidden sm:inline">TV</span>
              </button>
            )}

            <button
              onClick={() => setPartyMode((p) => !p)}
              title="Nyalakan lampu disko party"
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition ${
                partyMode
                  ? 'bg-fuchsia-500 text-white border-fuchsia-400 shadow-lg shadow-fuchsia-500/40 animate-pulse'
                  : 'bg-black/30 hover:bg-black/50 border-white/15 opacity-80'
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Party</span>
            </button>

            <button
              onClick={() => setShowWrapped(true)}
              className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-medium flex items-center gap-1.5 transition"
            >
              <Trophy className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Wrapped</span>
            </button>

            <button
              onClick={copyRoomLink}
              className="px-2.5 py-1.5 rounded-lg bg-black/30 hover:bg-black/50 border border-white/15 text-xs flex items-center gap-1.5 transition"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              onClick={() => setShowQr(true)}
              style={{ backgroundColor: accentColor }}
              className="px-3 py-1.5 rounded-lg text-zinc-950 font-semibold text-xs flex items-center gap-1.5 transition-colors duration-700"
            >
              <QrCode className="w-3.5 h-3.5" />
              QR
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 pt-5 space-y-6 relative z-10">
        <section
          className={`rounded-2xl px-4 py-3 flex items-center justify-between gap-3 overflow-x-auto ${cardSkinClass}`}
        >
          <div className="flex items-center gap-2 overflow-x-auto">
            <div className="flex items-center gap-1.5 text-xs font-medium opacity-75 shrink-0">
              <Users className="w-3.5 h-3.5" style={{ color: accentColor }} />
              <span>({members.length}):</span>
            </div>
            {members.map((member, index) => (
              <span
                key={`${member.name}-${index}`}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium shrink-0 ${
                  member.isHost
                    ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                    : 'bg-black/30 border border-white/10'
                }`}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: accentColor }}
                />
                {member.name}
                {member.isHost && <Crown className="w-3 h-3 text-amber-400" />}
              </span>
            ))}
          </div>

          {activeSpeaker && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-200 text-xs font-semibold shrink-0 animate-pulse">
              <Mic className="w-3.5 h-3.5 text-rose-400" />
              {activeSpeaker} pegang Mic
            </span>
          )}
        </section>

        <AnimatePresence>
          {crossfadeRatio !== null && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className={`rounded-2xl px-4 py-2.5 flex items-center justify-between gap-4 shadow-xl ${cardSkinClass}`}
            >
              <span className="text-[11px] font-mono font-bold opacity-70 shrink-0">
                DECK A
              </span>
              <div className="flex-1 flex flex-col items-center gap-1">
                <span
                  style={{ color: accentColor }}
                  className="text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1"
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  DJ Crossfading...
                </span>
                <div className="w-full h-1.5 bg-black/50 rounded-full relative overflow-hidden">
                  <div
                    style={{
                      left: `${crossfadeRatio}%`,
                      backgroundColor: accentColor,
                    }}
                    className="w-4 h-full rounded-full absolute -translate-x-1/2 transition-all duration-150"
                  />
                </div>
              </div>
              <span
                style={{ color: accentColor }}
                className="text-[11px] font-mono font-bold shrink-0"
              >
                DECK B
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {djSubtitle && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className={`rounded-2xl p-3.5 flex items-start gap-3 shadow-lg ${cardSkinClass}`}
            >
              <Radio
                className="w-5 h-5 shrink-0 mt-0.5 animate-pulse"
                style={{ color: accentColor }}
              />
              <div className="text-xs sm:text-sm leading-relaxed">
                <span className="font-bold mr-1.5" style={{ color: accentColor }}>
                  AI DJ:
                </span>
                “{djSubtitle}”
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <section
          ref={mainPlayerRef}
          className={`rounded-2xl p-4 sm:p-5 relative overflow-hidden ${cardSkinClass}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4 relative z-10">
            <span
              style={{ color: accentColor }}
              className="text-xs font-semibold uppercase tracking-wider flex items-center gap-2 transition-colors duration-700"
            >
              <span
                style={{ backgroundColor: accentColor }}
                className={`w-2 h-2 rounded-full ${isPaused ? 'opacity-40' : 'animate-ping'}`}
              />
              {vibeSkin === 'winamp'
                ? isPaused
                  ? 'WINAMP // PAUSED'
                  : 'WINAMP // 128KBPS STEREO'
                : isPaused
                ? 'Dijeda'
                : 'Sedang Diputar'}
            </span>

            <div className="flex flex-wrap items-center gap-1.5">
              {currentTrack && (
                <button
                  onClick={() => setShowLyrics((p) => !p)}
                  className={`px-2.5 py-1 rounded-lg border text-xs font-medium flex items-center gap-1 transition ${
                    showLyrics
                      ? 'bg-black/50 border-white/30'
                      : 'bg-black/20 border-white/10 opacity-60'
                  }`}
                >
                  <Mic2 className="w-3 h-3" style={{ color: accentColor }} />
                  Lirik
                </button>
              )}

              {isHost && (
                <>
                  <button
                    onClick={handleLinkTabAudioFFT}
                    title="Tautkan audio tab browser agar visualizer mengikuti bass asli lagu"
                    className={`px-2.5 py-1 rounded-lg border text-xs font-medium flex items-center gap-1 transition ${
                      fftLinked
                        ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                        : 'bg-black/20 border-white/10 opacity-75'
                    }`}
                  >
                    <Activity className="w-3 h-3" />
                    {fftLinked ? 'Bass Live' : 'Sync Bass'}
                  </button>

                  <button
                    onClick={() => setCrossfadeEnabled((c) => !c)}
                    title="Transisi halus antar lagu (DJ Crossfade)"
                    className={`px-2.5 py-1 rounded-lg border text-xs font-medium flex items-center gap-1 transition ${
                      crossfadeEnabled
                        ? 'bg-black/50 border-white/30'
                        : 'bg-black/20 border-white/10 opacity-60'
                    }`}
                  >
                    <SlidersHorizontal
                      className="w-3 h-3"
                      style={{ color: crossfadeEnabled ? accentColor : undefined }}
                    />
                    Fade
                  </button>

                  <div className="inline-flex items-center rounded-lg border border-white/15 overflow-hidden">
                    <button
                      onClick={() => setAiDjEnabled((p) => !p)}
                      className={`px-2.5 py-1 text-xs font-medium flex items-center gap-1 transition ${
                        aiDjEnabled ? 'bg-black/50' : 'bg-black/20 opacity-60'
                      }`}
                    >
                      <Radio className="w-3 h-3" style={{ color: aiDjEnabled ? accentColor : undefined }} />
                      AI DJ
                    </button>
                    {currentTrack && aiDjEnabled && (
                      <button
                        onClick={() => triggerAiDjAnnouncement(currentTrack)}
                        title="Panggil AI DJ untuk membacakan lagu & titip salam sekarang"
                        className="px-2 py-1 bg-black/40 hover:bg-black/70 border-l border-white/15 text-xs transition"
                      >
                        <Volume2 className="w-3 h-3" style={{ color: accentColor }} />
                      </button>
                    )}
                  </div>

                  <button
                    onClick={() => setAutoPlayEnabled((p) => !p)}
                    className={`px-2.5 py-1 rounded-lg border text-xs font-medium flex items-center gap-1 transition ${
                      autoPlayEnabled
                        ? 'bg-black/50 border-white/30'
                        : 'bg-black/20 border-white/10 opacity-60'
                    }`}
                  >
                    <Sparkles className="w-3 h-3" style={{ color: autoPlayEnabled ? accentColor : undefined }} />
                    Auto
                  </button>

                  {currentTrack && (
                    <>
                      <button
                        onClick={() => setShowVideo((prev) => !prev)}
                        className="px-2.5 py-1 rounded-lg bg-black/40 hover:bg-black/60 border border-white/15 text-xs font-medium flex items-center gap-1 transition"
                      >
                        {showVideo ? (
                          <>
                            <Disc3 className="w-3.5 h-3.5" style={{ color: accentColor }} />
                            Poster
                          </>
                        ) : (
                          <>
                            <Video className="w-3.5 h-3.5" style={{ color: accentColor }} />
                            Video
                          </>
                        )}
                      </button>

                      <button
                        onClick={triggerCrossfadeNext}
                        className="px-2.5 py-1 rounded-lg bg-black/40 hover:bg-black/60 border border-white/15 text-xs font-medium flex items-center gap-1 transition"
                      >
                        <SkipForward className="w-3.5 h-3.5" />
                        Skip
                      </button>
                    </>
                  )}
                </>
              )}
            </div>
          </div>

          {currentTrack ? (
            <div className="space-y-4">
              {isHost && (
                <div
                  className={
                    showVideo
                      ? 'aspect-video w-full rounded-2xl overflow-hidden bg-black border border-zinc-800 relative shadow-2xl'
                      : 'fixed -left-[9999px] -top-[9999px] w-1 h-1 opacity-0 pointer-events-none'
                  }
                >
                  <div className="w-full h-full scale-[1.22] pointer-events-none">
                    <YouTube
                      videoId={currentTrack.youtube_id}
                      onReady={onPlayerReady}
                      onStateChange={onPlayerStateChange}
                      opts={{
                        width: '100%',
                        height: '100%',
                        host: 'https://www.youtube-nocookie.com',
                        playerVars: {
                          autoplay: 1,
                          controls: 0,
                          disablekb: 1,
                          fs: 0,
                          iv_load_policy: 3,
                          modestbranding: 1,
                          rel: 0,
                          playsinline: 1,
                          vq: 'large',
                        },
                      }}
                      className="w-full h-full"
                    />
                  </div>
                </div>
              )}

              {(!isHost || !showVideo) && (
                <div
                  className={`relative rounded-2xl overflow-hidden border p-5 sm:p-6 space-y-4 ${
                    vibeSkin === 'winamp'
                      ? 'bg-[#0b0b10] border-zinc-600'
                      : vibeSkin === 'cafe'
                      ? 'bg-[#140d07]/90 border-amber-900/50'
                      : 'bg-zinc-950/90 border-zinc-800/80'
                  }`}
                >
                  <img
                    src={getPosterUrl(currentTrack.youtube_id)}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full object-cover opacity-20 blur-2xl scale-125 pointer-events-none"
                  />

                  <div className="relative z-10 flex flex-col sm:flex-row items-center gap-5">
                    <div className="relative w-32 h-32 sm:w-36 sm:h-36 rounded-2xl overflow-hidden shadow-2xl border border-white/10 shrink-0">
                      <img
                        src={getPosterUrl(currentTrack.youtube_id)}
                        alt={currentTrack.title}
                        className="w-full h-full object-cover scale-125"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                    </div>

                    <div className="text-center sm:text-left min-w-0 flex-1 space-y-2 w-full">
                      <span
                        style={{ borderColor: accentColor, color: accentColor }}
                        className="inline-block px-2.5 py-0.5 rounded-full bg-black/60 border text-[11px] font-medium transition-colors duration-700"
                      >
                        {isPaused ? 'Paused' : 'Now Playing'}
                      </span>
                      <h2 className="font-bold text-lg sm:text-xl leading-snug line-clamp-2 text-white">
                        {currentTrack.title}
                      </h2>
                      <p className="text-xs opacity-70">
                        Direquest oleh{' '}
                        <span className="font-medium opacity-100">
                          {currentTrack.added_by}
                        </span>
                      </p>

                      <div className="flex items-end justify-center sm:justify-start gap-1 h-7 pt-1">
                        {spectrumBars.map((height, idx) => (
                          <div
                            key={idx}
                            style={{
                              height: `${height}%`,
                              background:
                                vibeSkin === 'winamp'
                                  ? 'linear-gradient(to top, #22c55e, #eab308, #ef4444)'
                                  : accentColor,
                            }}
                            className={`w-1.5 transition-all duration-75 opacity-90 ${
                              vibeSkin === 'winamp' ? 'rounded-none' : 'rounded-full'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  {activeDedication && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      style={{ borderColor: `${accentColor}55` }}
                      className="relative z-10 rounded-xl bg-white/5 backdrop-blur-md border px-4 py-3 flex items-start gap-3"
                    >
                      <MessageSquareHeart
                        className="w-5 h-5 shrink-0 mt-0.5"
                        style={{ color: accentColor }}
                      />
                      <div className="min-w-0">
                        <p
                          style={{ color: accentColor }}
                          className="text-[11px] font-bold uppercase tracking-wider"
                        >
                          Titip Salam dari {currentTrack.added_by}
                        </p>
                        <p className="text-xs sm:text-sm text-zinc-100 italic mt-0.5">
                          “{activeDedication}”
                        </p>
                      </div>
                    </motion.div>
                  )}
                </div>
              )}

              <div className="bg-black/40 border border-white/10 rounded-2xl p-3.5 space-y-3">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => handleSeekTo(progress.current - 10)}
                    title="Mundur 10 detik"
                    className="p-2 rounded-xl bg-black/40 hover:bg-black/60 border border-white/10 transition shrink-0 flex items-center gap-1 text-[11px] font-mono"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    10s
                  </button>

                  <button
                    onClick={handleTogglePlay}
                    title={isPaused ? 'Lanjutkan Lagu' : 'Jeda Lagu'}
                    style={{ backgroundColor: accentColor }}
                    className="p-2.5 rounded-full text-zinc-950 hover:scale-105 active:scale-95 transition shrink-0 shadow-lg"
                  >
                    {isPaused ? (
                      <Play className="w-4 h-4 fill-current" />
                    ) : (
                      <Pause className="w-4 h-4 fill-current" />
                    )}
                  </button>

                  <div className="flex-1 flex flex-col gap-1">
                    <input
                      type="range"
                      min={0}
                      max={progress.duration || 100}
                      step={0.5}
                      value={progress.current}
                      onChange={(e) => handleSeekTo(Number(e.target.value))}
                      style={{ accentColor }}
                      className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer"
                    />
                    <div className="flex justify-between text-[11px] font-mono opacity-75">
                      <span>{formatTime(progress.current)}</span>
                      <span>{formatTime(progress.duration)}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => handleSeekTo(progress.current + 10)}
                    title="Maju 10 detik"
                    className="p-2 rounded-xl bg-black/40 hover:bg-black/60 border border-white/10 transition shrink-0 flex items-center gap-1 text-[11px] font-mono"
                  >
                    10s
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                </div>

                {isHost && (
                  <div className="flex items-center gap-2.5 pt-2 border-t border-white/10">
                    <button
                      onClick={handleToggleMute}
                      title={isMuted ? 'Bunyikan Musik' : 'Bisukan Musik'}
                      className="p-1.5 rounded-lg bg-black/40 hover:bg-black/60 border border-white/10 transition shrink-0"
                    >
                      {isMuted || volume === 0 ? (
                        <VolumeX className="w-4 h-4 text-rose-400" />
                      ) : (
                        <Volume2 className="w-4 h-4" style={{ color: accentColor }} />
                      )}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={isMuted ? 0 : volume}
                      onChange={(e) => handleVolumeChange(Number(e.target.value))}
                      style={{ accentColor }}
                      className="flex-1 h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer"
                    />
                    <span className="text-[11px] font-mono opacity-75 w-9 text-right">
                      {isMuted ? '0%' : `${volume}%`}
                    </span>
                  </div>
                )}
              </div>

              {showLyrics && (
                <div className="bg-black/50 border border-white/10 rounded-2xl p-3.5 space-y-2 relative">
                  {syncedLyrics.length > 0 && (
                    <div className="flex items-center justify-between text-[11px] opacity-70 border-b border-white/10 pb-2">
                      <span className="flex items-center gap-1.5">
                        <Mic2 className="w-3 h-3" style={{ color: accentColor }} />
                        Lirik Sinkron
                      </span>
                      <div className="flex items-center gap-1.5 font-mono">
                        <span>Sync:</span>
                        <button
                          onClick={() => setLyricOffset((o) => Number((o - 0.5).toFixed(1)))}
                          className="px-1.5 py-0.5 rounded bg-black/50 border border-white/15"
                        >
                          -0.5s
                        </button>
                        <span style={{ color: accentColor }} className="min-w-[36px] text-center">
                          {lyricOffset > 0 ? `+${lyricOffset}s` : `${lyricOffset}s`}
                        </span>
                        <button
                          onClick={() => setLyricOffset((o) => Number((o + 0.5).toFixed(1)))}
                          className="px-1.5 py-0.5 rounded bg-black/50 border border-white/15"
                        >
                          +0.5s
                        </button>
                      </div>
                    </div>
                  )}

                  <div
                    ref={lyricContainerRef}
                    className="h-48 overflow-y-auto text-center space-y-3 py-12 px-2"
                    style={{
                      maskImage:
                        'linear-gradient(to bottom, transparent 0%, black 18%, black 82%, transparent 100%)',
                      WebkitMaskImage:
                        'linear-gradient(to bottom, transparent 0%, black 18%, black 82%, transparent 100%)',
                    }}
                  >
                    {loadingLyrics ? (
                      <p className="text-xs opacity-60 py-10 animate-pulse">
                        Mencari lirik sinkron...
                      </p>
                    ) : syncedLyrics.length > 0 ? (
                      syncedLyrics.map((line, index) => {
                        const isActive = index === activeLyricIndex;
                        const isPassed = index < activeLyricIndex;
                        return (
                          <p
                            key={`${line.time}-${index}`}
                            onClick={() => handleSeekTo(line.time - lyricOffset)}
                            title="Klik untuk lompat ke baris ini"
                            className={`cursor-pointer transition-all duration-200 leading-snug ${
                              isActive
                                ? 'text-white font-extrabold text-lg sm:text-xl scale-105'
                                : isPassed
                                ? 'opacity-40 text-xs sm:text-sm'
                                : 'opacity-65 text-xs sm:text-sm'
                            }`}
                          >
                            {line.text}
                          </p>
                        );
                      })
                    ) : plainLyrics ? (
                      <p className="text-xs sm:text-sm opacity-85 whitespace-pre-line leading-relaxed">
                        {plainLyrics}
                      </p>
                    ) : (
                      <p className="text-xs opacity-60 py-10">
                        Lirik tidak tersedia untuk lagu ini.
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-4">
                {isHost && showVideo ? (
                  <div className="min-w-0 flex-1">
                    <h2 className="font-bold text-base sm:text-lg truncate text-white">
                      {currentTrack.title}
                    </h2>
                    <p className="text-xs opacity-70">
                      Direquest oleh <span className="font-medium">{currentTrack.added_by}</span>
                    </p>
                  </div>
                ) : (
                  <p className="text-xs opacity-60">Skor -3 otomatis skip lagu ini</p>
                )}

                <div className="flex items-center gap-1 bg-black/50 border border-white/10 rounded-xl px-2 py-1 shrink-0 ml-auto">
                  <button
                    onClick={() => handleVote(currentTrack, 'up')}
                    className={`p-1.5 rounded-lg transition ${
                      votedIds[currentTrack.id] === 'up'
                        ? 'text-emerald-400 bg-emerald-500/15'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                  >
                    <ChevronUp className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-mono font-bold px-1">
                    {currentTrack.votes}
                  </span>
                  <button
                    onClick={() => handleVote(currentTrack, 'down')}
                    title="Downvote (Skor -3 otomatis skip!)"
                    className={`p-1.5 rounded-lg transition ${
                      votedIds[currentTrack.id] === 'down'
                        ? 'text-rose-400 bg-rose-500/15'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-10 text-center opacity-60 text-sm flex flex-col items-center gap-2">
              <Music className="w-8 h-8 opacity-50" />
              <p>Belum ada lagu diputar. Tambahkan lagu di bawah!</p>
            </div>
          )}
        </section>

        <section className="space-y-2.5">
          <form onSubmit={handleSearch} className="space-y-2">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 opacity-50 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Cari judul lagu atau paste link YouTube..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className={`w-full pl-10 pr-9 py-3 rounded-xl focus:outline-none text-sm text-white ${cardSkinClass}`}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSearchResults([]);
                    }}
                    title="Hapus pencarian"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white transition"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                disabled={searching}
                style={{ backgroundColor: accentColor }}
                className="px-5 py-3 rounded-xl text-zinc-950 font-semibold text-sm transition-colors duration-700 disabled:opacity-50"
              >
                {searching ? 'Mencari...' : 'Cari'}
              </button>
            </div>

            <div className="relative">
              <MessageSquareHeart className="w-4 h-4 opacity-50 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                maxLength={90}
                placeholder="Titip salam / pesan buat lagu ini (opsional, dibacain AI DJ)..."
                value={dedicationInput}
                onChange={(e) => setDedicationInput(e.target.value)}
                className={`w-full pl-10 pr-4 py-2.5 rounded-xl focus:outline-none text-xs text-white placeholder:opacity-50 ${cardSkinClass}`}
              />
            </div>
          </form>

          {searchResults.length > 0 && (
            <div className={`rounded-2xl divide-y divide-white/10 overflow-hidden ${cardSkinClass}`}>
              {searchResults.map((video) => (
                <div
                  key={video.youtube_id}
                  className="p-3 flex items-center justify-between gap-3 hover:bg-white/5 transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={getPosterUrl(video.youtube_id)}
                      alt={video.title}
                      className="w-12 h-12 rounded-lg object-cover bg-zinc-800 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate text-white">{video.title}</p>
                      <p className="text-xs opacity-60">
                        {video.channel} {video.duration && `• ${video.duration}`}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => addSongToQueue(video.youtube_id, video.title)}
                    style={{ color: accentColor }}
                    className="p-2 rounded-xl bg-black/40 hover:bg-black/60 transition shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold opacity-90">
              Antrean Berikutnya ({displayedQueue.length})
            </h3>
            <span className="text-xs opacity-60">
              {isHost ? 'Vote tinggi / atur urutan manual' : 'Vote tertinggi diputar duluan'}
            </span>
          </div>

          {displayedQueue.length === 0 ? (
            <div className="p-6 rounded-2xl border border-dashed border-white/15 text-center text-xs opacity-60">
              Antrean masih kosong. Yuk tambahin lagu andalanmu!
            </div>
          ) : (
            <div className="space-y-2">
              <AnimatePresence>
                {displayedQueue.map((item, idx) => {
                  const canDelete = isHost || item.added_by === userName;
                  const itemDedication = getTrackDedication(item);

                  return (
                    <motion.div
                      layout
                      key={item.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className={`p-3 rounded-2xl flex items-center justify-between gap-3 ${cardSkinClass}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-xs font-mono opacity-60 w-5 text-center shrink-0">
                          #{idx + 1}
                        </span>
                        <img
                          src={getPosterUrl(item.youtube_id)}
                          alt={item.title}
                          className="w-10 h-10 rounded-lg object-cover bg-zinc-800 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate text-white">{item.title}</p>
                          <p className="text-xs opacity-60">oleh {item.added_by}</p>
                          {itemDedication && (
                            <p
                              style={{ color: accentColor }}
                              className="text-[11px] italic truncate mt-0.5"
                            >
                              💌 “{itemDedication}”
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isHost && displayedQueue.length > 1 && (
                          <div className="flex flex-col bg-black/50 border border-white/10 rounded-lg overflow-hidden">
                            <button
                              onClick={() => handleMoveQueueItem(idx, 'up')}
                              disabled={idx === 0}
                              title="Geser naik"
                              className="p-1 hover:bg-white/10 disabled:opacity-25 transition"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => handleMoveQueueItem(idx, 'down')}
                              disabled={idx === displayedQueue.length - 1}
                              title="Geser turun"
                              className="p-1 hover:bg-white/10 border-t border-white/10 disabled:opacity-25 transition"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                          </div>
                        )}

                        <div className="flex items-center gap-1 bg-black/50 border border-white/10 rounded-xl px-2 py-1">
                          <button
                            onClick={() => handleVote(item, 'up')}
                            className={`p-1.5 rounded-lg transition ${
                              votedIds[item.id] === 'up'
                                ? 'text-emerald-400 bg-emerald-500/15'
                                : 'opacity-70 hover:opacity-100'
                            }`}
                          >
                            <ChevronUp className="w-4 h-4" />
                          </button>
                          <span className="text-xs font-mono font-bold px-1">
                            {item.votes}
                          </span>
                          <button
                            onClick={() => handleVote(item, 'down')}
                            className={`p-1.5 rounded-lg transition ${
                              votedIds[item.id] === 'down'
                                ? 'text-rose-400 bg-rose-500/15'
                                : 'opacity-70 hover:opacity-100'
                            }`}
                          >
                            <ChevronDown className="w-4 h-4" />
                          </button>
                        </div>

                        {canDelete && (
                          <button
                            onClick={() => handleDeleteTrack(item)}
                            title="Hapus dari antrean"
                            className="p-2 rounded-xl bg-black/50 hover:bg-rose-500/15 border border-white/10 hover:border-rose-500/30 opacity-70 hover:text-rose-400 transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </section>
      </div>

      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2 w-[94vw] max-w-md">
        <AnimatePresence>
          {showMiniPlayer && currentTrack && !tvMode && (
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 15 }}
              className={`w-full rounded-2xl p-2.5 shadow-2xl overflow-hidden relative ${cardSkinClass}`}
            >
              <div className="flex items-center justify-between gap-3">
                <div
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                  className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer"
                >
                  <img
                    src={getPosterUrl(currentTrack.youtube_id)}
                    alt={currentTrack.title}
                    className="w-9 h-9 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate text-white">{currentTrack.title}</p>
                    <p className="text-[10px] opacity-65 truncate">
                      {formatTime(progress.current)} / {formatTime(progress.duration)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={handleTogglePlay}
                    style={{ backgroundColor: accentColor }}
                    className="p-2 rounded-full text-zinc-950 transition"
                  >
                    {isPaused ? (
                      <Play className="w-3.5 h-3.5 fill-current" />
                    ) : (
                      <Pause className="w-3.5 h-3.5 fill-current" />
                    )}
                  </button>
                  {isHost && (
                    <button
                      onClick={triggerCrossfadeNext}
                      className="p-2 rounded-full bg-black/50 hover:bg-black/70 transition"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-black/50">
                <div
                  style={{ width: `${progressPercent}%`, backgroundColor: accentColor }}
                  className="h-full transition-all duration-300"
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="bg-zinc-900/90 backdrop-blur border border-zinc-800 px-3 py-1.5 rounded-full shadow-xl flex items-center gap-1.5 overflow-x-auto max-w-full">
          {SOUND_BUTTONS.map((sb) => (
            <button
              key={sb.id}
              onClick={() => triggerSoundboard(sb.id, sb.label)}
              className="px-2.5 py-1 rounded-full bg-zinc-800/80 hover:bg-fuchsia-500/20 border border-zinc-700/60 hover:border-fuchsia-500/40 text-[11px] font-medium text-zinc-200 flex items-center gap-1 transition active:scale-95 shrink-0"
            >
              <span>{sb.emoji}</span>
              <span>{sb.label}</span>
            </button>
          ))}
        </div>

        <div className="bg-zinc-900/95 backdrop-blur border border-zinc-800 px-3 py-1.5 rounded-full shadow-2xl flex items-center gap-2.5">
          <button
            onClick={handleToggleWirelessMic}
            title="Nyalakan mic karaoke wireless"
            className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition shrink-0 ${
              isMicOn
                ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/40 animate-pulse'
                : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700'
            }`}
          >
            {isMicOn ? (
              <>
                <MicOff className="w-3.5 h-3.5" />
                Matikan Mic
              </>
            ) : (
              <>
                <Mic className="w-3.5 h-3.5 text-rose-400" />
                Ambil Mic
              </>
            )}
          </button>

          <div className="flex items-center gap-2.5 px-1">
            {['🔥', '💃', '😭', '🤘', '💩'].map((emoji) => (
              <button
                key={emoji}
                onClick={() => sendReaction(emoji)}
                className="text-lg hover:scale-125 active:scale-95 transition"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {tvMode && currentTrack && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-zinc-950 text-zinc-100 flex flex-col justify-between p-6 sm:p-10 overflow-hidden"
          >
            <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-45">
              <motion.div
                animate={{
                  x: isPaused ? 0 : ['-15%', '20%', '-5%', '-15%'],
                  y: isPaused ? 0 : ['-10%', '18%', '10%', '-10%'],
                  scale: isPaused ? 1 : [1, 1.3, 0.95, 1],
                }}
                transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
                style={{ backgroundColor: auroraColors[0] }}
                className="absolute -top-24 -left-24 w-[32rem] h-[32rem] rounded-full blur-[130px]"
              />
              <motion.div
                animate={{
                  x: isPaused ? 0 : ['15%', '-20%', '10%', '15%'],
                  y: isPaused ? 0 : ['15%', '-12%', '18%', '15%'],
                  scale: isPaused ? 1 : [1.15, 0.9, 1.25, 1.15],
                }}
                transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
                style={{ backgroundColor: auroraColors[1] }}
                className="absolute bottom-0 right-0 w-[34rem] h-[34rem] rounded-full blur-[140px]"
              />
            </div>

            <div className="relative z-10 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span
                  style={{ borderColor: accentColor, color: accentColor }}
                  className="px-3 py-1 rounded-xl bg-black/50 border font-mono font-bold tracking-widest text-sm"
                >
                  ROOM {code}
                </span>
                <span className="text-xs text-zinc-400 hidden sm:inline">
                  {members.length} orang terhubung
                </span>
              </div>

              <button
                onClick={() => setTvMode(false)}
                className="px-3.5 py-2 rounded-xl bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-700 text-xs font-medium flex items-center gap-1.5 transition"
              >
                <Minimize2 className="w-4 h-4" />
                Keluar TV Mode
              </button>
            </div>

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center my-auto py-4 max-w-6xl mx-auto w-full">
              <div className="lg:col-span-5 flex flex-col items-center text-center space-y-4">
                <motion.div
                  animate={{ rotate: isPaused ? 0 : 360 }}
                  transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
                  className="relative w-48 h-48 sm:w-60 sm:h-60 rounded-full bg-zinc-900 border-8 border-zinc-800 shadow-[0_0_60px_rgba(0,0,0,0.8)] flex items-center justify-center overflow-hidden"
                >
                  <div className="absolute inset-3 rounded-full border border-zinc-700/40" />
                  <div className="absolute inset-7 rounded-full border border-zinc-700/40" />
                  <div className="absolute inset-11 rounded-full border border-zinc-700/40" />

                  <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-full overflow-hidden border-4 border-zinc-950 relative">
                    <img
                      src={getPosterUrl(currentTrack.youtube_id)}
                      alt={currentTrack.title}
                      className="w-full h-full object-cover scale-125"
                    />
                    <div className="w-5 h-5 rounded-full bg-zinc-950 border-2 border-zinc-700 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
                  </div>
                </motion.div>

                <div className="space-y-1.5 max-w-sm">
                  <h2 className="text-xl sm:text-2xl font-extrabold line-clamp-2">
                    {currentTrack.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-zinc-400">
                    Request dari <span className="text-white font-semibold">{currentTrack.added_by}</span>
                  </p>

                  {activeDedication && (
                    <div
                      style={{ borderColor: `${accentColor}66` }}
                      className="mt-2 rounded-xl bg-black/50 backdrop-blur border px-3.5 py-2 text-xs text-zinc-100 italic"
                    >
                      💌 “{activeDedication}”
                    </div>
                  )}

                  <div className="flex items-end justify-center gap-1.5 h-9 pt-2">
                    {spectrumBars.map((height, idx) => (
                      <div
                        key={`tv-bar-${idx}`}
                        style={{
                          height: `${height}%`,
                          backgroundColor: accentColor,
                        }}
                        className="w-2 rounded-full transition-all duration-75"
                      />
                    ))}
                  </div>
                </div>

                <div className="hidden sm:flex items-center gap-3 bg-black/50 backdrop-blur border border-zinc-800 p-2.5 rounded-2xl">
                  <div className="bg-white p-1.5 rounded-xl">
                    <QRCodeSVG value={roomUrl} size={50} />
                  </div>
                  <div className="text-left pr-2">
                    <p className="text-[11px] text-zinc-400">Scan buat ikutan request</p>
                    <p className="text-sm font-mono font-bold" style={{ color: accentColor }}>
                      {code}
                    </p>
                  </div>
                </div>
              </div>

              <div
                ref={tvLyricContainerRef}
                className="lg:col-span-7 h-[42vh] sm:h-[55vh] overflow-y-auto text-center lg:text-left space-y-5 py-20 px-4"
                style={{
                  maskImage:
                    'linear-gradient(to bottom, transparent 0%, black 18%, black 82%, transparent 100%)',
                  WebkitMaskImage:
                    'linear-gradient(to bottom, transparent 0%, black 18%, black 82%, transparent 100%)',
                }}
              >
                {syncedLyrics.length > 0 ? (
                  syncedLyrics.map((line, index) => {
                    const isActive = index === activeLyricIndex;
                    return (
                      <p
                        key={`tv-${line.time}-${index}`}
                        onClick={() => handleSeekTo(line.time - lyricOffset)}
                        className={`cursor-pointer transition-all duration-300 leading-tight ${
                          isActive
                            ? 'text-white font-black text-2xl sm:text-4xl scale-[1.02]'
                            : 'text-zinc-500/70 font-semibold text-base sm:text-xl hover:text-zinc-300'
                        }`}
                      >
                        {line.text}
                      </p>
                    );
                  })
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-zinc-500 space-y-2">
                    <Music className="w-10 h-10 opacity-40" />
                    <p className="text-sm">Menikmati alunan musik...</p>
                  </div>
                )}
              </div>
            </div>

            <div className="relative z-10 max-w-2xl mx-auto w-full space-y-2">
              <div className="flex items-center gap-4">
                <span className="text-xs font-mono text-zinc-400">
                  {formatTime(progress.current)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={progress.duration || 100}
                  step={0.5}
                  value={progress.current}
                  onChange={(e) => handleSeekTo(Number(e.target.value))}
                  style={{ accentColor }}
                  className="flex-1 h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer"
                />
                <span className="text-xs font-mono text-zinc-400">
                  {formatTime(progress.duration)}
                </span>
              </div>

              <div className="flex items-center justify-center gap-4 pt-1">
                <button
                  onClick={() => handleSeekTo(progress.current - 10)}
                  className="p-2.5 rounded-full bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 transition"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  onClick={handleTogglePlay}
                  style={{ backgroundColor: accentColor }}
                  className="p-3.5 rounded-full text-zinc-950 hover:scale-105 transition shadow-xl"
                >
                  {isPaused ? (
                    <Play className="w-5 h-5 fill-current" />
                  ) : (
                    <Pause className="w-5 h-5 fill-current" />
                  )}
                </button>
                {isHost && (
                  <button
                    onClick={triggerCrossfadeNext}
                    className="p-2.5 rounded-full bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 transition"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {showQr && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 text-zinc-100 rounded-3xl p-6 max-w-xs w-full text-center space-y-4 relative">
            <button
              onClick={() => setShowQr(false)}
              className="absolute top-4 right-4 text-zinc-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="font-bold text-lg">Scan untuk Request Lagu</h3>
            <div className="bg-white p-4 rounded-2xl inline-block">
              <QRCodeSVG value={roomUrl} size={180} />
            </div>
            <div>
              <p className="text-xs text-zinc-400">Atau masukkan kode room:</p>
              <p
                style={{ color: accentColor }}
                className="text-2xl font-mono font-bold tracking-widest mt-1"
              >
                {code}
              </p>
            </div>
          </div>
        </div>
      )}

      {showWrapped && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 text-zinc-100 rounded-3xl p-6 max-w-md w-full space-y-5 relative max-h-[85vh] flex flex-col">
            <button
              onClick={() => setShowWrapped(false)}
              className="absolute top-5 right-5 text-zinc-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <div>
              <h3 className="font-bold text-lg flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-400" />
                Tongkrongan Wrapped
              </h3>
              <p className="text-xs text-zinc-400">
                Statistik selera musik di room {code}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-semibold">
                  <Flame className="w-3.5 h-3.5" />
                  MVP DJ
                </div>
                <p className="font-bold text-sm truncate">
                  {wrappedStats.mvp ? wrappedStats.mvp[0] : '-'}
                </p>
                <p className="text-[11px] text-zinc-400">
                  {wrappedStats.mvp ? `${wrappedStats.mvp[1].votes} total poin` : 'Belum ada data'}
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-rose-400 font-semibold">
                  <ThumbsDown className="w-3.5 h-3.5" />
                  Selera Terburuk
                </div>
                <p className="font-bold text-sm truncate">
                  {wrappedStats.worst ? wrappedStats.worst[0] : '-'}
                </p>
                <p className="text-[11px] text-zinc-400">
                  {wrappedStats.worst
                    ? `${wrappedStats.worst[1].votes} total poin`
                    : 'Belum ada data'}
                </p>
              </div>
            </div>

            <div className="space-y-2 overflow-y-auto flex-1 pr-1">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Riwayat Diputar ({playedHistory.length})
              </h4>

              {playedHistory.length === 0 ? (
                <p className="text-xs text-zinc-500 py-4 text-center">
                  Belum ada lagu yang selesai diputar.
                </p>
              ) : (
                <div className="space-y-2">
                  {playedHistory.map((item) => (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800/80 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={getPosterUrl(item.youtube_id)}
                          alt={item.title}
                          className="w-9 h-9 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-medium truncate">{item.title}</p>
                          <p className="text-[11px] text-zinc-500">oleh {item.added_by}</p>
                        </div>
                      </div>
                      <span className="text-xs font-mono text-zinc-400 shrink-0">
                        {item.votes > 0 ? `+${item.votes}` : item.votes}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default function RoomPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#0c0c0e] text-zinc-400 flex items-center justify-center text-sm font-mono">
          Memuat room...
        </main>
      }
    >
      <RoomContent />
    </Suspense>
  );
}