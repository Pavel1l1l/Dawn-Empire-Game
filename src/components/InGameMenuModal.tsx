import React, { useEffect, useState } from 'react';
import { Check, Clock, Home, Keyboard, Play, Save, Settings, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { formatLocalizedDate, Language, NATION_TEXT_RU, UI_TEXT } from '../i18n/translations';
import { GameState } from '../types/game';
import { formatSaveTimestamp } from '../utils/saveGame';
import { soundFx } from '../utils/soundFx';
import { NationFlagBadge } from './NationFlagBadge';
import { PWAInstallButton } from './PWAInstallButton';

interface InGameMenuModalProps {
  open: boolean;
  lang: Language;
  gameState: GameState;
  lastSavedAt: number | null;
  isMultiplayer?: boolean;
  onContinue: () => void;
  onSaveGame: () => void;
  onOpenSettings: () => void;
  onOpenShortcuts?: () => void;
  onExitToMainMenu: () => void;
}

export const InGameMenuModal: React.FC<InGameMenuModalProps> = ({
  open,
  lang,
  gameState,
  lastSavedAt,
  isMultiplayer = false,
  onContinue,
  onSaveGame,
  onOpenSettings,
  onOpenShortcuts,
  onExitToMainMenu,
}) => {
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    if (!open) {
      setJustSaved(false);
    }
  }, [open]);

  useEffect(() => {
    if (!justSaved) return;
    const timer = window.setTimeout(() => setJustSaved(false), 2400);
    return () => window.clearTimeout(timer);
  }, [justSaved]);

  const t = UI_TEXT[lang];
  const player = gameState.nations[gameState.playerNationId];
  const nationName = lang === 'ru' ? NATION_TEXT_RU[player.id]?.name || player.name : player.name;
  const diffLabel = t[gameState.difficulty] || gameState.difficulty;
  const lastSaveFormatted = lastSavedAt ? formatSaveTimestamp(lastSavedAt, lang) : t.noSaveYet;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="ingame-menu-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onContinue}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 md:bg-slate-950/75 p-4 md:backdrop-blur-sm"
        >
          <motion.div
            key="ingame-menu-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="in-game-menu-title"
            initial={{ opacity: 0, scale: 0.92, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28, mass: 0.85 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-slate-700 bg-[#0F172A] p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3.5">
              <div className="flex items-center gap-3 min-w-0">
                <NationFlagBadge
                  nationId={player.id}
                  flagCode={player.flagCode}
                  name={nationName}
                  color={player.color}
                  borderColor={player.borderColor}
                  sizeClass="h-10 w-10"
                  roundedClass="rounded-lg"
                  textClass="text-xs font-bold"
                />
                <div className="min-w-0">
                  <h2
                    id="in-game-menu-title"
                    className="font-display text-xl font-bold tracking-wide text-white truncate"
                  >
                    {t.gameMenuTitle}
                  </h2>
                  <p className="font-mono-num text-xs text-slate-400 truncate">
                    {nationName} · {formatLocalizedDate(gameState.day, lang)} · {diffLabel}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundFx.click();
                  onContinue();
                }}
                aria-label={t.close}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!isMultiplayer && (
              <>
                <div className="mt-3.5 flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0 text-slate-300">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                    <span className="truncate">{t.lastSaveLabel}:</span>
                  </div>
                  <span
                    className={`font-mono-num font-semibold whitespace-nowrap shrink-0 ${
                      justSaved
                        ? 'text-emerald-300'
                        : lastSavedAt
                          ? 'text-slate-100'
                          : 'text-slate-500'
                    }`}
                  >
                    {justSaved ? t.savedNowFeedback : lastSaveFormatted}
                  </span>
                </div>

                <p className="mt-1.5 text-center text-[11px] text-slate-500">{t.autosaveHint}</p>
              </>
            )}

            <div className="mt-4 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  soundFx.order();
                  onContinue();
                }}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-slate-950" />
                <span>{t.continueGameBtn}</span>
              </button>

              {!isMultiplayer && (
                <button
                  type="button"
                  onClick={() => {
                    soundFx.milestone();
                    onSaveGame();
                    setJustSaved(true);
                  }}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-600/60 bg-emerald-950/45 px-4 py-2.5 text-sm font-semibold text-emerald-200 transition-colors hover:bg-emerald-900/60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {justSaved ? (
                    <Check className="h-4 w-4 text-emerald-300" />
                  ) : (
                    <Save className="h-4 w-4 text-emerald-300" />
                  )}
                  <span>{justSaved ? t.savedNowFeedback : t.saveGameBtn}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  soundFx.click();
                  onOpenSettings();
                }}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:border-amber-500/60 hover:bg-slate-800 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Settings className="h-4 w-4 text-amber-400" />
                <span>{t.inGameSettingsBtn}</span>
              </button>

              {onOpenShortcuts && (
                <button
                  type="button"
                  onClick={() => {
                    soundFx.click();
                    onOpenShortcuts();
                  }}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:border-sky-500/60 hover:bg-slate-800 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Keyboard className="h-4 w-4 text-sky-400" />
                  <span>{t.shortcutsTitle}</span>
                </button>
              )}

              <PWAInstallButton lang={lang} variant="menu" />

              <button
                type="button"
                onClick={() => {
                  soundFx.click();
                  onExitToMainMenu();
                }}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-800 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Home className="h-4 w-4 text-slate-400" />
                <span>{isMultiplayer ? t.leaveRoomBtn : t.exitToMainMenuBtn}</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
