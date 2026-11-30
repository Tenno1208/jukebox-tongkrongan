'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogOut } from 'lucide-react';

interface LeaveRoomButtonProps {
  onBeforeLeave?: () => Promise<void> | void;
  className?: string;
}

export default function LeaveRoomButton({
  onBeforeLeave,
  className = '',
}: LeaveRoomButtonProps) {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  const handleLeave = async () => {
    if (leaving) return;
    setLeaving(true);

    try {
      if (typeof document !== 'undefined' && document.fullscreenElement) {
        await document.exitFullscreen?.().catch(() => {});
      }
      await onBeforeLeave?.();
    } finally {
      router.push('/');
    }
  };

  return (
    <button
      type="button"
      onClick={handleLeave}
      disabled={leaving}
      title="Keluar dari room"
      className={`px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs font-medium flex items-center gap-1.5 transition disabled:opacity-50 shrink-0 ${className}`}
    >
      <LogOut className="w-3.5 h-3.5" />
      <span className="hidden sm:inline">{leaving ? 'Keluar...' : 'Keluar'}</span>
    </button>
  );
}