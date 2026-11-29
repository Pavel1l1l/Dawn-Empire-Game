import React, { memo } from 'react';
import {
  Pause,
  Play,
  Volume2,
  VolumeX,
  Menu,
  Save,
  Users,
  Package,
  Compass,
  Trophy,
  Flame,
  Bot,
  Globe,
  Languages,
  Swords,
  Scale,
  Keyboard,
  ScrollText,
  ShieldCheck,
} from 'lucide-react';
import { GameState } from '../types/game';
import {
  getBattlePosture,
  getDailyIncome,
  getNationVP,
  getWarSupport,
} from '../engine/gameLogic';
import { formatLocalizedDate, Language, NATION_TEXT_RU, UI_TEXT } from '../i18n/translations';
import { MultiplayerRoomSnapshot } from '../multiplayer/types';
import { formatSaveTimeOnly, formatSaveTimestamp } from '../utils/saveGame';
import { soundFx } from '../utils/soundFx';
import { NationFlagBadge } from './NationFlagBadge';

interface TopCommandBarProps {
  lang: Language;
  gameState: GameState;
  muted: boolean;
  lastSavedAt: number | null;
  multiplayerRoom?: MultiplayerRoomSnapshot | null;
  mpStatus?: 'disconnected' | 'connecting' | 'reconnecting' | 'connected';
  onChangeLang: (lang: Language) => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onSetSpeed: (speed: 1 | 2 | 4) => void;
  onToggleAutoFrontline: () => void;
  onJumpToDefense: (provinceId: string) => void;
  onOpenCabinet?: () => void;
  onOpenShortcuts?: () => void;
  onOpenBattleLog?: () => void;
  onOpenMenu: () => void;
}

export const TopCommandBar: React.FC<TopCommandBarProps> = memo(({
  lang,
  gameState,
  muted,
  lastSavedAt,
  multiplayerRoom = null,
  mpStatus = 'connected',
  onChangeLang,
  onToggleMute,
  onTogglePause,
  onSetSpeed,
  onToggleAutoFrontline,
  onJumpToDefense,
  onOpenCabinet,
  onOpenShortcuts,
  onOpenBattleLog,
  onOpenMenu,
}) => {
  const t = UI_TEXT[lang];
  const player = gameState.nations[gameState.playerNationId];
  const playerName = lang === 'ru' ? NATION_TEXT_RU[player.id]?.name || player.name : player.name;
  const income = getDailyIncome(gameState, gameState.playerNationId);
  const vp = getNationVP(gameState, gameState.playerNationId);
  const warSupport = getWarSupport(player);
  const battlePosture = getBattlePosture(player);
  const postureLabel = t[`posture_${battlePosture}`] || battlePosture;
  const tensionPct = Math.max(0, Math.min(100, Math.round(gameState.worldTension)));
  const tensionArcLen = 44;
  const tensionDash = Math.max(2, Math.round((tensionPct / 100) * tensionArcLen));
  const tensionStroke =
    tensionPct >= 75 ? '#FB7185' : tensionPct >= 45 ? '#F59E0B' : '#38BDF8';
  const defenseBattles = gameState.battles.filter(
    (b) => b.defenderNationId === gameState.playerNationId
  );

  const cycleSpeed = () => {
    const next: 1 | 2 | 4 = gameState.speed === 1 ? 2 : gameState.speed === 2 ? 4 : 1;
    soundFx.click();
    onSetSpeed(next);
  };

  return (
    <header className="relative z-30 flex flex-col gap-1.5 border-b border-amber-500/25 bg-gradient-to-b from-[#131E31] to-[#0B1220] px-2.5 py-2 shadow-lg md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-4 md:px-4 md:py-2">
      {/* Zone 1: Nation Crest (opens War Cabinet) & Core Theater Resources */}
      <div className="flex items-center justify-between gap-2 md:justify-start md:gap-4">
        <button
          type="button"
          onClick={() => {
            if (!onOpenCabinet) return;
            soundFx.click();
            onOpenCabinet();
          }}
          title={`${t.drawerCabinetTitle} [Q]`}
          className={`group flex items-center gap-2 pr-2.5 border-r border-slate-700/80 md:pr-3 md:gap-2.5 text-left transition-colors ${
            onOpenCabinet ? 'cursor-pointer hover:opacity-95' : 'cursor-default'
          }`}
        >
          <NationFlagBadge
            nationId={player.id}
            flagCode={player.flagCode}
            name={playerName}
            color={player.color}
            borderColor={player.borderColor}
            sizeClass="h-8 w-8 md:h-9 md:w-9"
            roundedClass="rounded-md"
            borderWidthClass="border-2"
            textClass="text-[11px] md:text-xs font-bold"
            className="transition-transform group-hover:scale-105"
          />
          <div className="leading-tight min-w-0">
            <span className="font-display block text-base md:text-lg font-bold tracking-wide text-white group-hover:text-amber-300 transition-colors whitespace-nowrap truncate max-w-[104px] sm:max-w-none">
              {playerName}
            </span>
            <span className="hidden sm:block text-[10.5px] font-medium text-amber-300/85 whitespace-nowrap">
              {gameState.puppetOf
                ? t.puppetStatusLabel.replace(
                    '{nation}',
                    lang === 'ru'
                      ? NATION_TEXT_RU[gameState.puppetOf]?.name || gameState.nations[gameState.puppetOf]?.name || gameState.puppetOf
                      : gameState.nations[gameState.puppetOf]?.name || gameState.puppetOf
                  )
                : postureLabel}
            </span>
          </div>
        </button>

        <div className="flex items-center gap-2.5 sm:gap-4 text-xs">
          <div className="flex items-center gap-1">
            <Users className="h-3.5 w-3.5 md:h-4 md:w-4 text-sky-400 shrink-0" />
            <div>
              <span className="font-mono-num font-semibold text-white">
                {Math.round(player.manpower).toLocaleString()}
              </span>
              <span className="hidden sm:inline ml-1 font-mono-num text-[11px] text-emerald-400">
                +{income.manpower}
              </span>
              <span className="ml-1 hidden text-slate-400 xl:inline">{t.manpowerLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <Package className="h-3.5 w-3.5 md:h-4 md:w-4 text-amber-400 shrink-0" />
            <div>
              <span className="font-mono-num font-semibold text-white">
                {Math.round(player.supplies)}
              </span>
              <span className="hidden sm:inline ml-1 font-mono-num text-[11px] text-emerald-400">
                +{income.supplies}
              </span>
              <span className="ml-1 hidden text-slate-400 xl:inline">{t.suppliesLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <Compass className="h-3.5 w-3.5 md:h-4 md:w-4 text-violet-400 shrink-0" />
            <div>
              <span className="font-mono-num font-semibold text-white">
                {Math.round(player.commandPoints)}
              </span>
              <span className="ml-1 hidden text-slate-400 xl:inline">{t.commandLabel}</span>
            </div>
          </div>

          <div className="hidden items-center gap-1.5 md:flex" title={t.stabilityLabel}>
            <Scale className="h-3.5 w-3.5 md:h-4 md:w-4 text-teal-400 shrink-0" />
            <div>
              <span
                className={`font-mono-num font-semibold ${
                  player.stability >= 70
                    ? 'text-emerald-300'
                    : player.stability >= 45
                      ? 'text-white'
                      : 'text-amber-300'
                }`}
              >
                {Math.round(player.stability)}%
              </span>
              <span className="ml-1 hidden text-slate-400 xl:inline">{t.stabilityLabel}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!onOpenCabinet) return;
              soundFx.click();
              onOpenCabinet();
            }}
            className={`hidden items-center gap-1.5 md:flex rounded-md px-1.5 py-0.5 transition-colors ${
              onOpenCabinet ? 'hover:bg-slate-800/80 cursor-pointer' : 'cursor-default'
            }`}
            title={`${t.warSupportTooltip} · ${t.drawerCabinetTitle} [Q]`}
          >
            <Flame className="h-3.5 w-3.5 md:h-4 md:w-4 text-amber-400 shrink-0" />
            <div>
              <span
                className={`font-mono-num font-semibold ${
                  warSupport >= 65
                    ? 'text-amber-300'
                    : warSupport >= 40
                      ? 'text-slate-100'
                      : 'text-rose-300'
                }`}
              >
                {warSupport}%
              </span>
              <span className="ml-1 hidden text-slate-400 xl:inline">{t.warSupportLabel}</span>
            </div>
          </button>

          <div className="hidden items-center gap-1.5 md:flex">
            <Trophy className="h-4 w-4 text-emerald-400 shrink-0" />
            <div>
              <span className="font-mono-num font-semibold text-white">
                {vp} / {gameState.victoryTargetVP}
              </span>
              <span className="ml-1 text-slate-400">{t.vpShort}</span>
            </div>
          </div>

          {/* World Tension Arc Dial (HOI4-inspired theater escalation gauge) */}
          <div
            className="hidden items-center gap-1.5 rounded-md border border-slate-700/80 bg-slate-950/70 px-2 py-0.5 lg:flex"
            title={t.worldTensionTooltip.replace('{pct}', String(tensionPct))}
          >
            <svg width="32" height="18" viewBox="0 0 32 18" className="shrink-0 overflow-visible">
              <path
                d="M 3 16 A 13 13 0 0 1 29 16"
                fill="none"
                stroke="#1E293B"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <path
                d="M 3 16 A 13 13 0 0 1 29 16"
                fill="none"
                stroke={tensionStroke}
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeDasharray={`${tensionDash} ${tensionArcLen}`}
              />
              <circle cx="16" cy="15.5" r="2" fill={tensionStroke} />
            </svg>
            <div className="leading-none">
              <span className="font-mono-num text-[11px] font-bold text-white">{tensionPct}%</span>
              <span className="ml-1 text-[10px] text-slate-400">{t.tensionLabel}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Zone 2: Time Controls, Auto-Frontline & Utility */}
      <div className="flex items-center justify-between gap-1.5 md:justify-end md:gap-2.5 shrink-0">
        <div className="flex items-center gap-1.5">
          {/* Calendar & Speed Cluster */}
          <div className="flex items-center gap-1 rounded-lg border border-amber-500/25 bg-slate-950/85 px-2 py-0.5 md:px-2.5 md:py-1">
            <span className="font-mono-num min-w-[78px] sm:min-w-[92px] text-[11px] sm:text-xs font-semibold text-slate-100">
              {formatLocalizedDate(gameState.day, lang)}
            </span>

            <button
              type="button"
              onClick={() => {
                soundFx.click();
                onTogglePause();
              }}
              title={
                gameState.paused && gameState.multiplayerMode && gameState.lastPausedByName
                  ? `${t.pausedByLabel.replace('{name}', gameState.lastPausedByName)} [Space]`
                  : `${gameState.paused ? t.paused : t.live} [Space]`
              }
              aria-label={gameState.paused ? 'Resume game' : 'Pause game'}
              className={`flex h-9 md:h-7 items-center gap-1 rounded px-2.5 md:px-2 text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer ${
                gameState.paused
                  ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                  : 'bg-slate-800 text-emerald-300 hover:bg-slate-700'
              }`}
            >
              {gameState.paused ? (
                <Play className="h-3.5 w-3.5 fill-current" />
              ) : (
                <Pause className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline whitespace-nowrap">
                {gameState.paused
                  ? gameState.multiplayerMode && gameState.lastPausedByName
                    ? t.pausedByLabel.replace('{name}', gameState.lastPausedByName)
                    : t.paused
                  : t.live}
              </span>
            </button>

            {/* Mobile compact single-tap speed cycle */}
            <button
              type="button"
              onClick={cycleSpeed}
              aria-label="Cycle speed"
              className="sm:hidden flex h-9 items-center justify-center rounded bg-slate-800 px-2.5 font-mono-num text-[11px] font-semibold text-amber-300 cursor-pointer"
            >
              {gameState.speed}x
            </button>

            {/* Desktop inline speed selectors */}
            <div className="hidden sm:flex items-center gap-0.5 border-l border-slate-800 pl-1.5">
              {([1, 2, 4] as const).map((spd, idx) => (
                <button
                  key={spd}
                  type="button"
                  title={`${spd}x [${idx + 1}]`}
                  onClick={() => {
                    soundFx.click();
                    onSetSpeed(spd);
                  }}
                  className={`rounded px-1.5 py-1 font-mono-num text-[11px] font-semibold transition-colors cursor-pointer ${
                    gameState.speed === spd
                      ? 'bg-slate-700 text-amber-300'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundFx.click();
              onToggleAutoFrontline();
            }}
            title={`${gameState.autoFrontline ? t.autoFrontOn : t.autoFrontOff} [G]`}
            aria-label={gameState.autoFrontline ? t.autoFrontOn : t.autoFrontOff}
            className={`flex h-9 md:h-8 items-center gap-1 rounded-lg border px-2.5 md:px-2 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              gameState.autoFrontline
                ? 'border-emerald-500/70 bg-emerald-950/60 text-emerald-300'
                : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Bot className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">
              {gameState.autoFrontline ? t.autoFrontOn : t.autoFrontOff}
            </span>
          </button>

          {defenseBattles.length > 0 && (
            <button
              type="button"
              onClick={() => {
                soundFx.order();
                onJumpToDefense(defenseBattles[0].provinceId);
              }}
              aria-label={t.underAttackBadge}
              className="flex h-9 md:h-8 items-center gap-1 rounded-lg border border-rose-500/80 bg-rose-950/90 px-2.5 md:px-2 text-[11px] sm:text-xs font-bold text-rose-200 transition-colors hover:bg-rose-900 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Swords className="h-3.5 w-3.5 text-rose-400 shrink-0" />
              <span className="hidden md:inline">{t.underAttackBadge}</span>
              <span className="font-mono-num">({defenseBattles.length})</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1">
          {multiplayerRoom ? (
            <div
              title={`${t.multiplayerBadge}: ${multiplayerRoom.roomCode} · ${multiplayerRoom.players.filter((p) => p.connected !== false).length} ${t.playersOnlineLabel}`}
              className={`hidden sm:flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                mpStatus === 'reconnecting'
                  ? 'border-amber-500/60 bg-amber-950/50 text-amber-200'
                  : 'border-sky-500/40 bg-sky-950/40 text-sky-200'
              }`}
            >
              <Globe
                className={`h-3.5 w-3.5 shrink-0 ${
                  mpStatus === 'reconnecting' ? 'text-amber-300 animate-pulse' : 'text-sky-400'
                }`}
              />
              {mpStatus === 'reconnecting' ? (
                <span>{t.reconnectingLabel}</span>
              ) : (
                <>
                  <span className="font-mono-num tracking-wide text-amber-300">
                    {multiplayerRoom.roomCode}
                  </span>
                  <span className="text-slate-500" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono-num text-slate-200">
                    {multiplayerRoom.players.filter((p) => p.connected !== false).length}{' '}
                    {t.playersOnlineLabel}
                  </span>
                </>
              )}
            </div>
          ) : (
            <div
              title={
                lastSavedAt
                  ? `${t.lastSaveLabel}: ${formatSaveTimestamp(lastSavedAt, lang)} · ${t.autosaveHint}`
                  : t.autosaveHint
              }
              className="hidden sm:flex h-8 items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/90 px-2 text-[11px] font-medium text-slate-300 whitespace-nowrap shrink-0"
            >
              <Save className={`h-3.5 w-3.5 shrink-0 ${lastSavedAt ? 'text-emerald-400' : 'text-slate-500'}`} />
              <span className="font-mono-num">
                {lastSavedAt ? `${t.savedBadgeShort} ${formatSaveTimeOnly(lastSavedAt, lang)}` : t.noSaveYet}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              soundFx.click();
              onChangeLang(lang === 'en' ? 'ru' : 'en');
            }}
            title="EN / RU"
            className="flex h-9 md:h-8 items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 md:px-2 text-[11px] sm:text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <Languages className="h-3.5 w-3.5 text-amber-400" />
            <span>{lang.toUpperCase()}</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            className="flex h-9 w-9 md:h-8 md:w-8 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          {onOpenBattleLog && (
            <button
              type="button"
              onClick={() => {
                soundFx.click();
                onOpenBattleLog();
              }}
              aria-label={t.battleLogTitle}
              title={`${t.battleLogTitle} [L]`}
              className="flex h-9 md:h-8 items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 text-[11px] sm:text-xs font-semibold text-slate-200 hover:border-rose-500/60 hover:bg-slate-800 hover:text-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ScrollText className="h-3.5 w-3.5 text-rose-400 shrink-0" />
              <span className="hidden sm:inline">{t.battleLogBtn}</span>
              {(gameState.battleHistory?.length || 0) > 0 && (
                <span className="font-mono-num rounded bg-slate-800 px-1 text-[10px] font-bold text-amber-300">
                  {gameState.battleHistory?.length}
                </span>
              )}
            </button>
          )}

          {onOpenShortcuts && (
            <button
              type="button"
              onClick={() => {
                soundFx.click();
                onOpenShortcuts();
              }}
              aria-label={t.shortcutsTitle}
              title={`${t.shortcutsTitle} [K / ?]`}
              className="hidden sm:flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-amber-300 cursor-pointer"
            >
              <Keyboard className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              soundFx.click();
              onOpenMenu();
            }}
            aria-label={t.menu}
            title={`${t.menu} [Esc]`}
            className="flex h-9 md:h-8 items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Menu className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t.menu}</span>
          </button>
        </div>
      </div>
    </header>
  );
});
