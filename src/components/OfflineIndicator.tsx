import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { Language, UI_TEXT } from '../i18n/translations';

interface OfflineIndicatorProps {
  lang: Language;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({ lang }) => {
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed bottom-3 left-1/2 z-50 -translate-x-1/2 px-4"
    >
      <div className="flex items-center gap-2 rounded-lg border border-amber-500/60 bg-[#0F172A]/96 px-3.5 py-2 text-xs font-semibold text-amber-200 shadow-2xl md:backdrop-blur-md">
        <WifiOff className="h-3.5 w-3.5 text-amber-400 shrink-0" />
        <span className="whitespace-nowrap">{UI_TEXT[lang].pwaOfflineBadge}</span>
      </div>
    </div>
  );
};
