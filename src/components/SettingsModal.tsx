import React, { useRef } from 'react';
import { BookOpen, FlaskConical, Music, Terminal, Volume2, VolumeX, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Language, UI_TEXT } from '../i18n/translations';
import { soundFx } from '../utils/soundFx';

interface SettingsModalProps {
  open: boolean;
  lang: Language;
  muted: boolean;
  sfxVolume: number;
  musicVolume: number;
  learningEnabled: boolean;
  experimentalResearchTree: boolean;
  onChangeLang: (lang: Language) => void;
  onToggleMute: () => void;
  onChangeSfxVolume: (val: number) => void;
  onChangeMusicVolume: (val: number) => void;
  onToggleLearning: () => void;
  onToggleExperimentalResearchTree: () => void;
  onOpenDevMenu?: () => void;
  onSecretDevTrigger?: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  lang,
  muted,
  sfxVolume,
  musicVolume,
  learningEnabled,
  experimentalResearchTree,
  onChangeLang,
  onToggleMute,
  onChangeSfxVolume,
  onChangeMusicVolume,
  onToggleLearning,
  onToggleExperimentalResearchTree,
  onOpenDevMenu,
  onSecretDevTrigger,
  onClose,
}) => {
  const t = UI_TEXT[lang];
  const sfxPct = Math.round(sfxVolume * 100);
  const musicPct = Math.round(musicVolume * 100);
  const titleTapRef = useRef<{ count: number; lastAt: number }>({ count: 0, lastAt: 0 });

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="settings-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 md:bg-slate-950/80 p-4 md:backdrop-blur-sm"
        >
          <motion.div
            key="settings-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-modal-title"
            initial={{ opacity: 0, scale: 0.92, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28, mass: 0.85 }}
            className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0F172A] p-5 sm:p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2
                id="settings-modal-title"
                onClick={() => {
                  if (!onSecretDevTrigger) return;
                  const now = Date.now();
                  const nextCount = now - titleTapRef.current.lastAt <= 2500 ? titleTapRef.current.count + 1 : 1;
                  titleTapRef.current = { count: nextCount, lastAt: now };
                  if (nextCount >= 5) {
                    titleTapRef.current = { count: 0, lastAt: 0 };
                    onClose();
                    onSecretDevTrigger();
                  }
                }}
                className="font-display text-2xl font-bold text-white select-none"
              >
                {t.settingsTitle}
              </h2>
              <button
                type="button"
                onClick={() => {
                  soundFx.click();
                  onClose();
                }}
                aria-label={t.close}
                className="flex h-10 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              {/* Language Switch */}
              <div>
                <label className="block text-xs font-semibold tracking-wider text-slate-400">
                  {t.languageLabel}
                </label>
                <div className="mt-2 grid grid-cols-2 gap-2 rounded-lg border border-slate-800 bg-slate-900 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.click();
                      onChangeLang('en');
                    }}
                    className={`min-h-[40px] rounded-md py-2 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      lang === 'en'
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.click();
                      onChangeLang('ru');
                    }}
                    className={`min-h-[40px] rounded-md py-2 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      lang === 'ru'
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    Русский
                  </button>
                </div>
              </div>

              {/* Learning & Hints Switch */}
              <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-900/70 px-4 py-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <BookOpen
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      learningEnabled ? 'text-amber-400' : 'text-slate-500'
                    }`}
                  />
                  <div className="min-w-0">
                    <span className="block text-sm font-medium text-slate-100">{t.learningLabel}</span>
                    <span className="mt-0.5 block text-xs leading-snug text-slate-400">
                      {t.learningDesc}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={learningEnabled}
                  aria-label={t.learningLabel}
                  onClick={() => {
                    soundFx.click();
                    onToggleLearning();
                  }}
                  className="flex min-h-[44px] items-center gap-2 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-lg px-1"
                >
                  <span
                    className={`text-xs font-semibold ${
                      learningEnabled ? 'text-emerald-300' : 'text-slate-400'
                    }`}
                  >
                    {learningEnabled ? t.learningOn : t.learningOff}
                  </span>
                  <span
                    className={`relative inline-flex h-7 w-12 items-center rounded-full border transition-colors duration-200 ${
                      learningEnabled
                        ? 'border-emerald-400/50 bg-emerald-600'
                        : 'border-slate-700 bg-slate-800'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ${
                        learningEnabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </span>
                </button>
              </div>

              {/* Experimental Research Tree Switch */}
              <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-900/70 px-4 py-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <FlaskConical
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      experimentalResearchTree ? 'text-sky-400' : 'text-slate-500'
                    }`}
                  />
                  <div className="min-w-0">
                    <span className="block text-sm font-medium text-slate-100">
                      {t.expTechTreeLabel}
                    </span>
                    <span className="mt-0.5 block text-xs leading-snug text-slate-400">
                      {t.expTechTreeDesc}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={experimentalResearchTree}
                  aria-label={t.expTechTreeLabel}
                  onClick={() => {
                    soundFx.click();
                    onToggleExperimentalResearchTree();
                  }}
                  className="flex min-h-[44px] items-center gap-2 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-lg px-1"
                >
                  <span
                    className={`text-xs font-semibold ${
                      experimentalResearchTree ? 'text-sky-300' : 'text-slate-400'
                    }`}
                  >
                    {experimentalResearchTree ? t.learningOn : t.learningOff}
                  </span>
                  <span
                    className={`relative inline-flex h-7 w-12 items-center rounded-full border transition-colors duration-200 ${
                      experimentalResearchTree
                        ? 'border-sky-400/50 bg-sky-600'
                        : 'border-slate-700 bg-slate-800'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ${
                        experimentalResearchTree ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </span>
                </button>
              </div>

              {/* Audio & Music Controls */}
              <div className="space-y-3.5 rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {muted ? (
                      <VolumeX className="h-4 w-4 text-slate-400 shrink-0" />
                    ) : (
                      <Volume2 className="h-4 w-4 text-amber-400 shrink-0" />
                    )}
                    <span className="text-sm font-medium text-slate-200">{t.audioControlsTitle}</span>
                  </div>
                  <button
                    type="button"
                    onClick={onToggleMute}
                    className={`min-h-[36px] rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      muted
                        ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        : 'bg-emerald-600 text-white hover:bg-emerald-500'
                    }`}
                  >
                    {muted ? t.soundOff : t.soundOn}
                  </button>
                </div>

                {/* SFX Volume Slider */}
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span className="flex items-center gap-1.5">
                      <Volume2 className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                      <span>{t.sfxVolumeLabel}</span>
                    </span>
                    <span className="font-mono-num font-semibold text-amber-300">
                      {muted ? '0%' : `${sfxPct}%`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={sfxPct}
                    disabled={muted}
                    aria-label={t.sfxVolumeLabel}
                    onChange={(e) => {
                      const v = Number(e.target.value) / 100;
                      onChangeSfxVolume(v);
                    }}
                    onMouseUp={() => soundFx.click()}
                    onTouchEnd={() => soundFx.click()}
                    className="mt-1.5 h-2 w-full cursor-pointer accent-amber-500 disabled:cursor-not-allowed disabled:opacity-45"
                  />
                </div>

                {/* Music Volume Slider */}
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span className="flex items-center gap-1.5">
                      <Music className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                      <span>{t.musicVolumeLabel}</span>
                    </span>
                    <span className="font-mono-num font-semibold text-sky-300">
                      {muted ? '0%' : `${musicPct}%`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={musicPct}
                    disabled={muted}
                    aria-label={t.musicVolumeLabel}
                    onChange={(e) => {
                      const v = Number(e.target.value) / 100;
                      onChangeMusicVolume(v);
                    }}
                    className="mt-1.5 h-2 w-full cursor-pointer accent-sky-400 disabled:cursor-not-allowed disabled:opacity-45"
                  />
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between gap-3">
              {onOpenDevMenu ? (
                <button
                  type="button"
                  onClick={() => {
                    soundFx.click();
                    onClose();
                    onOpenDevMenu();
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-2 text-[11px] font-semibold text-slate-400 transition-colors hover:border-amber-500/40 hover:text-amber-300 cursor-pointer"
                >
                  <Terminal className="h-3.5 w-3.5 text-amber-400/80" />
                  <span>{t.devMenuTriggerLabel}</span>
                </button>
              ) : (
                <span />
              )}

              <button
                type="button"
                onClick={() => {
                  soundFx.click();
                  onClose();
                }}
                className="min-h-[40px] rounded-lg bg-slate-800 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-700 cursor-pointer"
              >
                {t.close}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
