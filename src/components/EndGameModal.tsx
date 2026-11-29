import React from 'react';
import { Trophy, ShieldAlert, RotateCcw, Globe2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { getNationVP } from '../engine/gameLogic';
import { formatLocalizedDate, Language, NATION_TEXT_RU, UI_TEXT } from '../i18n/translations';
import { GameState } from '../types/game';
import { soundFx } from '../utils/soundFx';

interface EndGameModalProps {
  lang: Language;
  gameState: GameState;
  isMultiplayer?: boolean;
  onPlayAgain: () => void;
  onReturnToMenu: () => void;
}

export const EndGameModal: React.FC<EndGameModalProps> = ({
  lang,
  gameState,
  isMultiplayer = false,
  onPlayAgain,
  onReturnToMenu,
}) => {
  const isEndScreen = gameState.screen === 'VICTORY' || gameState.screen === 'DEFEAT';
  const t = UI_TEXT[lang];
  const isVictory = gameState.screen === 'VICTORY';
  const player = gameState.nations[gameState.playerNationId];
  const playerName = lang === 'ru' ? NATION_TEXT_RU[player.id]?.name || player.name : player.name;
  const vp = isEndScreen ? getNationVP(gameState, gameState.playerNationId) : 0;
  const captorName = gameState.defeatedByNationId
    ? lang === 'ru'
      ? NATION_TEXT_RU[gameState.defeatedByNationId]?.name ||
        gameState.nations[gameState.defeatedByNationId]?.name ||
        gameState.defeatedByNationId
      : gameState.nations[gameState.defeatedByNationId]?.name || gameState.defeatedByNationId
    : null;
  const victorName = gameState.winnerNationId
    ? lang === 'ru'
      ? NATION_TEXT_RU[gameState.winnerNationId]?.name ||
        gameState.nations[gameState.winnerNationId]?.name ||
        gameState.winnerNationId
      : gameState.nations[gameState.winnerNationId]?.name || gameState.winnerNationId
    : null;

  return (
    <AnimatePresence>
      {isEndScreen && (
        <motion.div
          key={`endgame-backdrop-${gameState.screen}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/92 md:bg-slate-950/80 p-4 md:backdrop-blur-sm"
        >
          <motion.div
            key={`endgame-dialog-${gameState.screen}`}
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, scale: 0.88, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 10 }}
            transition={{ type: 'spring', stiffness: 360, damping: 24, mass: 0.9 }}
            className={`w-full max-w-lg overflow-hidden rounded-2xl border ${
              isVictory ? 'border-amber-500/60' : 'border-rose-500/50'
            } bg-[#0F172A] shadow-2xl`}
          >
            <div
              className={`h-1.5 w-full bg-gradient-to-r ${
                isVictory
                  ? 'from-amber-500 via-yellow-300 to-emerald-400'
                  : 'from-rose-600 via-amber-500 to-slate-600'
              }`}
            />
            <div className="p-6">
              <div className="flex items-center gap-3.5">
                {isVictory ? (
                  <motion.div
                    initial={{ scale: 0.4, rotate: -18 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', stiffness: 450, damping: 18, delay: 0.08 }}
                    className="flex h-13 w-13 shrink-0 items-center justify-center rounded-xl border border-amber-400/50 bg-amber-500/15 text-amber-400 shadow-inner"
                  >
                    <Trophy className="h-7 w-7" />
                  </motion.div>
                ) : (
                  <motion.div
                    initial={{ scale: 0.4, rotate: 12 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', stiffness: 430, damping: 20, delay: 0.08 }}
                    className="flex h-13 w-13 shrink-0 items-center justify-center rounded-xl border border-rose-500/50 bg-rose-500/15 text-rose-400 shadow-inner"
                  >
                    <ShieldAlert className="h-7 w-7" />
                  </motion.div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-400">
                    {formatLocalizedDate(gameState.day, lang)} · {playerName}
                    {!isVictory && captorName ? ` · ${t.defeatedByPrefix} ${captorName}` : ''}
                    {isMultiplayer && victorName
                      ? ` · ${t.winnerAnnouncementLabel.replace('{nation}', victorName)}`
                      : ''}
                  </p>
                  <h2 className="font-display text-3xl font-bold text-white">
                    {isVictory ? t.victoryTitle : t.defeatTitle}
                  </h2>
                </div>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-slate-300">
                {isVictory ? t.victorySummary : t.defeatSummary}
              </p>

              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: 0.12 }}
                className="mt-4 grid grid-cols-2 gap-3 border-y border-slate-800 py-4 text-xs sm:grid-cols-3"
              >
                <div>
                  <span className="text-slate-400">{t.campaignDuration}</span>
                  <p className="font-mono-num mt-0.5 text-lg font-bold text-white">
                    {gameState.day} {t.days}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">{t.victoryPoints}</span>
                  <p className="font-mono-num mt-0.5 text-lg font-bold text-amber-400">
                    {vp} / {gameState.victoryTargetVP}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">{t.battlesWonLost}</span>
                  <p className="font-mono-num mt-0.5 text-lg font-bold text-white">
                    {gameState.stats.battlesWon} / {gameState.stats.battlesLost}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">{t.provincesCaptured}</span>
                  <p className="font-mono-num mt-0.5 text-lg font-bold text-emerald-400">
                    {gameState.stats.provincesCaptured}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">{t.provincesLostLabel}</span>
                  <p className="font-mono-num mt-0.5 text-lg font-bold text-rose-400">
                    {gameState.stats.provincesLost}
                  </p>
                </div>
              </motion.div>

              <div className="mt-6 flex items-center justify-end gap-3">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => {
                    soundFx.click();
                    onReturnToMenu();
                  }}
                  className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Globe2 className="h-4 w-4" />
                  {isMultiplayer ? t.leaveRoomBtn : t.chooseNewFaction}
                </motion.button>
                {!isMultiplayer && (
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => {
                      soundFx.order();
                      onPlayAgain();
                    }}
                    className="flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                    {t.playAgain}
                  </motion.button>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
