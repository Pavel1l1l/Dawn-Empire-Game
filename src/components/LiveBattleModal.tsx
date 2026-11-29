import React, { useMemo } from 'react';
import {
  Anchor,
  Ban,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Flame,
  Navigation,
  Skull,
  Swords,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { TERRAIN_INFO } from '../data/gameData';
import { getRelation } from '../engine/gameLogic';
import {
  formatLocalizedDate,
  getProvinceName,
  Language,
  NATION_TEXT_RU,
  TERRAIN_TEXT_RU,
  UI_TEXT,
} from '../i18n/translations';
import {
  CombatPhase,
  Division,
  GameState,
  NationId,
  TerrainType,
  UnitType,
} from '../types/game';
import { soundFx } from '../utils/soundFx';
import { NationFlagBadge } from './NationFlagBadge';

interface LiveBattleModalProps {
  open: boolean;
  lang: Language;
  gameState: GameState;
  provinceId: string | null;
  onSelectBattleProvince: (provinceId: string) => void;
  onSupportBattle: (provinceId: string) => void;
  onRallyProvince: (provinceId: string) => void;
  onHaltAttack: (targetProvinceId: string) => void;
  onReinforceBattle: (fromProvinceId: string, toProvinceId: string) => void;
  onClose: () => void;
}

interface BranchSummary {
  type: UnitType;
  count: number;
  avgHp: number;
  avgOrg: number;
}

function summarizeBranches(divs: Division[]): BranchSummary[] {
  const order: UnitType[] = ['armor', 'artillery', 'infantry'];
  const out: BranchSummary[] = [];
  for (const type of order) {
    const group = divs.filter((d) => d.type === type);
    if (group.length === 0) continue;
    const avgHp = Math.round(group.reduce((s, d) => s + d.hp, 0) / group.length);
    const avgOrg = Math.round(group.reduce((s, d) => s + d.org, 0) / group.length);
    out.push({ type, count: group.length, avgHp, avgOrg });
  }
  return out;
}

function getPhaseLabel(phase: CombatPhase | undefined, t: (typeof UI_TEXT)['en']): string {
  switch (phase) {
    case 'probe':
      return t.phaseProbe;
    case 'breakthrough':
      return t.phaseBreakthrough;
    case 'hold':
      return t.phaseHold;
    case 'counterattack':
      return t.phaseCounterattack;
    case 'encirclement':
      return t.phaseEncirclement;
    case 'assault':
    default:
      return t.phaseAssault;
  }
}

const UnitSilhouetteSvg: React.FC<{
  type: UnitType;
  color: string;
  strokeColor: string;
  flip?: boolean;
}> = ({ type, color, strokeColor, flip = false }) => {
  const transform = flip ? 'scale(-1, 1) translate(-44, 0)' : undefined;
  if (type === 'armor') {
    return (
      <svg viewBox="0 0 44 26" className="h-7 w-11 shrink-0" aria-hidden="true">
        <g transform={transform}>
          <rect x="6" y="16" width="30" height="7" rx="3.5" fill="#0F172A" stroke={strokeColor} strokeWidth="1.5" />
          <circle cx="11" cy="19.5" r="1.6" fill={strokeColor} />
          <circle cx="17" cy="19.5" r="1.6" fill={strokeColor} />
          <circle cx="23" cy="19.5" r="1.6" fill={strokeColor} />
          <circle cx="29" cy="19.5" r="1.6" fill={strokeColor} />
          <path d="M9 16 L12 10 H29 L33 16 Z" fill={color} stroke={strokeColor} strokeWidth="1.3" />
          <rect x="15" y="5.5" width="12" height="5" rx="2" fill={color} stroke={strokeColor} strokeWidth="1.3" />
          <line x1="27" y1="8" x2="41" y2="7.2" stroke="#F8FAFC" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      </svg>
    );
  }
  if (type === 'artillery') {
    return (
      <svg viewBox="0 0 44 26" className="h-7 w-11 shrink-0" aria-hidden="true">
        <g transform={transform}>
          <line x1="6" y1="21" x2="21" y2="17" stroke={strokeColor} strokeWidth="2.4" strokeLinecap="round" />
          <line x1="20" y1="16" x2="39" y2="7" stroke="#F8FAFC" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="17" y="12" width="10" height="5" rx="1.5" fill={color} stroke={strokeColor} strokeWidth="1.2" />
          <circle cx="22" cy="19" r="4.5" fill="#0F172A" stroke={strokeColor} strokeWidth="1.8" />
          <circle cx="22" cy="19" r="1.4" fill="#FBBF24" />
        </g>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 44 26" className="h-7 w-11 shrink-0" aria-hidden="true">
      <g transform={transform}>
        <circle cx="15" cy="7.5" r="3.4" fill={color} stroke={strokeColor} strokeWidth="1.3" />
        <path d="M10 22 L12.5 12 H18.5 L21 22" fill={color} stroke={strokeColor} strokeWidth="1.4" strokeLinejoin="round" />
        <line x1="17" y1="14" x2="34" y2="10.5" stroke="#F8FAFC" strokeWidth="2" strokeLinecap="round" />
        <line x1="25" y1="12.5" x2="26.5" y2="16.5" stroke={strokeColor} strokeWidth="1.5" strokeLinecap="round" />
      </g>
    </svg>
  );
};

const BattlefieldTerrainBackdrop: React.FC<{
  terrain: TerrainType;
  fortLevel: number;
  hasNavalSupport: boolean;
}> = ({ terrain, fortLevel, hasNavalSupport }) => {
  const skyGrad =
    terrain === 'urban'
      ? 'from-slate-950 via-amber-950/25 to-slate-900'
      : terrain === 'mountains'
        ? 'from-slate-950 via-slate-800/45 to-slate-900'
        : terrain === 'coastal'
          ? 'from-slate-950 via-cyan-950/35 to-slate-900'
          : terrain === 'forest'
            ? 'from-slate-950 via-emerald-950/30 to-slate-900'
            : 'from-slate-950 via-slate-900 to-slate-900';

  return (
    <div className={`pointer-events-none absolute inset-0 bg-gradient-to-b ${skyGrad}`}>
      <svg viewBox="0 0 600 180" preserveAspectRatio="none" className="h-full w-full opacity-75">
        {/* Distant Horizon Silhouette */}
        {terrain === 'mountains' && (
          <path
            d="M0 140 L70 72 L135 118 L225 46 L310 112 L390 54 L475 104 L550 62 L600 115 L600 180 L0 180 Z"
            fill="#1E293B"
            fillOpacity="0.6"
          />
        )}
        {terrain === 'forest' && (
          <path
            d="M0 135 Q50 110 100 128 T200 124 T300 130 T400 120 T500 128 T600 124 L600 180 L0 180 Z"
            fill="#064E3B"
            fillOpacity="0.45"
          />
        )}
        {terrain === 'urban' && (
          <path
            d="M0 135 H35 V96 H72 V120 H110 V82 H155 V132 H205 V92 H248 V126 H340 V88 H385 V122 H440 V78 H495 V128 H545 V94 H600 V180 H0 Z"
            fill="#1E293B"
            fillOpacity="0.6"
          />
        )}
        {terrain === 'coastal' && (
          <>
            <rect x="0" y="132" width="600" height="48" fill="#0C4A6E" fillOpacity="0.45" />
            <path d="M0 132 Q120 120 260 132 T600 132" stroke="#38BDF8" strokeOpacity="0.28" fill="none" strokeWidth="1.5" />
          </>
        )}
        {terrain === 'plains' && (
          <path
            d="M0 138 Q160 124 310 136 T600 130 L600 180 L0 180 Z"
            fill="#14532D"
            fillOpacity="0.32"
          />
        )}

        {/* Ground Line */}
        <line x1="0" y1="142" x2="600" y2="142" stroke="#334155" strokeWidth="1.2" />

        {/* Naval Bombardment Cruiser Silhouette */}
        {hasNavalSupport && (
          <g transform="translate(38, 102)" opacity="0.88">
            <path d="M2 18 H64 L57 25 H9 Z" fill="#0E7490" stroke="#38BDF8" strokeWidth="1" />
            <rect x="20" y="10" width="18" height="8" rx="1" fill="#164E63" stroke="#7DD3FC" strokeWidth="0.9" />
            <line x1="38" y1="13" x2="54" y2="7" stroke="#E0F2FE" strokeWidth="1.8" />
            <path
              d="M54 7 Q220 18 455 112"
              fill="none"
              stroke="#38BDF8"
              strokeWidth="1.6"
              strokeDasharray="6 6"
              className="battle-tracer-dash"
            />
          </g>
        )}

        {/* Artillery & Combat Tracer Arcs */}
        <path
          d="M115 116 Q295 42 465 114"
          fill="none"
          stroke="#F59E0B"
          strokeOpacity="0.65"
          strokeWidth="1.8"
          strokeDasharray="5 6"
          className="battle-tracer-dash"
        />
        <path
          d="M475 118 Q310 66 135 122"
          fill="none"
          stroke="#38BDF8"
          strokeOpacity="0.5"
          strokeWidth="1.4"
          strokeDasharray="4 6"
          className="battle-tracer-dash"
        />

        {/* Defender Fortifications Bunker Silhouette */}
        {fortLevel > 0 && (
          <g transform="translate(465, 118)">
            {Array.from({ length: Math.min(3, fortLevel) }).map((_, i) => (
              <g key={i} transform={`translate(${i * 32}, 0)`}>
                <path
                  d="M0 24 L4 11 H24 L28 24 Z"
                  fill="#334155"
                  stroke="#94A3B8"
                  strokeWidth="1.3"
                />
                <rect x="9" y="15" width="10" height="3" fill="#0F172A" />
              </g>
            ))}
          </g>
        )}
      </svg>
    </div>
  );
};

export const LiveBattleModal: React.FC<LiveBattleModalProps> = ({
  open,
  lang,
  gameState,
  provinceId,
  onSelectBattleProvince,
  onSupportBattle,
  onRallyProvince,
  onHaltAttack,
  onReinforceBattle,
  onClose,
}) => {
  const t = UI_TEXT[lang];

  const activeBattle = useMemo(
    () =>
      provinceId
        ? gameState.battles.find((b) => b.provinceId === provinceId) || null
        : null,
    [gameState.battles, provinceId]
  );

  const concludedRecord = useMemo(() => {
    if (activeBattle || !provinceId) return null;
    const history = gameState.battleHistory || [];
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i].provinceId === provinceId) return history[i];
    }
    return null;
  }, [activeBattle, provinceId, gameState.battleHistory]);

  const province = provinceId ? gameState.provinces[provinceId] : null;

  const activeBattleIndex = activeBattle
    ? gameState.battles.findIndex((b) => b.provinceId === activeBattle.provinceId)
    : -1;

  const {
    attackingDivs,
    defendingDivs,
    atkBranches,
    defBranches,
    adjacentReinforceSources,
    playerCanRally,
    playerIsAttacker,
    playerHasAttackingDivs,
  } = useMemo(() => {
    if (!province || !activeBattle) {
      return {
        attackingDivs: [] as Division[],
        defendingDivs: [] as Division[],
        atkBranches: [] as BranchSummary[],
        defBranches: [] as BranchSummary[],
        adjacentReinforceSources: [] as Array<{
          provinceId: string;
          provinceName: string;
          readyCount: number;
          typesLabel: string;
        }>,
        playerCanRally: false,
        playerIsAttacker: false,
        playerHasAttackingDivs: false,
      };
    }

    const atkDivs = gameState.divisions.filter(
      (d) =>
        !d.embarkedMissionId &&
        d.moveOrder?.targetProvinceId === province.id &&
        (d.ownerId === activeBattle.attackerNationId ||
          getRelation(gameState, d.ownerId, activeBattle.attackerNationId).status === 'alliance')
    );

    const defDivs = gameState.divisions.filter(
      (d) =>
        !d.embarkedMissionId &&
        d.provinceId === province.id &&
        (d.ownerId === activeBattle.defenderNationId ||
          getRelation(gameState, d.ownerId, activeBattle.defenderNationId).status === 'alliance')
    );

    const pId = gameState.playerNationId;
    const isAtk =
      activeBattle.attackerNationId === pId ||
      getRelation(gameState, pId, activeBattle.attackerNationId).status === 'alliance';
    const isDef =
      activeBattle.defenderNationId === pId ||
      getRelation(gameState, pId, activeBattle.defenderNationId).status === 'alliance';

    const canRally =
      isDef &&
      gameState.divisions.some(
        (d) =>
          d.ownerId === pId &&
          d.provinceId === province.id &&
          !d.embarkedMissionId &&
          (d.org < 100 || d.entrenched < 20)
      );

    const hasAtkDivs = gameState.divisions.some(
      (d) =>
        d.ownerId === pId &&
        !d.embarkedMissionId &&
        d.moveOrder?.targetProvinceId === province.id
    );

    const sources: Array<{
      provinceId: string;
      provinceName: string;
      readyCount: number;
      typesLabel: string;
    }> = [];

    if (isAtk || isDef) {
      for (const adjId of province.neighbors) {
        const adjProv = gameState.provinces[adjId];
        if (!adjProv) continue;
        const canStageFromAdj =
          adjProv.ownerId === pId ||
          getRelation(gameState, pId, adjProv.ownerId).status === 'alliance';
        if (!canStageFromAdj) continue;

        const readyDivs = gameState.divisions.filter(
          (d) =>
            d.ownerId === pId &&
            d.provinceId === adjId &&
            !d.embarkedMissionId &&
            !d.moveOrder &&
            (province.ownerId === pId || d.org > 12)
        );
        if (readyDivs.length === 0) continue;

        const armorC = readyDivs.filter((d) => d.type === 'armor').length;
        const artC = readyDivs.filter((d) => d.type === 'artillery').length;
        const infC = readyDivs.filter((d) => d.type === 'infantry').length;
        const parts: string[] = [];
        if (armorC > 0) parts.push(`${armorC} TNK`);
        if (artC > 0) parts.push(`${artC} ART`);
        if (infC > 0) parts.push(`${infC} INF`);

        sources.push({
          provinceId: adjId,
          provinceName: getProvinceName(adjProv.id, adjProv.name, lang),
          readyCount: readyDivs.length,
          typesLabel: parts.join(' · '),
        });
      }
    }

    return {
      attackingDivs: atkDivs,
      defendingDivs: defDivs,
      atkBranches: summarizeBranches(atkDivs),
      defBranches: summarizeBranches(defDivs),
      adjacentReinforceSources: sources,
      playerCanRally: canRally,
      playerIsAttacker: isAtk,
      playerHasAttackingDivs: hasAtkDivs,
    };
  }, [province, activeBattle, gameState, lang]);

  const shouldRender = open && Boolean(province && (activeBattle || concludedRecord));

  const getNationDisplay = (nid: NationId) => {
    const n = gameState.nations[nid];
    return {
      id: nid,
      name: lang === 'ru' ? NATION_TEXT_RU[nid]?.name || n.name : n.name,
      short: n.shortName,
      flagCode: n.flagCode,
      color: n.color,
      borderColor: n.borderColor,
    };
  };

  return (
    <AnimatePresence>
      {shouldRender && province && (
        <motion.div
          key="live-battle-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 md:bg-slate-950/75 p-3 sm:p-5 md:backdrop-blur-sm"
        >
          <motion.div
            key={`live-battle-dialog-${province.id}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="live-battle-title"
            initial={{ opacity: 0, scale: 0.92, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28, mass: 0.85 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-[#0B121D] shadow-2xl"
          >
            {/* Header Bar */}
            <div className="flex items-center justify-between gap-3 border-b border-slate-800 bg-[#0F172A] px-4 py-3.5 sm:px-5 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-500/45 bg-rose-950/50 text-rose-300">
                  <Swords className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2
                      id="live-battle-title"
                      className="font-display text-lg sm:text-xl font-bold tracking-wide text-white truncate"
                    >
                      {getProvinceName(province.id, province.name, lang)}
                    </h2>
                    <span className="text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs font-semibold text-amber-300">
                      {activeBattle ? t.liveBattleTitle : t.liveBattleConcludedTitle}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400 truncate">
                    {lang === 'ru'
                      ? TERRAIN_TEXT_RU[province.terrain].label
                      : TERRAIN_INFO[province.terrain].label}
                    {TERRAIN_INFO[province.terrain].defenseMod > 0
                      ? ` (+${Math.round(TERRAIN_INFO[province.terrain].defenseMod * 100)}% ${t.defShort})`
                      : ''}
                    {province.fortLevel > 0
                      ? ` · ${t.liveBattleFortLevel.replace('{level}', String(province.fortLevel))}`
                      : ''}
                    {activeBattle
                      ? ` · ${getPhaseLabel(activeBattle.tacticalPhase, t)}`
                      : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {gameState.battles.length > 1 && activeBattleIndex !== -1 && (
                  <div className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 p-0.5 mr-1">
                    <button
                      type="button"
                      aria-label="Previous battle"
                      onClick={() => {
                        soundFx.click();
                        const prevIdx =
                          (activeBattleIndex - 1 + gameState.battles.length) %
                          gameState.battles.length;
                        onSelectBattleProvince(gameState.battles[prevIdx].provinceId);
                      }}
                      className="flex h-7 w-7 items-center justify-center rounded text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <span className="px-1.5 font-mono-num text-[11px] font-semibold text-slate-300">
                      {activeBattleIndex + 1}/{gameState.battles.length}
                    </span>
                    <button
                      type="button"
                      aria-label="Next battle"
                      onClick={() => {
                        soundFx.click();
                        const nextIdx = (activeBattleIndex + 1) % gameState.battles.length;
                        onSelectBattleProvince(gameState.battles[nextIdx].provinceId);
                      }}
                      className="flex h-7 w-7 items-center justify-center rounded text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    soundFx.click();
                    onClose();
                  }}
                  aria-label={t.close}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
              {activeBattle ? (
                (() => {
                  const atk = getNationDisplay(activeBattle.attackerNationId);
                  const def = getNationDisplay(activeBattle.defenderNationId);
                  const progressPct = Math.max(0, Math.min(100, Math.round(activeBattle.progress)));
                  const totalPow = Math.max(1, activeBattle.attackerPower + activeBattle.defenderPower);
                  const atkPowPct = Math.round((activeBattle.attackerPower / totalPow) * 100);
                  const defPowPct = 100 - atkPowPct;
                  const momentum = Math.round(activeBattle.momentum || 0);
                  const hasNavalSupport = activeBattle.modifiersSummary.some((m) =>
                    m.includes('Naval Bombardment')
                  );

                  // Forecast daily shift based on engine formula
                  const ratio = activeBattle.attackerPower / totalPow;
                  const estDailyShift = (ratio - 0.5) * 16 + (activeBattle.momentum || 0) * 0.28;
                  let forecastText = t.liveBattleForecastStalemate;
                  let forecastClass = 'text-amber-300';
                  if (estDailyShift >= 1.1) {
                    const daysLeft = Math.max(
                      1,
                      Math.ceil((100 - activeBattle.progress) / estDailyShift)
                    );
                    forecastText = t.liveBattleForecastAtk.replace('{days}', String(daysLeft));
                    forecastClass = 'text-emerald-300';
                  } else if (estDailyShift <= -1.1) {
                    const daysLeft = Math.max(
                      1,
                      Math.ceil(activeBattle.progress / Math.abs(estDailyShift))
                    );
                    forecastText = t.liveBattleForecastDef.replace('{days}', String(daysLeft));
                    forecastClass = 'text-sky-300';
                  }

                  const pId = gameState.playerNationId;
                  const playerCp = gameState.nations[pId]?.commandPoints || 0;
                  const playerInvolved =
                    activeBattle.attackerNationId === pId ||
                    activeBattle.defenderNationId === pId;
                  const alreadyBoosted = activeBattle.boostedByNationId === pId;
                  const atkCount = attackingDivs.length || activeBattle.attackerDivCount || 1;
                  const defCount = defendingDivs.length || activeBattle.defenderDivCount || 0;

                  return (
                    <>
                      {/* Battlefield Visual Stage */}
                      <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-slate-950 p-4">
                        <BattlefieldTerrainBackdrop
                          terrain={province.terrain}
                          fortLevel={province.fortLevel}
                          hasNavalSupport={hasNavalSupport}
                        />

                        <div className="relative z-10 grid grid-cols-1 gap-4 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
                          {/* Left: Attacking Force */}
                          <div className="rounded-xl border border-slate-700/80 bg-[#0B121D]/94 md:bg-[#0B121D]/88 p-3 md:backdrop-blur-sm">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <NationFlagBadge
                                  nationId={atk.id}
                                  flagCode={atk.flagCode}
                                  name={atk.name}
                                  color={atk.color}
                                  borderColor={atk.borderColor}
                                  sizeClass="h-8 w-8"
                                  roundedClass="rounded-md"
                                  textClass="text-[10px] font-bold"
                                />
                                <div className="min-w-0">
                                  <p className="text-[10px] font-semibold uppercase tracking-wider text-rose-300">
                                    {t.liveBattleAttackers}
                                  </p>
                                  <p className="truncate text-sm font-bold text-white">{atk.name}</p>
                                </div>
                              </div>
                              <div className="text-right font-mono-num shrink-0">
                                <p className="text-base font-bold text-rose-300">
                                  {activeBattle.attackerPower}
                                </p>
                                <p className="text-[10px] text-slate-400">
                                  {atkCount} {lang === 'ru' ? 'див.' : 'div.'}
                                </p>
                              </div>
                            </div>

                            {/* Animated Attacking Unit Icons */}
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              {(atkBranches.length > 0
                                ? atkBranches
                                : [{ type: 'infantry' as UnitType, count: atkCount, avgHp: 85, avgOrg: 75 }]
                              ).map((branch) => {
                                const animClass =
                                  branch.type === 'artillery'
                                    ? 'battle-artillery-recoil'
                                    : 'battle-unit-advance';
                                return (
                                  <div
                                    key={`atk-b-${branch.type}`}
                                    className="flex items-center gap-1.5 rounded-lg border border-slate-700/70 bg-slate-900/90 px-2 py-1"
                                  >
                                    <div className={animClass}>
                                      <UnitSilhouetteSvg
                                        type={branch.type}
                                        color={atk.color}
                                        strokeColor={atk.borderColor}
                                      />
                                    </div>
                                    <span className="font-mono-num text-xs font-bold text-white">
                                      ×{branch.count}
                                    </span>
                                  </div>
                                );
                              })}
                              {hasNavalSupport && (
                                <div className="flex items-center gap-1 rounded-lg border border-cyan-500/45 bg-cyan-950/60 px-2 py-1 text-[11px] font-semibold text-cyan-200">
                                  <Anchor className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
                                  <span>{t.liveBattleNavalSupport}</span>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Center Clash Emblem */}
                          <div className="flex flex-col items-center justify-center gap-1 py-1">
                            <div className="flex h-11 w-11 items-center justify-center rounded-full border border-amber-400/60 bg-amber-500/15 text-amber-300 shadow-lg">
                              <Swords className="h-5 w-5" />
                            </div>
                            <span className="font-mono-num text-xs font-bold text-white">
                              {activeBattle.daysActive} {t.days}
                            </span>
                            <span
                              className={`font-mono-num text-[11px] font-semibold ${
                                momentum >= 0 ? 'text-emerald-300' : 'text-rose-300'
                              }`}
                            >
                              {momentum > 0 ? `+${momentum}` : momentum} {t.momentumLabel}
                            </span>
                          </div>

                          {/* Right: Defending Garrison */}
                          <div className="rounded-xl border border-slate-700/80 bg-[#0B121D]/94 md:bg-[#0B121D]/88 p-3 md:backdrop-blur-sm">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <NationFlagBadge
                                  nationId={def.id}
                                  flagCode={def.flagCode}
                                  name={def.name}
                                  color={def.color}
                                  borderColor={def.borderColor}
                                  sizeClass="h-8 w-8"
                                  roundedClass="rounded-md"
                                  textClass="text-[10px] font-bold"
                                />
                                <div className="min-w-0">
                                  <p className="text-[10px] font-semibold uppercase tracking-wider text-sky-300">
                                    {t.liveBattleDefenders}
                                  </p>
                                  <p className="truncate text-sm font-bold text-white">{def.name}</p>
                                </div>
                              </div>
                              <div className="text-right font-mono-num shrink-0">
                                <p className="text-base font-bold text-sky-300">
                                  {activeBattle.defenderPower}
                                </p>
                                <p className="text-[10px] text-slate-400">
                                  {defCount} {lang === 'ru' ? 'див.' : 'div.'}
                                </p>
                              </div>
                            </div>

                            {/* Animated Defending Unit Icons */}
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              {defBranches.length > 0 ? (
                                defBranches.map((branch) => {
                                  const animClass =
                                    branch.type === 'artillery'
                                      ? 'battle-artillery-recoil'
                                      : 'battle-unit-brace';
                                  return (
                                    <div
                                      key={`def-b-${branch.type}`}
                                      className="flex items-center gap-1.5 rounded-lg border border-slate-700/70 bg-slate-900/90 px-2 py-1"
                                    >
                                      <div className={animClass}>
                                        <UnitSilhouetteSvg
                                          type={branch.type}
                                          color={def.color}
                                          strokeColor={def.borderColor}
                                          flip
                                        />
                                      </div>
                                      <span className="font-mono-num text-xs font-bold text-white">
                                        ×{branch.count}
                                      </span>
                                    </div>
                                  );
                                })
                              ) : (
                                <span className="text-xs text-slate-400">
                                  {t.liveBattleDefenders}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Battle Resolution & Combat Power Balance Bars */}
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3.5">
                          <div className="flex items-center justify-between text-xs font-semibold">
                            <span className="text-slate-300">{t.liveBattleResolutionBar}</span>
                            <span className="font-mono-num text-amber-300">{progressPct}%</span>
                          </div>
                          <div className="relative mt-2 h-3.5 w-full overflow-hidden rounded-full bg-slate-800">
                            <div
                              className="h-full transition-all duration-300 ease-out"
                              style={{
                                width: `${progressPct}%`,
                                background: `linear-gradient(90deg, ${atk.color}, #F59E0B)`,
                              }}
                            />
                            <div
                              className="absolute inset-y-0 w-1 bg-white shadow"
                              style={{ left: `calc(${progressPct}% - 2px)` }}
                            />
                          </div>
                          <div className="mt-1.5 flex items-center justify-between font-mono-num text-[11px] text-slate-400">
                            <span>
                              {t.liveBattleHoldSide} (0%)
                            </span>
                            <span className={forecastClass}>{forecastText}</span>
                            <span>
                              {t.liveBattleCaptureSide} (100%)
                            </span>
                          </div>
                        </div>

                        <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3.5">
                          <div className="flex items-center justify-between text-xs font-semibold">
                            <span className="text-slate-300">{t.liveBattleBalanceLabel}</span>
                            <span className="font-mono-num text-slate-200">
                              {atkPowPct}% / {defPowPct}%
                            </span>
                          </div>
                          <div className="mt-2 flex h-3.5 w-full overflow-hidden rounded-full bg-slate-800">
                            <div
                              className="h-full transition-all duration-300 ease-out"
                              style={{ width: `${atkPowPct}%`, backgroundColor: atk.color }}
                            />
                            <div
                              className="h-full transition-all duration-300 ease-out"
                              style={{ width: `${defPowPct}%`, backgroundColor: def.color }}
                            />
                          </div>
                          <div className="mt-1.5 flex items-center justify-between font-mono-num text-[11px] text-slate-400">
                            <span className="flex items-center gap-1 text-rose-300">
                              <Skull className="h-3 w-3" />
                              {atk.short}: {Math.round(activeBattle.attackerCasualties || 0)}
                            </span>
                            <span className="text-slate-500">{t.liveBattleForecastLabel}</span>
                            <span className="flex items-center gap-1 text-sky-300">
                              <Skull className="h-3 w-3" />
                              {def.short}: {Math.round(activeBattle.defenderCasualties || 0)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Branch Strength & Integrity Breakdown */}
                      {(atkBranches.length > 0 || defBranches.length > 0) && (
                        <div className="rounded-xl border border-slate-800 bg-slate-900/65 p-3.5">
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                            {t.liveBattleUnitMixTitle}
                          </h3>
                          <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div className="space-y-2">
                              <p className="text-[11px] font-bold text-rose-300">{atk.name}</p>
                              {atkBranches.length === 0 ? (
                                <p className="text-xs text-slate-500">—</p>
                              ) : (
                                atkBranches.map((b) => (
                                  <div
                                    key={`atk-stat-${b.type}`}
                                    className="rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-2 text-xs"
                                  >
                                    <div className="flex items-center justify-between font-mono-num">
                                      <span className="font-semibold text-white">
                                        {b.type === 'armor'
                                          ? t.armor
                                          : b.type === 'artillery'
                                            ? t.artillery
                                            : t.infantry}{' '}
                                        ×{b.count}
                                      </span>
                                      <span className="text-[11px] text-slate-300">
                                        {t.liveBattleAvgHp} {b.avgHp}% · {t.liveBattleAvgOrg} {b.avgOrg}%
                                      </span>
                                    </div>
                                    <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                                      <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
                                        <div
                                          className="h-full bg-emerald-400"
                                          style={{ width: `${b.avgHp}%` }}
                                        />
                                      </div>
                                      <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
                                        <div
                                          className="h-full bg-sky-400"
                                          style={{ width: `${b.avgOrg}%` }}
                                        />
                                      </div>
                                    </div>
                                  </div>
                                ))
                              )}
                            </div>

                            <div className="space-y-2">
                              <p className="text-[11px] font-bold text-sky-300">{def.name}</p>
                              {defBranches.length === 0 ? (
                                <p className="text-xs text-slate-500">—</p>
                              ) : (
                                defBranches.map((b) => (
                                  <div
                                    key={`def-stat-${b.type}`}
                                    className="rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-2 text-xs"
                                  >
                                    <div className="flex items-center justify-between font-mono-num">
                                      <span className="font-semibold text-white">
                                        {b.type === 'armor'
                                          ? t.armor
                                          : b.type === 'artillery'
                                            ? t.artillery
                                            : t.infantry}{' '}
                                        ×{b.count}
                                      </span>
                                      <span className="text-[11px] text-slate-300">
                                        {t.liveBattleAvgHp} {b.avgHp}% · {t.liveBattleAvgOrg} {b.avgOrg}%
                                      </span>
                                    </div>
                                    <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                                      <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
                                        <div
                                          className="h-full bg-emerald-400"
                                          style={{ width: `${b.avgHp}%` }}
                                        />
                                      </div>
                                      <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
                                        <div
                                          className="h-full bg-sky-400"
                                          style={{ width: `${b.avgOrg}%` }}
                                        />
                                      </div>
                                    </div>
                                  </div>
                                ))
                              )}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Active Theater Modifiers */}
                      <div className="rounded-xl border border-slate-800 bg-slate-900/65 p-3.5">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                          {t.liveBattleModifiersTitle}
                        </h3>
                        {activeBattle.modifiersSummary.length === 0 ? (
                          <p className="mt-1.5 text-xs text-slate-400">{t.liveBattleNoModifiers}</p>
                        ) : (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {activeBattle.modifiersSummary.map((mod, idx) => (
                              <span
                                key={`${mod}-${idx}`}
                                className="rounded-md border border-slate-700 bg-slate-950/90 px-2.5 py-1 font-mono-num text-[11px] font-medium text-slate-200"
                              >
                                {mod}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Player Tactical Operations & Reinforcements */}
                      {(playerInvolved || adjacentReinforceSources.length > 0) && (
                        <div className="rounded-xl border border-amber-500/35 bg-amber-950/15 p-3.5 space-y-3">
                          <div className="flex flex-wrap items-center gap-2">
                            {playerInvolved && (
                              alreadyBoosted ? (
                                <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/45 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200">
                                  <Flame className="h-3.5 w-3.5" />
                                  {t.fireSupportUsedBadge}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={playerCp < 20}
                                  title={t.fireSupportHint}
                                  onClick={() => {
                                    soundFx.order();
                                    onSupportBattle(province.id);
                                  }}
                                  className={`flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                                    playerCp >= 20
                                      ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
                                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                  }`}
                                >
                                  <Flame className="h-3.5 w-3.5" />
                                  <span>{t.fireSupportBtn}</span>
                                </button>
                              )
                            )}

                            {playerCanRally && (
                              <button
                                type="button"
                                disabled={playerCp < 15}
                                title={t.rallyGarrisonHint}
                                onClick={() => {
                                  soundFx.order();
                                  onRallyProvince(province.id);
                                }}
                                className={`flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                                  playerCp >= 15
                                    ? 'border-emerald-500/60 bg-emerald-950/60 text-emerald-200 hover:bg-emerald-900/70 cursor-pointer'
                                    : 'border-slate-800 bg-slate-900 text-slate-500 cursor-not-allowed'
                                }`}
                              >
                                <Zap className="h-3.5 w-3.5" />
                                <span>{t.rallyGarrisonBtn}</span>
                              </button>
                            )}

                            {playerIsAttacker && playerHasAttackingDivs && (
                              <button
                                type="button"
                                onClick={() => {
                                  soundFx.click();
                                  onHaltAttack(province.id);
                                }}
                                className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-rose-500/50 bg-rose-950/45 px-3.5 py-1.5 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-900/60 whitespace-nowrap cursor-pointer"
                              >
                                <Ban className="h-3.5 w-3.5" />
                                <span>{t.liveBattleHaltAttackBtn}</span>
                              </button>
                            )}
                          </div>

                          <div className="border-t border-slate-800/80 pt-2.5">
                            <p className="text-xs font-semibold text-slate-200">
                              {t.liveBattleReinforceTitle}
                            </p>
                            {adjacentReinforceSources.length === 0 ? (
                              <p className="mt-1 text-xs text-slate-400">{t.liveBattleNoReinforce}</p>
                            ) : (
                              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                                {adjacentReinforceSources.map((src) => (
                                  <div
                                    key={src.provinceId}
                                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/75 px-3 py-2"
                                  >
                                    <div className="min-w-0">
                                      <p className="truncate text-xs font-bold text-white">
                                        {src.provinceName}
                                      </p>
                                      <p className="font-mono-num text-[11px] text-slate-400">
                                        {src.readyCount} {lang === 'ru' ? 'див.' : 'div.'} · {src.typesLabel}
                                      </p>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        soundFx.order();
                                        onReinforceBattle(src.provinceId, province.id);
                                      }}
                                      className="flex min-h-[32px] items-center gap-1 rounded-md bg-sky-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-sky-400 whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                      <Navigation className="h-3 w-3" />
                                      <span>{t.liveBattleReinforceBtn}</span>
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </>
                  );
                })()
              ) : concludedRecord ? (
                /* Engagement Concluded Summary View */
                (() => {
                  const winner = getNationDisplay(concludedRecord.winnerNationId);
                  const atk = getNationDisplay(concludedRecord.attackerNationId);
                  const def = getNationDisplay(concludedRecord.defenderNationId);
                  return (
                    <div className="rounded-xl border border-emerald-500/40 bg-slate-900/80 p-5 text-center space-y-3">
                      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-amber-400/50 bg-amber-500/15 text-amber-300">
                        <Trophy className="h-6 w-6" />
                      </div>
                      <h3 className="font-display text-2xl font-bold text-white">
                        {t.liveBattleConcludedTitle}
                      </h3>
                      <p className="text-sm text-slate-300">
                        <strong style={{ color: winner.borderColor }}>{winner.name}</strong> ·{' '}
                        {formatLocalizedDate(concludedRecord.endedDay, lang)} ({concludedRecord.durationDays}{' '}
                        {t.days})
                      </p>
                      <div className="mx-auto grid max-w-md grid-cols-2 gap-3 pt-2 font-mono-num text-xs">
                        <div className="rounded-lg border border-slate-800 bg-slate-950/75 p-3">
                          <p className="text-slate-400">{atk.name}</p>
                          <p className="mt-1 text-base font-bold text-rose-300">
                            {concludedRecord.attackerCasualties.toLocaleString()} {t.casualtiesLabel}
                          </p>
                        </div>
                        <div className="rounded-lg border border-slate-800 bg-slate-950/75 p-3">
                          <p className="text-slate-400">{def.name}</p>
                          <p className="mt-1 text-base font-bold text-sky-300">
                            {concludedRecord.defenderCasualties.toLocaleString()} {t.casualtiesLabel}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })()
              ) : null}
            </div>

            {/* Footer with Quick Switch to Other Live Battles */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-[#0F172A] px-4 py-3 sm:px-5 shrink-0">
              {gameState.battles.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span className="text-[11px] font-semibold text-slate-400 mr-1">
                    {t.liveBattleOtherClashes}:
                  </span>
                  {gameState.battles.slice(0, 4).map((b) => {
                    const p = gameState.provinces[b.provinceId];
                    if (!p) return null;
                    const isCurr = b.provinceId === provinceId;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => {
                          soundFx.click();
                          onSelectBattleProvince(b.provinceId);
                        }}
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                          isCurr
                            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                            : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500 hover:text-white'
                        }`}
                      >
                        <Crosshair className="h-3 w-3 shrink-0" />
                        <span className="truncate">{getProvinceName(p.id, p.name, lang)}</span>
                        <span className="font-mono-num text-[10px] text-slate-400">
                          {Math.round(b.progress)}%
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <span className="text-xs text-slate-400">{t.noActiveClashesShort}</span>
              )}

              <button
                type="button"
                onClick={() => {
                  soundFx.click();
                  onClose();
                }}
                className="ml-auto min-h-[38px] rounded-lg border border-slate-700 bg-slate-800 px-4 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 hover:text-white cursor-pointer"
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
