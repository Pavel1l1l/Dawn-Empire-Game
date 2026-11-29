import React from 'react';
import {
  Anchor,
  Crown,
  Flame,
  FlaskConical,
  Handshake,
  Shield,
  Sparkles,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Language, UI_TEXT } from '../i18n/translations';
import { AchievementDefinition } from '../utils/achievements';
import { soundFx } from '../utils/soundFx';

interface AchievementToastProps {
  lang: Language;
  achievement: AchievementDefinition | null;
  unlockedCount: number;
  totalCount: number;
  onDismiss: () => void;
}

const TIER_STYLES: Record<
  AchievementDefinition['tier'],
  {
    frameBorder: string;
    topStrip: string;
    medallionBg: string;
    medallionBorder: string;
    iconColor: string;
    headerColor: string;
    timerBar: string;
    glow: string;
  }
> = {
  gold: {
    frameBorder: 'border-amber-400/80',
    topStrip: 'from-amber-600 via-yellow-300 to-amber-500',
    medallionBg: 'bg-gradient-to-br from-amber-400/25 via-amber-500/15 to-slate-900',
    medallionBorder: 'border-amber-300/75',
    iconColor: 'text-amber-300',
    headerColor: 'text-amber-300',
    timerBar: 'bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-400',
    glow: 'shadow-[0_18px_48px_rgba(245,158,11,0.28)]',
  },
  crimson: {
    frameBorder: 'border-rose-400/75',
    topStrip: 'from-rose-600 via-amber-400 to-rose-500',
    medallionBg: 'bg-gradient-to-br from-rose-500/25 via-amber-500/10 to-slate-900',
    medallionBorder: 'border-rose-300/75',
    iconColor: 'text-rose-300',
    headerColor: 'text-rose-300',
    timerBar: 'bg-gradient-to-r from-rose-500 via-amber-400 to-rose-400',
    glow: 'shadow-[0_18px_48px_rgba(244,63,94,0.26)]',
  },
  emerald: {
    frameBorder: 'border-emerald-400/75',
    topStrip: 'from-emerald-500 via-teal-300 to-amber-400',
    medallionBg: 'bg-gradient-to-br from-emerald-400/25 via-teal-500/10 to-slate-900',
    medallionBorder: 'border-emerald-300/75',
    iconColor: 'text-emerald-300',
    headerColor: 'text-emerald-300',
    timerBar: 'bg-gradient-to-r from-emerald-500 via-teal-300 to-emerald-400',
    glow: 'shadow-[0_18px_48px_rgba(16,185,129,0.24)]',
  },
  sky: {
    frameBorder: 'border-sky-400/75',
    topStrip: 'from-sky-500 via-cyan-300 to-amber-300',
    medallionBg: 'bg-gradient-to-br from-sky-400/25 via-cyan-500/10 to-slate-900',
    medallionBorder: 'border-sky-300/75',
    iconColor: 'text-sky-300',
    headerColor: 'text-sky-300',
    timerBar: 'bg-gradient-to-r from-sky-500 via-cyan-300 to-sky-400',
    glow: 'shadow-[0_18px_48px_rgba(56,189,248,0.24)]',
  },
};

function renderAchievementIcon(icon: AchievementDefinition['icon'], className: string) {
  switch (icon) {
    case 'zap':
      return <Zap className={className} />;
    case 'shield':
      return <Shield className={className} />;
    case 'crown':
      return <Crown className={className} />;
    case 'handshake':
      return <Handshake className={className} />;
    case 'anchor':
      return <Anchor className={className} />;
    case 'flask':
      return <FlaskConical className={className} />;
    case 'flame':
      return <Flame className={className} />;
    default:
      return <Trophy className={className} />;
  }
}

export const AchievementToast: React.FC<AchievementToastProps> = ({
  lang,
  achievement,
  unlockedCount,
  totalCount,
  onDismiss,
}) => {
  const t = UI_TEXT[lang];

  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center px-3 sm:px-4">
      <AnimatePresence mode="wait">
        {achievement && (() => {
          const style = TIER_STYLES[achievement.tier];
          const copy = lang === 'ru' ? achievement.ru : achievement.en;
          return (
            <motion.div
              key={achievement.id}
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, y: -42, scale: 0.88 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -26, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 410, damping: 24, mass: 0.85 }}
              onPointerDown={(e) => e.stopPropagation()}
              className={`pointer-events-auto relative w-full max-w-md overflow-hidden rounded-xl border-2 ${style.frameBorder} bg-gradient-to-b from-[#172236] via-[#0F172A] to-[#080E1A] ${style.glow} md:backdrop-blur-md`}
            >
              {/* Metallic Sheen Sweep */}
              <div
                aria-hidden="true"
                className="achievement-sheen pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-transparent via-white/25 to-transparent"
              />

              {/* Top Brass & Tier Ribbon Bar */}
              <div className={`h-1.5 w-full bg-gradient-to-r ${style.topStrip}`} />

              {/* Subtle Inner Steel Bevel */}
              <div className="pointer-events-none absolute inset-[3px] rounded-[9px] border border-white/10" />

              <div className="relative flex items-center gap-3.5 px-4 py-3">
                {/* Heraldic Crest Medallion */}
                <motion.div
                  initial={{ scale: 0.35, rotate: -22 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 460, damping: 18, delay: 0.08 }}
                  className={`relative flex h-13 w-13 shrink-0 items-center justify-center rounded-xl border-2 ${style.medallionBorder} ${style.medallionBg} shadow-inner`}
                >
                  <div className="pointer-events-none absolute inset-1 rounded-lg border border-white/15" />
                  {renderAchievementIcon(achievement.icon, `h-6 w-6 ${style.iconColor}`)}
                  <Sparkles className="absolute -top-1.5 -right-1.5 h-3.5 w-3.5 text-amber-300 drop-shadow" />
                </motion.div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-[0.14em] ${style.headerColor}`}
                    >
                      <Trophy className="h-3 w-3 shrink-0" />
                      <span className="truncate">{t.achievementUnlockedHeader}</span>
                    </span>
                    <span className="font-mono-num shrink-0 rounded border border-slate-700/90 bg-slate-950/75 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                      {t.achievementCollectionCount
                        .replace('{unlocked}', String(unlockedCount))
                        .replace('{total}', String(totalCount))}
                    </span>
                  </div>

                  <p className="mt-0.5 truncate font-display text-lg font-bold tracking-wide text-white leading-tight">
                    {copy.title}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-300">
                    {copy.requirement}
                  </p>
                </div>

                <button
                  type="button"
                  aria-label={t.close}
                  onClick={() => {
                    soundFx.click();
                    onDismiss();
                  }}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700/70 bg-slate-900/70 text-slate-400 transition-colors hover:border-slate-500 hover:bg-slate-800 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* 7-Second Countdown Strip */}
              <div className="h-1 w-full bg-slate-900/90">
                <div className={`achievement-timer-bar h-full w-full ${style.timerBar}`} />
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>
    </div>
  );
};
