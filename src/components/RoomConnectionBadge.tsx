'use client';

import { useEffect, useState } from 'react';
import { Wifi, WifiOff, RefreshCw } from 'lucide-react';

interface RoomConnectionBadgeProps {
  channel?: any;
  accentColor?: string;
}

type ConnectionState = 'connected' | 'reconnecting' | 'offline';

export default function RoomConnectionBadge({
  channel,
  accentColor = '#10b981',
}: RoomConnectionBadgeProps) {
  const [status, setStatus] = useState<ConnectionState>('reconnecting');
  const [retrying, setRetrying] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && !navigator.onLine) {
      setStatus('offline');
    }

    const handleOnline = () => {
      setStatus('reconnecting');
      channel?.subscribe?.();
    };

    const handleOffline = () => {
      setStatus('offline');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [channel]);

  useEffect(() => {
    if (!channel) return;

    const timer = setTimeout(() => {
      setStatus((prev) => (prev === 'offline' ? 'offline' : 'connected'));
    }, 600);

    return () => clearTimeout(timer);
  }, [channel]);

  const handleManualReconnect = () => {
    if (!channel || retrying) return;
    setRetrying(true);
    setStatus('reconnecting');
    try {
      channel.subscribe?.();
    } finally {
      setTimeout(() => {
        setRetrying(false);
        setStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'connected');
      }, 900);
    }
  };

  if (status === 'connected') {
    return (
      <span
        title="Koneksi realtime room aktif"
        className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/30 border border-white/10 text-[11px] font-medium opacity-80 shrink-0"
      >
        <span
          className="w-1.5 h-1.5 rounded-full animate-pulse"
          style={{ backgroundColor: accentColor }}
        />
        <Wifi className="w-3 h-3" style={{ color: accentColor }} />
        <span>Live</span>
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={handleManualReconnect}
      title="Klik untuk menghubungkan ulang koneksi room"
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold transition shrink-0 ${
        status === 'offline'
          ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
          : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
      }`}
    >
      {status === 'offline' ? (
        <WifiOff className="w-3 h-3" />
      ) : (
        <RefreshCw className={`w-3 h-3 ${retrying ? 'animate-spin' : ''}`} />
      )}
      <span>{status === 'offline' ? 'Offline' : 'Sync...'}</span>
    </button>
  );
}