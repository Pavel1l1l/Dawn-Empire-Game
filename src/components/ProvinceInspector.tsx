import React, { memo } from 'react';
import {
  Anchor,
  Shield,
  Swords,
  Factory,
  Ban,
  X,
  CheckSquare,
  Square,
  Warehouse,
  Radio,
  Flame,
  Zap,
  AlertTriangle,
} from 'lucide-react';
import { motion } from 'motion/react';
import { isCoastalProvince, TERRAIN_INFO, UNIT_BLUEPRINTS } from '../data/gameData';
import { getBattlePostureConfig, getRelation } from '../engine/gameLogic';
import {
  getProvinceName,
  Language,
  NATION_TEXT_RU,
  TERRAIN_TEXT_RU,
  UI_TEXT,
  UNIT_TEXT_RU,
} from '../i18n/translations';
import { GameState } from '../types/game';
import { soundFx } from '../utils/soundFx';

interface ProvinceInspectorProps {
  lang: Language;
  gameState: GameState;
  provinceId: string;
  selectedDivisionIds: string[];
  drawerOpen: boolean;
  onToggleDivision: (divisionId: string) => void;
  onSelectAllDivisions: () => void;
  onHaltDivisions: (provinceId: string) => void;
  onOpenFlotilla?: (provinceId: string) => void;
  onRallyProvince?: (provinceId: string) => void;
  onSupportBattle?: (provinceId: string) => void;
  onOpenBattleVisualizer?: (provinceId: string) => void;
  onClose: () => void;
}

export const ProvinceInspector: React.FC<ProvinceInspectorProps> = memo(({
  lang,
  gameState,
  provinceId,
  selectedDivisionIds,
  drawerOpen,
  onToggleDivision,
  onSelectAllDivisions,
  onHaltDivisions,
  onOpenFlotilla,
  onRallyProvince,
  onSupportBattle,
  onOpenBattleVisualizer,
  onClose,
}) => {
  const t = UI_TEXT[lang];
  const province = gameState.provinces[provinceId];
  if (!province) return null;

  const owner = gameState.nations[province.ownerId];
  const ownerName = lang === 'ru' ? NATION_TEXT_RU[owner.id]?.name || owner.name : owner.name;
  const provName = getProvinceName(province.id, province.name, lang);
  const terrain = TERRAIN_INFO[province.terrain];
  const terrainLabel =
    lang === 'ru' ? TERRAIN_TEXT_RU[province.terrain].label : terrain.label;
  const divisions = gameState.divisions.filter((d) => d.provinceId === provinceId);
  const playerDivisions = divisions.filter((d) => d.ownerId === gameState.playerNationId);
  const hasPlayerDivisions = playerDivisions.length > 0;
  const activeBattle = gameState.battles.find((b) => b.provinceId === provinceId);
  const isCoastal = isCoastalProvince(province.id);
  const shipsInPort = isCoastal
    ? (gameState.ships || []).filter((s) => s.provinceId === province.id)
    : [];
  const hasRetreatRoute = province.neighbors.some((nid) => {
    const np = gameState.provinces[nid];
    if (!np) return false;
    return (
      np.ownerId === province.ownerId ||
      getRelation(gameState, np.ownerId, province.ownerId).status === 'alliance'
    );
  });
  const atWarHere = province.neighbors.some((nid) => {
    const np = gameState.provinces[nid];
    return np && getRelation(gameState, province.ownerId, np.ownerId).status === 'war';
  });
  const pocketRisk =
    hasPlayerDivisions && !hasRetreatRoute && (atWarHere || Boolean(activeBattle));
  const maxEntrenchCap = getBattlePostureConfig(gameState.nations[gameState.playerNationId]).maxEntrench;
  const touchesEnemyBorder = province.neighbors.some((nid) => {
    const np = gameState.provinces[nid];
    return Boolean(
      np &&
        np.ownerId !== province.ownerId &&
        getRelation(gameState, province.ownerId, np.ownerId).status === 'war'
    );
  });

  return (
    <motion.section
      initial={{ opacity: 0, y: 14, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 400, damping: 28, mass: 0.85 }}
      aria-label={provName}
      className={`fixed bottom-[66px] inset-x-2 z-30 flex max-h-[44dvh] flex-col overflow-hidden rounded-xl border border-slate-700/90 bg-[#0F172A] p-3 shadow-2xl md:absolute md:bottom-3.5 md:inset-x-auto md:z-20 md:max-h-none md:w-[276px] md:p-3 md:transition-[left] md:duration-200 ${
        drawerOpen ? 'md:left-[364px]' : 'md:left-[68px]'
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-2 shrink-0">
        <div>
          <div className="flex items-center gap-2">
            <span
              className="inline-block h-3 w-3 rounded-sm border"
              style={{ backgroundColor: owner.color, borderColor: owner.borderColor }}
            />
            <h3 className="font-display text-xl font-bold leading-none text-white">
              {province.isCapital ? `★ ${provName}` : provName}
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            {ownerName} · {terrainLabel}
            {terrain.defenseMod > 0 ? ` (+${Math.round(terrain.defenseMod * 100)}%)` : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            soundFx.click();
            onClose();
          }}
          aria-label={t.close}
          className="flex h-10 w-10 md:h-7 md:w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Infrastructure Strip */}
      <div className="mt-2.5 flex flex-wrap shrink-0 items-center gap-x-3.5 gap-y-1 text-xs text-slate-300">
        <span>
          <strong className="font-mono-num text-white">{province.victoryPoints}</strong> {t.vpShort}
        </span>
        <span className="flex items-center gap-1">
          <Factory className="h-3.5 w-3.5 text-amber-400" />
          <strong className="font-mono-num text-white">{province.factories}</strong> {t.factoriesLabel}
        </span>
        <span className="flex items-center gap-1">
          <Shield className="h-3.5 w-3.5 text-sky-400" />
          {t.fortShort} <strong className="font-mono-num text-white">{province.fortLevel}</strong>
        </span>
        {(province.supplyHubLevel || 0) > 0 && (
          <span className="flex items-center gap-1">
            <Warehouse className="h-3.5 w-3.5 text-emerald-400" />
            {t.hubShort} <strong className="font-mono-num text-white">{province.supplyHubLevel}</strong>
          </span>
        )}
        {(province.radarLevel || 0) > 0 && (
          <span className="flex items-center gap-1">
            <Radio className="h-3.5 w-3.5 text-violet-400" />
            {t.radarShort} <strong className="font-mono-num text-white">{province.radarLevel}</strong>
          </span>
        )}
      </div>

      {isCoastal && (
        <div className="mt-2 flex shrink-0 items-center justify-between gap-2 rounded-lg border border-cyan-800/50 bg-cyan-950/25 px-2.5 py-1.5 text-xs">
          <span className="flex items-center gap-1.5 text-cyan-200">
            <Anchor className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
            <span>{t.shipsInPortLabel}:</span>
            <strong className="font-mono-num text-white">{shipsInPort.length}</strong>
          </span>
          {province.ownerId === gameState.playerNationId && onOpenFlotilla && (
            <button
              type="button"
              onClick={() => {
                soundFx.click();
                onOpenFlotilla(province.id);
              }}
              className="min-h-[34px] md:min-h-0 rounded bg-cyan-500 px-2.5 py-1 md:px-2 md:py-0.5 text-[11px] font-bold text-slate-950 hover:bg-cyan-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.openFlotillaBtn}
            </button>
          )}
        </div>
      )}

      {pocketRisk && (
        <div className="mt-2 flex shrink-0 items-center gap-1.5 rounded-lg border border-rose-500/60 bg-rose-950/50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-200">
          <AlertTriangle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
          <span>{t.encircledWarning}</span>
        </div>
      )}

      {/* Active Battle Breakdown */}
      {activeBattle && (() => {
        const phaseKey =
          activeBattle.tacticalPhase === 'probe'
            ? t.phaseProbe
            : activeBattle.tacticalPhase === 'breakthrough'
              ? t.phaseBreakthrough
              : activeBattle.tacticalPhase === 'hold'
                ? t.phaseHold
                : activeBattle.tacticalPhase === 'counterattack'
                  ? t.phaseCounterattack
                  : activeBattle.tacticalPhase === 'encirclement'
                    ? t.phaseEncirclement
                    : t.phaseAssault;
        const playerInvolved =
          activeBattle.attackerNationId === gameState.playerNationId ||
          activeBattle.defenderNationId === gameState.playerNationId;
        const alreadyBoosted = activeBattle.boostedByNationId === gameState.playerNationId;
        const playerCp = gameState.nations[gameState.playerNationId]?.commandPoints || 0;
        const momentum = Math.round(activeBattle.momentum || 0);
        const flankCount = activeBattle.originProvinceIds.length;
        const flankPct = Math.min(36, Math.max(0, (flankCount - 1) * 12));

        return (
          <div className="mt-3 shrink-0 rounded-xl border border-rose-700/60 bg-rose-950/35 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold">
              <span className="flex items-center gap-1.5 text-rose-300 truncate">
                <Swords className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {t.activeBattle} ({activeBattle.daysActive}{t.dayShort})
                </span>
              </span>
              <span className="font-mono-num text-white shrink-0">
                {Math.round(activeBattle.progress)}%
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
              <span className="rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 font-semibold text-amber-200">
                {phaseKey}
              </span>
              {flankCount > 1 && (
                <span className="rounded border border-sky-500/40 bg-sky-500/15 px-1.5 py-0.5 font-semibold text-sky-200">
                  {t.multiAxisBadge
                    .replace('{count}', String(flankCount))
                    .replace('{pct}', String(flankPct))}
                </span>
              )}
              <span className="ml-auto font-mono-num text-slate-300">
                {t.momentumLabel}:{' '}
                <strong className={momentum >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                  {momentum > 0 ? `+${momentum}` : momentum}
                </strong>
              </span>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all duration-300 ease-out"
                style={{ width: `${activeBattle.progress}%` }}
              />
            </div>

            <div className="flex items-center justify-between font-mono-num text-[11px] text-slate-200">
              <span>
                {gameState.nations[activeBattle.attackerNationId].shortName}: {activeBattle.attackerPower}
              </span>
              <span className="text-[10px] text-rose-300">
                {Math.round(activeBattle.attackerCasualties || 0)}⚔{Math.round(activeBattle.defenderCasualties || 0)}
              </span>
              <span>
                {gameState.nations[activeBattle.defenderNationId].shortName}: {activeBattle.defenderPower}
              </span>
            </div>

            {onOpenBattleVisualizer && (
              <button
                type="button"
                onClick={() => {
                  soundFx.click();
                  onOpenBattleVisualizer(province.id);
                }}
                className="flex min-h-[38px] md:min-h-0 w-full items-center justify-center gap-1.5 rounded-lg border border-sky-500/50 bg-sky-950/50 px-2.5 py-1.5 text-[11px] font-bold text-sky-200 transition-colors hover:border-sky-400 hover:bg-sky-900/60 whitespace-nowrap cursor-pointer"
              >
                <Swords className="h-3.5 w-3.5 text-sky-300 shrink-0" />
                <span>{t.liveBattleBtn}</span>
              </button>
            )}

            {playerInvolved && onSupportBattle && (
              <div className="pt-0.5">
                {alreadyBoosted ? (
                  <div className="flex items-center justify-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 py-1 text-[10.5px] font-semibold text-amber-200">
                    <Flame className="h-3 w-3 shrink-0" />
                    <span>{t.fireSupportUsedBadge}</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={playerCp < 20}
                    title={t.fireSupportHint}
                    onClick={() => {
                      soundFx.order();
                      onSupportBattle(province.id);
                    }}
                    className={`flex min-h-[38px] md:min-h-0 w-full items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors whitespace-nowrap ${
                      playerCp >= 20
                        ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Flame className="h-3.5 w-3.5 shrink-0" />
                    <span>{t.fireSupportBtn}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* Divisions Stationed Here */}
      <div className="mt-3 flex min-h-0 flex-1 flex-col">
        <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-1.5">
          <span className="text-xs font-semibold text-slate-300">
            {t.stationedDivisions} ({divisions.length})
          </span>
          {hasPlayerDivisions && (
            <div className="flex items-center gap-2">
              {onRallyProvince &&
                playerDivisions.some(
                  (d) => !d.embarkedMissionId && (d.org < 100 || d.entrenched < maxEntrenchCap)
                ) && (
                  <button
                    type="button"
                    disabled={(gameState.nations[gameState.playerNationId]?.commandPoints || 0) < 15}
                    title={t.rallyGarrisonHint}
                    onClick={() => {
                      soundFx.order();
                      onRallyProvince(province.id);
                    }}
                    className={`flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10.5px] font-semibold whitespace-nowrap transition-colors ${
                      (gameState.nations[gameState.playerNationId]?.commandPoints || 0) >= 15
                        ? 'border-emerald-500/50 bg-emerald-950/50 text-emerald-300 hover:bg-emerald-900/60 cursor-pointer'
                        : 'border-slate-800 bg-slate-900 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Zap className="h-3 w-3 shrink-0" />
                    <span>{t.rallyGarrisonBtn}</span>
                  </button>
                )}
              <button
                type="button"
                onClick={() => {
                  soundFx.click();
                  onSelectAllDivisions();
                }}
                className="text-[11px] font-semibold text-amber-400 hover:text-amber-300 cursor-pointer"
              >
                {t.selectAll}
              </button>
              {playerDivisions.some((d) => d.moveOrder) && (
                <button
                  type="button"
                  title={`${t.halt} [H]`}
                  onClick={() => {
                    soundFx.click();
                    onHaltDivisions(province.id);
                  }}
                  className="flex items-center gap-1 text-[11px] font-semibold text-rose-400 hover:text-rose-300 cursor-pointer"
                >
                  <Ban className="h-3 w-3" /> {t.halt}
                </button>
              )}
            </div>
          )}
        </div>

        {divisions.length === 0 ? (
          <p className="text-xs text-slate-500">{t.noDivisionsHere}</p>
        ) : (
          <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1 md:max-h-44">
            {divisions.map((div) => {
              const bp = UNIT_BLUEPRINTS[div.type];
              const shortUnit = lang === 'ru' ? UNIT_TEXT_RU[div.type].shortLabel : bp.shortLabel;
              const isOwnedDiv = div.ownerId === gameState.playerNationId;
              const isSelected =
                isOwnedDiv &&
                (selectedDivisionIds.length === 0 || selectedDivisionIds.includes(div.id));
              const embarkedMission = div.embarkedMissionId
                ? (gameState.navalMissions || []).find((m) => m.id === div.embarkedMissionId) || null
                : null;
              const seaDestProv = embarkedMission
                ? gameState.provinces[embarkedMission.toProvinceId]
                : null;
              const seaDestName = seaDestProv
                ? getProvinceName(seaDestProv.id, seaDestProv.name, lang)
                : '';
              const targetProv = div.moveOrder
                ? gameState.provinces[div.moveOrder.targetProvinceId]
                : null;
              const targetName = targetProv
                ? getProvinceName(targetProv.id, targetProv.name, lang)
                : '';

              return (
                <div
                  key={div.id}
                  onClick={() => {
                    if (isOwnedDiv && !embarkedMission) {
                      soundFx.click();
                      onToggleDivision(div.id);
                    }
                  }}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors ${
                    isOwnedDiv && !embarkedMission
                      ? isSelected
                        ? 'border-amber-500/70 bg-slate-800/90 cursor-pointer'
                        : 'border-slate-800 bg-slate-900/70 opacity-65 hover:opacity-100 cursor-pointer'
                      : 'border-slate-800 bg-slate-900/70'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {isOwnedDiv && !embarkedMission &&
                      (isSelected ? (
                        <CheckSquare className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                      ) : (
                        <Square className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                      ))}
                    <div className="truncate">
                      <p className="truncate font-semibold text-white">
                        {div.name}{' '}
                        <span className="font-normal text-slate-400">({shortUnit})</span>
                      </p>
                      {embarkedMission ? (
                        <p className="text-[11px] text-cyan-300">
                          {t.embarkedAtSea} {seaDestName} ({embarkedMission.progress}/
                          {embarkedMission.totalDays}{t.dayShort})
                        </p>
                      ) : div.moveOrder ? (
                        <p className="text-[11px] text-amber-300">
                          {t.marchingTo} {targetName} ({div.moveOrder.progress}/
                          {div.moveOrder.totalDays}{t.dayShort})
                        </p>
                      ) : (
                        <p className="text-[11px] text-slate-400">
                          {div.entrenched > 0 ? `${t.entrenched} +${div.entrenched}%` : t.ready}
                          {((div.planningBonus || 0) >= 1 || (isOwnedDiv && touchesEnemyBorder)) && (
                            <span
                              title={t.planningTooltip.replace(
                                '{pct}',
                                String(Math.round(div.planningBonus || 0))
                              )}
                              className="ml-1.5 font-mono-num font-semibold text-amber-300"
                            >
                              · {t.planningLabel} +{Math.round(div.planningBonus || 0)}%/{maxEntrenchCap}%
                              {isOwnedDiv &&
                                touchesEnemyBorder &&
                                (div.planningBonus || 0) < maxEntrenchCap && (
                                  <span className="ml-1 text-[10px] font-normal text-amber-200/80">
                                    ({t.planningChargingHint})
                                  </span>
                                )}
                            </span>
                          )}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="text-right font-mono-num text-[11px] shrink-0">
                    <span className="block text-emerald-400">HP {Math.round(div.hp)}%</span>
                    <span className="block text-sky-400">ORG {Math.round(div.org)}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </motion.section>
  );
});
