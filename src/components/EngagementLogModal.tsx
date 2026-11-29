import React, { useMemo, useState } from 'react';
import {
  Crosshair,
  MapPin,
  ScrollText,
  Shield,
  Skull,
  Swords,
  Trophy,
  X,
  ArrowUpDown,
  Clock,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { TERRAIN_INFO } from '../data/gameData';
import {
  formatLocalizedDate,
  getProvinceName,
  Language,
  NATION_TEXT_RU,
  TERRAIN_TEXT_RU,
  UI_TEXT,
} from '../i18n/translations';
import { BattleEngagementRecord, CombatPhase, GameState } from '../types/game';
import { soundFx } from '../utils/soundFx';
import { NationFlagBadge } from './NationFlagBadge';

interface EngagementLogModalProps {
  open: boolean;
  lang: Language;
  gameState: GameState;
  onJumpToProvince: (provinceId: string) => void;
  onClose: () => void;
}

type LogFilter = 'all' | 'yours' | 'wins' | 'losses';

function getPhaseLabel(phase: CombatPhase, t: (typeof UI_TEXT)['en']): string {
  switch (phase) {
    case 'probe':
      return t.phaseProbe;
    case 'assault':
      return t.phaseAssault;
    case 'breakthrough':
      return t.phaseBreakthrough;
    case 'hold':
      return t.phaseHold;
    case 'counterattack':
      return t.phaseCounterattack;
    case 'encirclement':
      return t.phaseEncirclement;
    default:
      return t.phaseAssault;
  }
}

function getOutcomeMeta(
  outcome: BattleEngagementRecord['outcome'],
  t: (typeof UI_TEXT)['en']
): { label: string; badgeClass: string } {
  switch (outcome) {
    case 'captured':
      return {
        label: t.outcomeCaptured,
        badgeClass: 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300',
      };
    case 'amphibious_captured':
      return {
        label: t.outcomeAmphibiousCaptured,
        badgeClass: 'border-cyan-500/45 bg-cyan-500/15 text-cyan-300',
      };
    case 'repulsed':
      return {
        label: t.outcomeRepulsed,
        badgeClass: 'border-amber-500/45 bg-amber-500/15 text-amber-300',
      };
    case 'amphibious_repulsed':
      return {
        label: t.outcomeAmphibiousRepulsed,
        badgeClass: 'border-sky-500/45 bg-sky-500/15 text-sky-300',
      };
    case 'stalled':
    default:
      return {
        label: t.outcomeStalled,
        badgeClass: 'border-slate-600/60 bg-slate-800/80 text-slate-300',
      };
  }
}

export const EngagementLogModal: React.FC<EngagementLogModalProps> = ({
  open,
  lang,
  gameState,
  onJumpToProvince,
  onClose,
}) => {
  const t = UI_TEXT[lang];
  const [filter, setFilter] = useState<LogFilter>('all');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');

  const history = gameState.battleHistory || [];
  const playerId = gameState.playerNationId;

  const summary = useMemo(() => {
    let enemyCasualties = 0;
    let ownCasualties = 0;
    for (const rec of history) {
      if (rec.attackerNationId === playerId) {
        ownCasualties += rec.attackerCasualties;
        enemyCasualties += rec.defenderCasualties;
      } else if (rec.defenderNationId === playerId) {
        ownCasualties += rec.defenderCasualties;
        enemyCasualties += rec.attackerCasualties;
      }
    }
    return {
      won: gameState.stats.battlesWon,
      lost: gameState.stats.battlesLost,
      enemyCasualties,
      ownCasualties,
    };
  }, [history, playerId, gameState.stats.battlesWon, gameState.stats.battlesLost]);

  const filteredRecords = useMemo(() => {
    const base = history.filter((rec) => {
      if (filter === 'yours') {
        return rec.attackerNationId === playerId || rec.defenderNationId === playerId;
      }
      if (filter === 'wins') {
        return rec.winnerNationId === playerId;
      }
      if (filter === 'losses') {
        return rec.loserNationId === playerId;
      }
      return true;
    });
    return sortOrder === 'newest' ? base : [...base].reverse();
  }, [history, filter, sortOrder, playerId]);

  const filters: Array<{ id: LogFilter; label: string }> = [
    { id: 'all', label: t.battleFilterAll },
    { id: 'yours', label: t.battleFilterYours },
    { id: 'wins', label: t.battleFilterWins },
    { id: 'losses', label: t.battleFilterLosses },
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="engagement-log-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/92 md:bg-slate-950/80 p-3 sm:p-5 md:backdrop-blur-sm"
        >
          <motion.div
            key="engagement-log-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="engagement-log-title"
            initial={{ opacity: 0, scale: 0.92, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28, mass: 0.85 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-700/90 bg-[#0D1526] shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-5 py-4 sm:px-6">
              <div className="flex items-start gap-3 min-w-0">
                <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-500/40 bg-rose-500/15 text-rose-300">
                  <ScrollText className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <h2
                    id="engagement-log-title"
                    className="font-display text-2xl font-bold tracking-wide text-white truncate"
                  >
                    {t.battleLogTitle}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">{t.battleLogSubtitle}</p>
                </div>
              </div>
              <button
                type="button"
                aria-label={t.close}
                onClick={() => {
                  soundFx.click();
                  onClose();
                }}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Summary KPI Strip */}
            <div className="grid grid-cols-2 gap-2.5 border-b border-slate-800/80 bg-slate-900/60 px-5 py-3 sm:grid-cols-4 sm:px-6">
              <div className="rounded-xl border border-emerald-800/45 bg-emerald-950/20 px-3 py-2">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-300">
                  <Trophy className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{t.battlesWon}</span>
                </div>
                <p className="mt-0.5 font-mono-num text-lg font-bold text-white">{summary.won}</p>
              </div>
              <div className="rounded-xl border border-rose-800/45 bg-rose-950/20 px-3 py-2">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-rose-300">
                  <Shield className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{t.battlesLost}</span>
                </div>
                <p className="mt-0.5 font-mono-num text-lg font-bold text-white">{summary.lost}</p>
              </div>
              <div className="rounded-xl border border-amber-800/40 bg-amber-950/20 px-3 py-2">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-amber-300">
                  <Crosshair className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{t.battleSummaryLossesOut}</span>
                </div>
                <p className="mt-0.5 font-mono-num text-lg font-bold text-white">
                  {summary.enemyCasualties.toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl border border-slate-700/70 bg-slate-950/60 px-3 py-2">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
                  <Skull className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                  <span className="truncate">{t.battleSummaryLossesIn}</span>
                </div>
                <p className="mt-0.5 font-mono-num text-lg font-bold text-white">
                  {summary.ownCasualties.toLocaleString()}
                </p>
              </div>
            </div>

            {/* Filter Tabs & Chronological Sort Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 px-5 py-2.5 sm:px-6">
              <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-950/80 p-1 overflow-x-auto">
                {filters.map((item) => {
                  const active = filter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        soundFx.click();
                        setFilter(item.id);
                      }}
                      className={`relative rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active ? 'text-slate-950' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="battle-log-filter"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-lg bg-amber-400"
                        />
                      )}
                      <span className="relative z-10">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  soundFx.click();
                  setSortOrder((cur) => (cur === 'newest' ? 'oldest' : 'newest'));
                }}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-400/60 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowUpDown className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                <span>{sortOrder === 'newest' ? t.sortNewest : t.sortOldest}</span>
              </button>
            </div>

            {/* Chronological Engagements Feed */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3">
              {filteredRecords.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-950/40 py-12 px-4 text-center">
                  <Swords className="h-9 w-9 text-slate-600" />
                  <p className="mt-3 text-sm font-medium text-slate-400">{t.battleLogEmpty}</p>
                </div>
              ) : (
                filteredRecords.map((rec) => {
                  const prov = gameState.provinces[rec.provinceId];
                  const provName = prov
                    ? getProvinceName(prov.id, prov.name, lang)
                    : rec.provinceId;
                  const terrainLabel = prov
                    ? lang === 'ru'
                      ? TERRAIN_TEXT_RU[prov.terrain].label
                      : TERRAIN_INFO[prov.terrain].label
                    : '';
                  const atk = gameState.nations[rec.attackerNationId];
                  const def = gameState.nations[rec.defenderNationId];
                  const winner = gameState.nations[rec.winnerNationId];
                  const atkName =
                    lang === 'ru' ? NATION_TEXT_RU[atk.id]?.name || atk.name : atk.name;
                  const defName =
                    lang === 'ru' ? NATION_TEXT_RU[def.id]?.name || def.name : def.name;
                  const winnerName =
                    lang === 'ru' ? NATION_TEXT_RU[winner.id]?.name || winner.name : winner.name;
                  const outcomeMeta = getOutcomeMeta(rec.outcome, t);
                  const phaseLabel = getPhaseLabel(rec.finalPhase, t);
                  const playerInvolved =
                    rec.attackerNationId === playerId || rec.defenderNationId === playerId;
                  const playerWon = rec.winnerNationId === playerId;
                  const playerLost = rec.loserNationId === playerId;
                  const flankPct = Math.min(36, Math.max(0, (rec.originCount - 1) * 12));

                  return (
                    <article
                      key={rec.id}
                      className={`rounded-xl border p-3.5 sm:p-4 transition-colors ${
                        playerWon
                          ? 'border-emerald-700/50 bg-emerald-950/15'
                          : playerLost
                            ? 'border-rose-700/50 bg-rose-950/15'
                            : 'border-slate-800 bg-slate-900/75'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2.5">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-display text-lg font-bold text-white leading-tight">
                              {provName}
                            </h3>
                            {terrainLabel && (
                              <span className="text-[11px] font-medium text-slate-400">
                                · {terrainLabel}
                              </span>
                            )}
                            <span
                              className={`rounded-md border px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide ${outcomeMeta.badgeClass}`}
                            >
                              {outcomeMeta.label}
                            </span>
                            <span className="rounded-md border border-slate-700 bg-slate-950/80 px-2 py-0.5 text-[10.5px] font-semibold text-amber-300">
                              {phaseLabel}
                            </span>
                            {rec.originCount > 1 && (
                              <span className="rounded-md border border-sky-500/40 bg-sky-500/15 px-2 py-0.5 text-[10.5px] font-semibold text-sky-300">
                                {t.multiAxisBadge
                                  .replace('{count}', String(rec.originCount))
                                  .replace('{pct}', String(flankPct))}
                              </span>
                            )}
                            {(rec.shatteredDivisions || 0) > 0 && (
                              <span className="inline-flex items-center gap-1 rounded-md border border-rose-500/50 bg-rose-500/20 px-2 py-0.5 text-[10.5px] font-bold text-rose-200">
                                <Skull className="h-3 w-3 shrink-0" />
                                {t.shatteredBadge.replace(
                                  '{count}',
                                  String(rec.shatteredDivisions)
                                )}
                              </span>
                            )}
                          </div>

                          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                            <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                              <NationFlagBadge
                                nationId={atk.id}
                                flagCode={atk.flagCode}
                                name={atkName}
                                color={atk.color}
                                borderColor={atk.borderColor}
                                sizeClass="h-5 w-6"
                                roundedClass="rounded"
                                textClass="text-[10px] font-bold px-1"
                              />
                              <span>{atkName}</span>
                              <span className="font-mono-num text-[11px] text-slate-400">
                                ({rec.attackerDivCount}D)
                              </span>
                            </span>

                            <Swords className="h-3.5 w-3.5 text-amber-400 shrink-0" />

                            <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                              <NationFlagBadge
                                nationId={def.id}
                                flagCode={def.flagCode}
                                name={defName}
                                color={def.color}
                                borderColor={def.borderColor}
                                sizeClass="h-5 w-6"
                                roundedClass="rounded"
                                textClass="text-[10px] font-bold px-1"
                              />
                              <span>{defName}</span>
                              <span className="font-mono-num text-[11px] text-slate-400">
                                ({rec.defenderDivCount}D)
                              </span>
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="flex items-center gap-1 font-mono-num text-[11px] text-slate-400">
                            <Clock className="h-3 w-3" />
                            {formatLocalizedDate(rec.endedDay, lang)}
                          </span>
                          {prov && (
                            <button
                              type="button"
                              onClick={() => {
                                soundFx.click();
                                onJumpToProvince(rec.provinceId);
                                onClose();
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-amber-300 hover:border-amber-400/60 hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <MapPin className="h-3 w-3 shrink-0" />
                              <span>{t.jumpToProvinceBtn}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-slate-800/90 bg-slate-950/60 px-3 py-2 text-[11px] sm:grid-cols-4">
                        <div>
                          <span className="text-slate-400">{t.victorLabel}: </span>
                          <strong
                            className={
                              playerInvolved
                                ? playerWon
                                  ? 'text-emerald-300'
                                  : 'text-rose-300'
                                : 'text-white'
                            }
                          >
                            {winnerName}
                          </strong>
                        </div>
                        <div className="font-mono-num">
                          <span className="text-slate-400">{t.durationLabel}: </span>
                          <strong className="text-slate-100">
                            {rec.durationDays}
                            {t.dayShort}
                          </strong>
                        </div>
                        <div className="font-mono-num">
                          <span className="text-slate-400">{t.powerRatioLabel}: </span>
                          <strong className="text-sky-300">{rec.attackerPower}</strong>
                          <span className="mx-1 text-slate-500">vs</span>
                          <strong className="text-amber-300">{rec.defenderPower}</strong>
                        </div>
                        <div className="font-mono-num">
                          <span className="text-slate-400">{t.casualtiesLabel}: </span>
                          <strong className="text-rose-300">
                            {rec.attackerCasualties.toLocaleString()}
                          </strong>
                          <span className="mx-1 text-slate-500">/</span>
                          <strong className="text-rose-300">
                            {rec.defenderCasualties.toLocaleString()}
                          </strong>
                        </div>
                      </div>

                      {rec.modifiersSummary.length > 0 && (
                        <p className="mt-2 truncate text-[10.5px] text-slate-400">
                          {rec.modifiersSummary.slice(0, 4).join(' · ')}
                        </p>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
