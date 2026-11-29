import React, { memo, useEffect, useState } from 'react';
import {
  Anchor,
  Atom,
  Ban,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Factory,
  Flame,
  GitBranch,
  GitFork,
  Hammer,
  Handshake,
  Landmark,
  Layers,
  ListPlus,
  MapPin,
  Navigation,
  ScrollText,
  Scale,
  ShieldCheck,
  ShieldOff,
  Ship,
  Sparkles,
  X,
  CheckCircle2,
  AlertTriangle,
  Shield,
  Swords,
  Lock,
  Zap,
  Warehouse,
  Radio,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  FLEET_UPGRADE_CONFIG,
  isCoastalProvince,
  NATIONAL_FOCUSES,
  SHIP_BLUEPRINTS,
  TECH_ITEMS,
  UNIT_BLUEPRINTS,
} from '../data/gameData';
import {
  BATTLE_POSTURES,
  canStartFocus,
  CONSCRIPTION_LAWS,
  ECONOMY_LAWS,
  evaluatePeaceOffer,
  getBattlePosture,
  getBattlePostureConfig,
  getConscriptionLaw,
  getDailyIncome,
  getEconomyLaw,
  getEffectiveNationModifiers,
  getPortTransportCapacity,
  getRelation,
  getShipCombatPower,
  getShipMaxHp,
  getWarSupport,
  isFocusBlockedByMutualExclusion,
  isNationAtWar,
} from '../engine/gameLogic';
import {
  FOCUS_TEXT_RU,
  getProvinceName,
  Language,
  NATION_TEXT_RU,
  SPIRIT_TEXT_RU,
  TECH_TEXT_RU,
  UI_TEXT,
  UNIT_TEXT_RU,
} from '../i18n/translations';
import {
  BattlePosture,
  CommandDirectiveId,
  ConscriptionLaw,
  DiplomacyAction,
  EconomyLaw,
  FleetUpgradeKind,
  GameState,
  NationId,
  ShipType,
  UnitType,
} from '../types/game';
import { soundFx } from '../utils/soundFx';
import { NationFlagBadge } from './NationFlagBadge';

export type DrawerTab = 'cabinet' | 'production' | 'fleet' | 'focus' | 'research' | 'diplomacy' | null;

interface CommandDrawerProps {
  lang: Language;
  gameState: GameState;
  activeTab: DrawerTab;
  selectedProvinceId: string | null;
  navalPickSourceId: string | null;
  onChangeTab: (tab: DrawerTab) => void;
  onSelectTargetProvince: (provinceId: string) => void;
  onQueueUnit: (unitType: UnitType, provinceId: string) => void;
  onQueueShip: (shipType: ShipType, provinceId: string) => void;
  onUpgradeFleet: (kind: FleetUpgradeKind) => void;
  onRedeployFleet: (fromProvinceId: string, toProvinceId: string, shipIds?: string[]) => void;
  onLaunchNavalTransport: (
    fromProvinceId: string,
    toProvinceId: string,
    divisionIds?: string[]
  ) => void;
  onStartPickNavalTarget: (fromProvinceId: string, divisionIds: string[]) => void;
  onCancelPickNavalTarget: () => void;
  onBuildStructure: (kind: 'factory' | 'fort' | 'supply_hub' | 'radar', provinceId: string) => void;
  onExecuteDirective: (directiveId: CommandDirectiveId) => void;
  onCancelOrder: (orderId: string) => void;
  onStartFocus: (focusId: string) => void;
  onRushFocus: () => void;
  onOpenFocusTree?: () => void;
  experimentalResearchTree: boolean;
  onOpenResearchTree: () => void;
  onStartResearch: (techId: string) => void;
  onQueueResearch: (techId: string) => void;
  onUnqueueResearch: (techId: string) => void;
  onBoostResearch: (techId: string) => void;
  onDiplomacy: (targetId: NationId, action: DiplomacyAction) => void;
  onSetConscriptionLaw: (law: ConscriptionLaw) => void;
  onSetEconomyLaw: (law: EconomyLaw) => void;
  onSetBattlePosture: (posture: BattlePosture) => void;
}

export const CommandDrawer: React.FC<CommandDrawerProps> = memo(({
  lang,
  gameState,
  activeTab,
  selectedProvinceId,
  navalPickSourceId,
  onChangeTab,
  onSelectTargetProvince,
  onQueueUnit,
  onQueueShip,
  onUpgradeFleet,
  onRedeployFleet,
  onLaunchNavalTransport,
  onStartPickNavalTarget,
  onCancelPickNavalTarget,
  onBuildStructure,
  onExecuteDirective,
  onCancelOrder,
  onStartFocus,
  onRushFocus,
  onOpenFocusTree,
  experimentalResearchTree,
  onOpenResearchTree,
  onStartResearch,
  onQueueResearch,
  onUnqueueResearch,
  onBoostResearch,
  onDiplomacy,
  onSetConscriptionLaw,
  onSetEconomyLaw,
  onSetBattlePosture,
}) => {
  const t = UI_TEXT[lang];
  const [prodSubTab, setProdSubTab] = useState<'build' | 'directives'>('build');
  const [techFilter, setTechFilter] = useState<'all' | 'combat' | 'industry' | 'doctrine'>('all');
  const [fleetSubTab, setFleetSubTab] = useState<'operations' | 'shipyard' | 'upgrades'>('operations');
  const [rebaseTargetId, setRebaseTargetId] = useState<string>('');
  const [navalTargetId, setNavalTargetId] = useState<string>('');
  const [selectedEmbarkIds, setSelectedEmbarkIds] = useState<string[]>([]);
  const [embarkManualCleared, setEmbarkManualCleared] = useState(false);
  const [spiritGuideOpen, setSpiritGuideOpen] = useState(false);

  const player = gameState.nations[gameState.playerNationId];
  const isOpen = activeTab !== null;
  const ownedProvinces = isOpen
    ? Object.values(gameState.provinces)
        .filter((p) => p.ownerId === gameState.playerNationId)
        .sort((a, b) => Number(b.isCapital) - Number(a.isCapital) || b.victoryPoints - a.victoryPoints)
    : [];

  const playerShips = isOpen
    ? (gameState.ships || []).filter((s) => s.ownerId === gameState.playerNationId)
    : [];
  const ownedCoastalProvinces = isOpen
    ? ownedProvinces
        .filter((p) => isCoastalProvince(p.id))
        .sort((a, b) => {
          const sa = playerShips.filter((s) => s.provinceId === a.id).length;
          const sb = playerShips.filter((s) => s.provinceId === b.id).length;
          return sb - sa || Number(b.isCapital) - Number(a.isCapital) || b.victoryPoints - a.victoryPoints;
        })
    : [];

  const targetProv =
    (selectedProvinceId &&
      gameState.provinces[selectedProvinceId]?.ownerId === gameState.playerNationId &&
      gameState.provinces[selectedProvinceId]) ||
    gameState.provinces[player.capitalProvinceId] ||
    ownedProvinces[0];

  const activePortProv =
    (selectedProvinceId &&
      gameState.provinces[selectedProvinceId]?.ownerId === gameState.playerNationId &&
      isCoastalProvince(selectedProvinceId) &&
      gameState.provinces[selectedProvinceId]) ||
    ownedCoastalProvinces[0] ||
    null;

  useEffect(() => {
    setSelectedEmbarkIds([]);
    setEmbarkManualCleared(false);
  }, [activePortProv?.id]);

  const maxResearchSlots = player.modifiers.extraResearchSlot ? 2 : 1;
  const canMobilizeEconomyAlert =
    isNationAtWar(gameState, gameState.playerNationId) &&
    (getEconomyLaw(player) === 'civilian' || getEconomyLaw(player) === 'early_mob') &&
    getWarSupport(player) >= 50 &&
    player.commandPoints >= 20;

  const railItems: Array<{
    id: Exclude<DrawerTab, null>;
    label: string;
    shortcutKey: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'cabinet', label: t.railCabinet, shortcutKey: 'Q', icon: ShieldCheck },
    { id: 'production', label: t.railBuild, shortcutKey: 'B', icon: Hammer },
    { id: 'fleet', label: t.railFleet, shortcutKey: 'N', icon: Anchor },
    { id: 'focus', label: t.railFocus, shortcutKey: 'F', icon: Landmark },
    { id: 'research', label: t.railTech, shortcutKey: 'T', icon: Atom },
    { id: 'diplomacy', label: t.railDiplomacy, shortcutKey: 'P', icon: Handshake },
  ];

  const targetProvName = targetProv ? getProvinceName(targetProv.id, targetProv.name, lang) : '';

  const getShipLabel = (shipType: ShipType): string => {
    if (shipType === 'destroyer') return t.destroyerLabel;
    if (shipType === 'cruiser') return t.cruiserLabel;
    if (shipType === 'battleship') return t.battleshipLabel;
    return t.transportShipLabel;
  };

  const getShipDesc = (shipType: ShipType): string => {
    if (shipType === 'destroyer') return t.destroyerDesc;
    if (shipType === 'cruiser') return t.cruiserDesc;
    if (shipType === 'battleship') return t.battleshipDesc;
    return t.transportShipDesc;
  };

  return (
    <>
      {/* Desktop Left Vertical Command Rail + Side Drawer (md+) */}
      <div className="pointer-events-none hidden md:flex absolute top-0 left-0 bottom-0 z-20">
        <nav
          aria-label="Command Panels"
          className="pointer-events-auto flex w-[56px] flex-col items-center gap-1.5 border-r border-slate-800 bg-[#0F172A]/95 py-2.5"
        >
          {railItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const hasAlert =
              (item.id === 'cabinet' && canMobilizeEconomyAlert) ||
              (item.id === 'focus' &&
                !player.activeFocus &&
                player.completedFocuses.length < NATIONAL_FOCUSES.length) ||
              (item.id === 'research' &&
                player.activeTechs.length < maxResearchSlots &&
                player.completedTechs.length < TECH_ITEMS.length);

            const activeRailClass =
              item.id === 'focus'
                ? 'bg-violet-500 text-white shadow-sm ring-1 ring-violet-300/60'
                : item.id === 'research'
                  ? 'bg-sky-500 text-slate-950 shadow-sm ring-1 ring-sky-300/60'
                  : item.id === 'fleet'
                    ? 'bg-cyan-500 text-slate-950 shadow-sm ring-1 ring-cyan-300/60'
                    : 'bg-amber-500 text-slate-950 shadow-sm ring-1 ring-amber-300/60';
            const alertColorClass =
              item.id === 'focus'
                ? 'text-violet-400'
                : item.id === 'research'
                  ? 'text-sky-400'
                  : item.id === 'fleet'
                    ? 'text-cyan-400'
                    : 'text-amber-400';

            return (
              <button
                key={item.id}
                type="button"
                title={`${item.label} [${item.shortcutKey}]`}
                onClick={() => {
                  soundFx.click();
                  onChangeTab(isActive ? null : item.id);
                }}
                className={`relative flex w-11 flex-col items-center justify-center gap-0.5 rounded-lg py-2 text-[9.5px] font-semibold transition-all cursor-pointer ${
                  isActive
                    ? activeRailClass
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="h-[17px] w-[17px] shrink-0" />
                <span className="truncate max-w-full px-0.5">{item.label}</span>
                {hasAlert && !isActive && (
                  <span className={`absolute top-1 right-1 text-[9px] font-bold ${alertColorClass}`}>
                    !
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Mobile Fixed Bottom Command Navigation Bar (< md) */}
      <nav
        aria-label="Mobile Command Panels"
        className="pointer-events-auto fixed bottom-0 inset-x-0 z-30 grid grid-cols-6 md:hidden h-14 items-center border-t border-slate-800 bg-[#0F172A]/98 px-1"
      >
        {railItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const hasAlert =
            (item.id === 'cabinet' && canMobilizeEconomyAlert) ||
            (item.id === 'focus' &&
              !player.activeFocus &&
              player.completedFocuses.length < NATIONAL_FOCUSES.length) ||
            (item.id === 'research' &&
              player.activeTechs.length < maxResearchSlots &&
              player.completedTechs.length < TECH_ITEMS.length);

          const activeMobileClass =
            item.id === 'focus'
              ? 'bg-violet-500 text-white shadow-sm'
              : item.id === 'research'
                ? 'bg-sky-500 text-slate-950 shadow-sm'
                : item.id === 'fleet'
                  ? 'bg-cyan-500 text-slate-950 shadow-sm'
                  : 'bg-amber-500 text-slate-950 shadow-sm';
          const alertColorClass =
            item.id === 'focus'
              ? 'text-violet-400'
              : item.id === 'research'
                ? 'text-sky-400'
                : item.id === 'fleet'
                  ? 'text-cyan-400'
                  : 'text-amber-400';

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                soundFx.click();
                onChangeTab(isActive ? null : item.id);
              }}
              className={`relative flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg mx-0.5 px-0.5 text-[9px] font-semibold transition-all cursor-pointer ${
                isActive
                  ? activeMobileClass
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon className="h-[16px] w-[16px] shrink-0" />
              <span className="truncate max-w-full px-0.5">{item.label}</span>
              {hasAlert && !isActive && (
                <span className={`absolute top-1 right-1.5 text-[9px] font-bold ${alertColorClass}`}>
                  !
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Expandable Drawer Content (Desktop Left Panel / Mobile Slide-Up Bottom Sheet) */}
      <AnimatePresence mode="wait">
      {activeTab && (
        <motion.aside
          key="command-drawer"
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -16 }}
          transition={{ type: 'spring', stiffness: 390, damping: 30, mass: 0.85 }}
          className="pointer-events-auto fixed inset-x-0 bottom-14 z-30 flex max-h-[54dvh] flex-col rounded-t-2xl border-t border-slate-700 bg-[#0F172A]/96 shadow-2xl md:absolute md:inset-x-auto md:top-0 md:bottom-0 md:left-[56px] md:z-20 md:max-h-none md:w-[306px] md:rounded-none md:border-t-0 md:border-r md:border-slate-800"
        >
          <div className="mx-auto mt-1.5 h-1 w-10 rounded-full bg-slate-700 md:hidden" />
          <div
            className={`flex items-center justify-between border-b px-3 py-2 ${
              activeTab === 'cabinet'
                ? 'border-amber-600/50 bg-amber-950/20'
                : activeTab === 'focus'
                  ? 'border-violet-800/60 bg-violet-950/20'
                  : activeTab === 'research'
                    ? 'border-sky-800/60 bg-sky-950/20'
                    : activeTab === 'fleet'
                      ? 'border-cyan-800/60 bg-cyan-950/20'
                      : 'border-slate-800'
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                {activeTab === 'cabinet' && <ShieldCheck className="h-4 w-4 text-amber-400 shrink-0" />}
                {activeTab === 'focus' && <Landmark className="h-4 w-4 text-violet-400 shrink-0" />}
                {activeTab === 'research' && <Atom className="h-4 w-4 text-sky-400 shrink-0" />}
                {activeTab === 'fleet' && <Anchor className="h-4 w-4 text-cyan-400 shrink-0" />}
                <h2 className="font-display text-lg font-bold tracking-wide text-white truncate">
                  {activeTab === 'cabinet' && t.drawerCabinetTitle}
                  {activeTab === 'production' && t.drawerBuildTitle}
                  {activeTab === 'fleet' && t.drawerFleetTitle}
                  {activeTab === 'focus' && t.drawerFocusTitle}
                  {activeTab === 'research' && t.drawerTechTitle}
                  {activeTab === 'diplomacy' && t.drawerDiplomacyTitle}
                </h2>
              </div>
              {activeTab === 'cabinet' && (
                <p className="text-[10.5px] font-medium text-amber-300/80 truncate">
                  {t.cabinetSubtitle}
                </p>
              )}
              {activeTab === 'focus' && (
                <p className="text-[10.5px] font-medium text-violet-300/80 truncate">
                  {t.focusTreeSubtitle}
                </p>
              )}
              {activeTab === 'research' && (
                <p className="text-[10.5px] font-medium text-sky-300/80 truncate">
                  {t.researchLabSubtitle}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onChangeTab(null)}
              aria-label={t.close}
              className="flex h-9 w-9 md:h-7 md:w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3.5">
            {/* TAB 0: WAR CABINET, LAWS & DOCTRINE POSTURE */}
            {activeTab === 'cabinet' && (() => {
              const warSupport = getWarSupport(player);
              const conscriptionLaw = getConscriptionLaw(player);
              const economyLaw = getEconomyLaw(player);
              const posture = getBattlePosture(player);
              const atWar = isNationAtWar(gameState, gameState.playerNationId);
              const income = getDailyIncome(gameState, gameState.playerNationId);
              const playerName =
                lang === 'ru' ? NATION_TEXT_RU[player.id]?.name || player.name : player.name;
              const activeWarsCount = (Object.keys(gameState.nations) as NationId[]).filter(
                (nid) =>
                  nid !== gameState.playerNationId &&
                  !gameState.nations[nid].eliminated &&
                  getRelation(gameState, gameState.playerNationId, nid).status === 'war'
              ).length;
              const alliesCount = (Object.keys(gameState.nations) as NationId[]).filter(
                (nid) =>
                  nid !== gameState.playerNationId &&
                  !gameState.nations[nid].eliminated &&
                  getRelation(gameState, gameState.playerNationId, nid).status === 'alliance'
              ).length;

              return (
                <>
                  {/* Nation Command Overview */}
                  <section className="rounded-lg border border-amber-700/40 bg-slate-900/85 p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <NationFlagBadge
                          nationId={player.id}
                          flagCode={player.flagCode}
                          name={playerName}
                          color={player.color}
                          borderColor={player.borderColor}
                          sizeClass="h-9 w-9"
                          roundedClass="rounded-md"
                          textClass="text-[11px] font-bold"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-white">{playerName}</p>
                          <p className="font-mono-num text-[10px] text-slate-400">
                            {t.activeFrontsSummary
                              .replace('{wars}', String(activeWarsCount))
                              .replace('{allies}', String(alliesCount))}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono-num rounded border border-violet-500/40 bg-violet-950/60 px-1.5 py-0.5 text-[10px] font-bold text-violet-200 shrink-0">
                        {Math.round(player.commandPoints)} CP
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded border border-slate-800 bg-slate-950/80 px-2 py-1.5">
                        <div className="flex items-center justify-between text-[10px] text-slate-400">
                          <span>{t.warSupportLabel}</span>
                          <span className="font-mono-num font-bold text-amber-300">
                            {Math.round(warSupport)}%
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full bg-amber-400 transition-all"
                            style={{ width: `${Math.min(100, Math.max(0, warSupport))}%` }}
                          />
                        </div>
                      </div>
                      <div className="rounded border border-slate-800 bg-slate-950/80 px-2 py-1.5">
                        <div className="flex items-center justify-between text-[10px] text-slate-400">
                          <span>{t.stabilityLabel}</span>
                          <span className="font-mono-num font-bold text-emerald-300">
                            {Math.round(player.stability)}%
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full bg-emerald-400 transition-all"
                            style={{ width: `${Math.min(100, Math.max(0, player.stability))}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between rounded border border-slate-800/80 bg-slate-950/60 px-2.5 py-1.5 font-mono-num text-[10.5px]">
                      <span className="text-amber-300">
                        {income.supplies >= 0 ? `+${income.supplies}` : income.supplies} {t.suppliesLabel}
                      </span>
                      <span className="text-sky-300">+{income.manpower} MP/d</span>
                      <span className="text-violet-300">+{income.commandPoints} CP/d</span>
                    </div>

                    {/* Active Theater Modifiers Breakdown */}
                    {(() => {
                      const mods = getEffectiveNationModifiers(player);
                      const postureCfg = getBattlePostureConfig(player);
                      const factoryPct = Math.round((1 + (mods.factoryOutput || 0)) * 100);
                      const trainPct = Math.round(Math.max(0.45, 1 + (mods.trainingSpeedMod || 0)) * 100);
                      const brkPct = Math.round((mods.breakthroughBonus || 0) * 100);
                      const defPct = Math.round((mods.defenseBonus || 0) * 100);
                      return (
                        <div className="space-y-1.5 rounded border border-slate-800/80 bg-slate-950/75 p-2">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            {t.cabinetModifiersTitle}
                          </p>
                          <div className="grid grid-cols-2 gap-x-2.5 gap-y-1 text-[10.5px]">
                            <div className="flex items-center justify-between">
                              <span className="text-slate-400">{t.factoryOutputShort}</span>
                              <span
                                className={`font-mono-num font-bold ${
                                  factoryPct >= 100 ? 'text-emerald-300' : 'text-amber-300'
                                }`}
                              >
                                {factoryPct}%
                              </span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-slate-400">{t.trainTimeShort}</span>
                              <span
                                className={`font-mono-num font-bold ${
                                  trainPct <= 100 ? 'text-emerald-300' : 'text-amber-300'
                                }`}
                              >
                                {trainPct}%
                              </span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-slate-400">{t.breakthroughShort}</span>
                              <span
                                className={`font-mono-num font-bold ${
                                  brkPct >= 0 ? 'text-amber-300' : 'text-rose-300'
                                }`}
                              >
                                {brkPct >= 0 ? `+${brkPct}%` : `${brkPct}%`}
                              </span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-slate-400">{t.defenseShort}</span>
                              <span
                                className={`font-mono-num font-bold ${
                                  defPct >= 0 ? 'text-sky-300' : 'text-rose-300'
                                }`}
                              >
                                {defPct >= 0 ? `+${defPct}%` : `${defPct}%`}
                              </span>
                            </div>
                            <div className="col-span-2 flex items-center justify-between border-t border-slate-800/80 pt-1">
                              <span className="text-slate-400">{t.maxPlanShort}</span>
                              <span className="font-mono-num font-bold text-amber-300">
                                +{postureCfg.maxEntrench}%
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    {/* Field Guide explaining HOI4-inspired War Cabinet, Planning & Pockets */}
                    <div className="rounded border border-sky-800/40 bg-sky-950/20 px-2.5 py-2 text-[10.5px] leading-snug">
                      <p className="font-semibold text-sky-300">{t.cabinetFieldGuideTitle}</p>
                      <p className="mt-0.5 text-slate-300">{t.cabinetFieldGuideText}</p>
                    </div>
                  </section>

                  {/* Theater Battleplan Posture */}
                  <section className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-300">
                        <Swords className="h-3.5 w-3.5 text-amber-400" />
                        <span>{t.battlePostureTitle}</span>
                      </h3>
                      <span className="font-mono-num text-[10px] text-violet-300">
                        {t.postureCostLabel}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {BATTLE_POSTURES.map((cfg) => {
                        const isActive = posture === cfg.id;
                        const label = t[`posture_${cfg.id}` as keyof typeof t] as string;
                        const desc = t[`postureDesc_${cfg.id}` as keyof typeof t] as string;
                        const canSwitch = !isActive && player.commandPoints >= cfg.cpCost;
                        return (
                          <button
                            key={cfg.id}
                            type="button"
                            disabled={!isActive && !canSwitch}
                            onClick={() => {
                              if (isActive) return;
                              soundFx.order();
                              onSetBattlePosture(cfg.id);
                            }}
                            className={`w-full rounded-lg border p-2.5 text-left transition-colors ${
                              isActive
                                ? 'border-amber-400/70 bg-amber-950/35'
                                : canSwitch
                                  ? 'border-slate-800 bg-slate-900/75 hover:border-amber-500/60 cursor-pointer'
                                  : 'border-slate-800/70 bg-slate-900/40 opacity-55 cursor-not-allowed'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-white">{label}</span>
                              {isActive ? (
                                <span className="rounded border border-amber-400/50 bg-amber-500/20 px-1.5 py-0.5 text-[9.5px] font-bold text-amber-200">
                                  {t.lawActiveBadge}
                                </span>
                              ) : (
                                <span className="font-mono-num text-[10px] font-semibold text-violet-300">
                                  {cfg.cpCost} CP
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-[10.5px] leading-snug text-slate-300">{desc}</p>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {/* Conscription Laws */}
                  <section className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-300">
                        <ShieldCheck className="h-3.5 w-3.5 text-sky-400" />
                        <span>{t.conscriptionLawTitle}</span>
                      </h3>
                      <span className="font-mono-num text-[10px] text-violet-300">
                        {t.lawCostLabel}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {CONSCRIPTION_LAWS.map((cfg) => {
                        const isActive = conscriptionLaw === cfg.id;
                        const label = t[`lawCon_${cfg.id}` as keyof typeof t] as string;
                        const desc = t[`lawConDesc_${cfg.id}` as keyof typeof t] as string;
                        const missingWs = warSupport < cfg.minWarSupport;
                        const missingWar = cfg.requiresWar && !atWar;
                        const canSwitch =
                          !isActive && !missingWs && !missingWar && player.commandPoints >= cfg.cpCost;
                        return (
                          <button
                            key={cfg.id}
                            type="button"
                            disabled={!isActive && !canSwitch}
                            onClick={() => {
                              if (isActive) return;
                              soundFx.milestone();
                              onSetConscriptionLaw(cfg.id);
                            }}
                            className={`w-full rounded-lg border p-2.5 text-left transition-colors ${
                              isActive
                                ? 'border-sky-400/70 bg-sky-950/35'
                                : canSwitch
                                  ? 'border-slate-800 bg-slate-900/75 hover:border-sky-500/60 cursor-pointer'
                                  : 'border-slate-800/70 bg-slate-900/40 opacity-55 cursor-not-allowed'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-white">{label}</span>
                              {isActive ? (
                                <span className="rounded border border-sky-400/50 bg-sky-500/20 px-1.5 py-0.5 text-[9.5px] font-bold text-sky-200">
                                  {t.lawActiveBadge}
                                </span>
                              ) : (
                                <span className="font-mono-num text-[10px] font-semibold text-violet-300">
                                  {cfg.cpCost} CP
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-[10.5px] leading-snug text-slate-300">{desc}</p>
                            {!isActive && (missingWs || missingWar) && (
                              <p className="mt-1 text-[10px] font-semibold text-rose-300">
                                {missingWar
                                  ? t.lawReqAtWar
                                  : t.lawReqWarSupport.replace('{ws}', String(cfg.minWarSupport))}
                              </p>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {/* Economy Mobilization Laws */}
                  <section className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-300">
                        <Scale className="h-3.5 w-3.5 text-emerald-400" />
                        <span>{t.economyLawTitle}</span>
                      </h3>
                      <span className="font-mono-num text-[10px] text-violet-300">
                        {t.lawCostLabel}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {ECONOMY_LAWS.map((cfg) => {
                        const isActive = economyLaw === cfg.id;
                        const label = t[`lawEco_${cfg.id}` as keyof typeof t] as string;
                        const desc = t[`lawEcoDesc_${cfg.id}` as keyof typeof t] as string;
                        const missingWs = warSupport < cfg.minWarSupport;
                        const missingWar = cfg.requiresWar && !atWar;
                        const canSwitch =
                          !isActive && !missingWs && !missingWar && player.commandPoints >= cfg.cpCost;
                        return (
                          <button
                            key={cfg.id}
                            type="button"
                            disabled={!isActive && !canSwitch}
                            onClick={() => {
                              if (isActive) return;
                              soundFx.milestone();
                              onSetEconomyLaw(cfg.id);
                            }}
                            className={`w-full rounded-lg border p-2.5 text-left transition-colors ${
                              isActive
                                ? 'border-emerald-400/70 bg-emerald-950/35'
                                : canSwitch
                                  ? 'border-slate-800 bg-slate-900/75 hover:border-emerald-500/60 cursor-pointer'
                                  : 'border-slate-800/70 bg-slate-900/40 opacity-55 cursor-not-allowed'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-white">{label}</span>
                              {isActive ? (
                                <span className="rounded border border-emerald-400/50 bg-emerald-500/20 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-200">
                                  {t.lawActiveBadge}
                                </span>
                              ) : (
                                <span className="font-mono-num text-[10px] font-semibold text-violet-300">
                                  {cfg.cpCost} CP
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-[10.5px] leading-snug text-slate-300">{desc}</p>
                            {!isActive && (missingWs || missingWar) && (
                              <p className="mt-1 text-[10px] font-semibold text-rose-300">
                                {missingWar
                                  ? t.lawReqAtWar
                                  : t.lawReqWarSupport.replace('{ws}', String(cfg.minWarSupport))}
                              </p>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {/* Active National Spirits Manager & Unlock/Cure Compendium */}
                  <section className="rounded-lg border border-amber-700/35 bg-slate-900/80 p-3 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-200 uppercase">
                          <Sparkles className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                          <span>{t.activeNationalSpirits}</span>
                        </h3>
                        <p className="mt-0.5 text-[10.5px] leading-snug text-slate-400">
                          {t.spiritsSubtitle}
                        </p>
                      </div>
                      <span className="font-mono-num rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[10px] font-bold text-slate-300 shrink-0">
                        {player.spirits.length}
                      </span>
                    </div>

                    {player.spirits.length === 0 ? (
                      <p className="rounded border border-slate-800/80 bg-slate-950/60 px-2.5 py-2 text-[11px] text-slate-400">
                        {t.spiritsEmpty}
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {player.spirits.map((sp) => {
                          const overlordName = gameState.puppetOf
                            ? lang === 'ru'
                              ? NATION_TEXT_RU[gameState.puppetOf]?.name ||
                                gameState.nations[gameState.puppetOf]?.name ||
                                gameState.puppetOf
                              : gameState.nations[gameState.puppetOf]?.name || gameState.puppetOf
                            : '';
                          const ruDict = SPIRIT_TEXT_RU[sp.id];
                          const spName =
                            sp.id === 'puppet_subject' && gameState.puppetOf
                              ? t.puppetSpiritName.replace('{nation}', overlordName)
                              : lang === 'ru'
                                ? sp.ruName || ruDict?.name || sp.name
                                : sp.name;
                          const spEffect =
                            sp.id === 'puppet_subject' && gameState.puppetOf
                              ? t.puppetSpiritSummary
                              : lang === 'ru'
                                ? sp.ruEffectSummary || ruDict?.effectSummary || sp.effectSummary
                                : sp.effectSummary;
                          const spDesc =
                            sp.id === 'puppet_subject' && gameState.puppetOf
                              ? t.puppetSpiritDesc
                              : lang === 'ru'
                                ? sp.ruDescription || ruDict?.description || sp.description
                                : sp.description;

                          const daysLeft =
                            sp.expiresDay !== undefined
                              ? Math.max(0, sp.expiresDay - gameState.day)
                              : null;
                          const totalDur =
                            sp.expiresDay !== undefined && sp.startedDay !== undefined
                              ? Math.max(1, sp.expiresDay - sp.startedDay)
                              : null;
                          const pctLeft =
                            daysLeft !== null && totalDur !== null
                              ? Math.max(4, Math.min(100, Math.round((daysLeft / totalDur) * 100)))
                              : null;

                          const origin = sp.source || (sp.id === 'puppet_subject' ? 'treaty' : 'initial');
                          const originLabel =
                            origin === 'focus'
                              ? t.spiritOriginFocus
                              : origin === 'event'
                                ? t.spiritOriginEvent
                                : origin === 'treaty'
                                  ? t.spiritOriginTreaty
                                  : t.spiritOriginInitial;

                          const cureNode = sp.removableByFocusId
                            ? NATIONAL_FOCUSES.find((f) => f.id === sp.removableByFocusId)
                            : undefined;
                          const cureTitle = cureNode
                            ? lang === 'ru'
                              ? FOCUS_TEXT_RU[cureNode.id]?.title || cureNode.title
                              : cureNode.title
                            : null;

                          const polarityClass =
                            sp.polarity === 'positive'
                              ? 'border-emerald-700/45 bg-emerald-950/20'
                              : sp.polarity === 'mixed'
                                ? 'border-amber-700/45 bg-amber-950/20'
                                : 'border-rose-700/45 bg-rose-950/20';
                          const titleColor =
                            sp.polarity === 'positive'
                              ? 'text-emerald-300'
                              : sp.polarity === 'mixed'
                                ? 'text-amber-300'
                                : 'text-rose-300';
                          const polarityLabel =
                            sp.polarity === 'positive'
                              ? t.spiritPolarityPositive
                              : sp.polarity === 'mixed'
                                ? t.spiritPolarityMixed
                                : t.spiritPolarityNegative;

                          return (
                            <div
                              key={sp.id}
                              className={`rounded-md border p-2.5 space-y-1.5 ${polarityClass}`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-start gap-1.5 min-w-0">
                                  {sp.polarity === 'positive' ? (
                                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                                  ) : sp.polarity === 'mixed' ? (
                                    <Scale className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                                  ) : (
                                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                                  )}
                                  <div className="min-w-0">
                                    <p className={`text-xs font-bold leading-snug ${titleColor}`}>
                                      {spName}
                                    </p>
                                    <p className="font-mono-num text-[10.5px] font-semibold text-slate-200">
                                      {spEffect}
                                    </p>
                                  </div>
                                </div>
                                <div className="flex flex-col items-end gap-1 shrink-0">
                                  <span className="rounded border border-slate-700/80 bg-slate-950/80 px-1.5 py-0.5 text-[9.5px] font-semibold text-slate-300 whitespace-nowrap">
                                    {originLabel} · {polarityLabel}
                                  </span>
                                  {daysLeft !== null ? (
                                    <span className="inline-flex items-center gap-1 font-mono-num text-[9.5px] font-bold text-sky-300 whitespace-nowrap">
                                      <Clock className="h-2.5 w-2.5" />
                                      {t.spiritTemporary.replace('{days}', String(daysLeft))}
                                    </span>
                                  ) : (
                                    <span className="font-mono-num text-[9.5px] text-slate-400 whitespace-nowrap">
                                      {t.spiritPermanent}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <p className="text-[10.5px] leading-snug text-slate-300">{spDesc}</p>

                              {pctLeft !== null && (
                                <div className="h-1 w-full overflow-hidden rounded-sm bg-slate-800/90">
                                  <div
                                    className="h-full bg-sky-400 transition-all"
                                    style={{ width: `${pctLeft}%` }}
                                  />
                                </div>
                              )}

                              {cureTitle && (
                                <p className="text-[10px] font-semibold text-emerald-300">
                                  {t.spiritCurePrefix} {cureTitle}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Collapsible Focus & Event Spirit Compendium */}
                    <div className="border-t border-slate-800 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.click();
                          setSpiritGuideOpen((v) => !v);
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-md border border-slate-700/70 bg-slate-950/80 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-amber-500/60 hover:text-amber-300 transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          <BookOpen className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                          <span className="truncate">{t.spiritGuideToggle}</span>
                        </span>
                        {spiritGuideOpen ? (
                          <ChevronUp className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                        )}
                      </button>

                      {spiritGuideOpen && (
                        <div className="mt-2 space-y-2 rounded-md border border-slate-800 bg-slate-950/85 p-2.5">
                          <div>
                            <p className="text-[11px] font-bold text-amber-300">
                              {t.spiritGuideTitle}
                            </p>
                            <p className="mt-0.5 text-[10px] leading-snug text-slate-400">
                              {t.spiritGuideSubtitle}
                            </p>
                          </div>

                          <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                            {(
                              [
                                {
                                  id: 'sp_war_mobilization',
                                  focusId: 'econ_1',
                                  polarity: 'positive',
                                  days: 35,
                                  en: 'War Mobilization Surge (+12% Output)',
                                  ru: 'Военная мобилизация (+12% Выпуск)',
                                },
                                {
                                  id: 'sp_three_shift_surge',
                                  focusId: 'econ_4',
                                  polarity: 'mixed',
                                  days: 45,
                                  en: 'Three-Shift Surge (+16% Output, +12% Train Time)',
                                  ru: 'Трёхсменный рывок (+16% Выпуск, +12% Найм)',
                                },
                                {
                                  id: 'sp_dispersed_civil_def',
                                  focusId: 'econ_4b',
                                  polarity: 'positive',
                                  days: 45,
                                  en: 'Dispersed Civil Defense (+12% Def, +10% Casualty Red.)',
                                  ru: 'Рассредоточенная оборона (+12% Обор., -10% Потери)',
                                },
                                {
                                  id: 'sp_blitzkrieg_tempo',
                                  focusId: 'mil_3',
                                  polarity: 'mixed',
                                  days: 40,
                                  en: 'Blitzkrieg Tempo (+18% March, +12% Break, -6% Def)',
                                  ru: 'Темп блицкрига (+18% Марш, +12% Прорыв, -6% Обор.)',
                                },
                                {
                                  id: 'sp_citadel_posture',
                                  focusId: 'mil_3b',
                                  polarity: 'mixed',
                                  days: 45,
                                  en: 'Citadel Posture (+18% Def, +10% ART, -8% March)',
                                  ru: 'Позиция цитадели (+18% Обор., +10% АРТ, -8% Марш)',
                                },
                                {
                                  id: 'sp_coalition_pact',
                                  focusId: 'dip_3',
                                  polarity: 'positive',
                                  days: 45,
                                  en: 'Coalition Pact (+0.8 CP/d, +8% Output)',
                                  ru: 'Хартия коалиции (+0.8 ОК/д, +8% Выпуск)',
                                },
                                {
                                  id: 'sp_brinkmanship',
                                  focusId: 'dip_3b',
                                  polarity: 'mixed',
                                  days: 40,
                                  en: 'Aggressive Brinkmanship (+12% Break, -12% MP)',
                                  ru: 'Политика на грани (+12% Прорыв, -12% Призыв)',
                                },
                                {
                                  id: 'sp_clandestine_blowback',
                                  focusId: 'spec_3b',
                                  polarity: 'mixed',
                                  days: 35,
                                  en: 'Clandestine Blowback (+12% INF, -10% Output)',
                                  ru: 'Подпольный резонанс (+12% Пех., -10% Выпуск)',
                                },
                                {
                                  id: 'sp_experimental_ordnance',
                                  focusId: 'spec_4',
                                  polarity: 'positive',
                                  days: 40,
                                  en: 'Experimental Ordnance (+16% ART, +12% Armor)',
                                  ru: 'Экспериментальный арсенал (+16% АРТ, +12% Танки)',
                                },
                                {
                                  id: 'ev_events_bundle',
                                  focusId: null,
                                  polarity: 'mixed',
                                  days: 30,
                                  en: 'Historical Events: Winterized Lines, Field Hospitals, Black-Market Risk, or Reform Congress (cures debuffs).',
                                  ru: 'Исторические события: Зимние блиндажи, Госпитали, Чёрный рынок или Съезд реформ (снимает дебаффы).',
                                },
                              ] as const
                            ).map((entry) => {
                              const node = entry.focusId
                                ? NATIONAL_FOCUSES.find((f) => f.id === entry.focusId)
                                : null;
                              const done = entry.focusId
                                ? player.completedFocuses.includes(entry.focusId)
                                : false;
                              const sourceTitle = node
                                ? lang === 'ru'
                                  ? FOCUS_TEXT_RU[node.id]?.title || node.title
                                  : node.title
                                : lang === 'ru'
                                  ? 'Случайные события кампании'
                                  : 'Campaign Historical Events';
                              return (
                                <div
                                  key={entry.id}
                                  className={`rounded border px-2 py-1.5 text-[10px] ${
                                    done
                                      ? 'border-emerald-700/50 bg-emerald-950/20'
                                      : 'border-slate-800 bg-slate-900/70'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-1.5">
                                    <span className="font-semibold text-slate-200 truncate">
                                      {node ? `${t.spiritSourceFocusPrefix} ` : `${t.spiritSourceEventPrefix} `}
                                      {sourceTitle}
                                    </span>
                                    <span className="font-mono-num text-[9.5px] text-sky-300 shrink-0">
                                      {entry.days}d
                                    </span>
                                  </div>
                                  <p className="mt-0.5 text-slate-300">
                                    {lang === 'ru' ? entry.ru : entry.en}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </section>
                </>
              );
            })()}
            {/* TAB 1: PRODUCTION & HIGH COMMAND DIRECTIVES */}
            {activeTab === 'production' && targetProv && (
              <>
                <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-800 bg-slate-950/90 p-1">
                  {(
                    [
                      { id: 'build', label: t.prodSubTabBuild },
                      { id: 'directives', label: t.prodSubTabDirectives },
                    ] as const
                  ).map((sub) => {
                    const active = prodSubTab === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => {
                          soundFx.click();
                          setProdSubTab(sub.id);
                        }}
                        className={`relative rounded-md py-1.5 px-2 text-[11px] font-semibold transition-colors whitespace-nowrap truncate cursor-pointer ${
                          active ? 'text-slate-950' : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="prod-subtab"
                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                            className="absolute inset-0 rounded-md bg-amber-400"
                          />
                        )}
                        <span className="relative z-10">{sub.label}</span>
                      </button>
                    );
                  })}
                </div>

                {prodSubTab === 'directives' ? (
                  <motion.div
                    key="prod-directives"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.16 }}
                    className="space-y-2.5"
                  >
                    <div className="rounded-lg border border-amber-700/40 bg-amber-950/15 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-amber-300">{t.directivesTitle}</p>
                        <span className="font-mono-num text-[11px] font-bold text-violet-300">
                          {Math.round(player.commandPoints)} CP
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                        {t.directivesSubtitle}
                      </p>
                    </div>

                    {(
                      [
                        {
                          id: 'emergency_conscription' as CommandDirectiveId,
                          title: t.directiveEmergencyConscription,
                          desc: t.directiveEmergencyConscriptionDesc,
                          cpCost: 30,
                          requiresQueue: false,
                        },
                        {
                          id: 'war_bonds' as CommandDirectiveId,
                          title: t.directiveWarBonds,
                          desc: t.directiveWarBondsDesc,
                          cpCost: 25,
                          requiresQueue: false,
                        },
                        {
                          id: 'training_surge' as CommandDirectiveId,
                          title: t.directiveTrainingSurge,
                          desc: t.directiveTrainingSurgeDesc,
                          cpCost: 25,
                          requiresQueue: true,
                        },
                      ] as const
                    ).map((dir) => {
                      const readyAtDay =
                        gameState.commandDecisionCooldowns?.[gameState.playerNationId]?.[dir.id] ?? -1;
                      const cooldownDaysLeft = Math.max(0, readyAtDay - gameState.day);
                      const queueBlocked = dir.requiresQueue && player.productionQueue.length === 0;
                      const canExecute =
                        cooldownDaysLeft === 0 &&
                        !queueBlocked &&
                        player.commandPoints >= dir.cpCost;

                      return (
                        <div
                          key={dir.id}
                          className="rounded-lg border border-slate-800 bg-slate-900/75 p-3 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-white">{dir.title}</p>
                              <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                                {dir.desc}
                              </p>
                            </div>
                            <span className="font-mono-num rounded border border-violet-500/40 bg-violet-950/60 px-1.5 py-0.5 text-[10px] font-bold text-violet-200 shrink-0">
                              {dir.cpCost} CP
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <span className="font-mono-num text-[10.5px] text-slate-400">
                              {cooldownDaysLeft > 0
                                ? t.directiveCooldownLabel.replace(
                                    '{days}',
                                    String(cooldownDaysLeft)
                                  )
                                : queueBlocked
                                  ? t.noActiveQueueHint
                                  : t.directiveReady}
                            </span>
                            <button
                              type="button"
                              disabled={!canExecute}
                              onClick={() => {
                                soundFx.milestone();
                                onExecuteDirective(dir.id);
                              }}
                              className={`rounded-md px-3 py-1.5 text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors ${
                                canExecute
                                  ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
                                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              {t.executeDirectiveBtn}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </motion.div>
                ) : (
                  <>
                <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="target-province-select"
                      className="text-xs font-medium text-slate-400"
                    >
                      {t.deployTarget}
                    </label>
                    <span className="font-mono-num text-[11px] text-slate-400">
                      {targetProv.factories}/6 {t.factoriesLabel} · {t.fortShort}{' '}
                      {targetProv.fortLevel}/3
                    </span>
                  </div>
                  <select
                    id="target-province-select"
                    value={targetProv.id}
                    onChange={(e) => {
                      soundFx.click();
                      onSelectTargetProvince(e.target.value);
                    }}
                    className="w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-semibold text-white focus:border-amber-500 focus:outline-none cursor-pointer"
                  >
                    {ownedProvinces.map((op) => (
                      <option key={op.id} value={op.id}>
                        {op.isCapital ? '★ ' : ''}
                        {getProvinceName(op.id, op.name, lang)} ({op.factories} FAC · {t.fortShort}{' '}
                        {op.fortLevel})
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-400">{t.deployHint}</p>
                </div>

                {/* Train Divisions */}
                <section>
                  <h3 className="mb-2.5 text-xs font-semibold tracking-wider text-slate-400">
                    {t.recruitDivisions}
                  </h3>
                  <div className="space-y-2.5">
                    {(['infantry', 'armor', 'artillery'] as UnitType[]).map((type) => {
                      const bp = UNIT_BLUEPRINTS[type];
                      const uText = lang === 'ru' ? UNIT_TEXT_RU[type] : bp;
                      const canAfford =
                        player.supplies >= bp.supplyCost && player.manpower >= bp.manpowerCost;
                      const days = Math.max(
                        3,
                        Math.round(
                          bp.trainDays *
                            Math.max(0.45, 1 + getEffectiveNationModifiers(player).trainingSpeedMod)
                        )
                      );

                      return (
                        <div
                          key={type}
                          className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-900/70 p-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-white">{uText.label}</p>
                            <p className="mt-0.5 text-[11px] text-slate-400">{uText.description}</p>
                            <p className="mt-1.5 font-mono-num text-[11px] text-slate-300">
                              {bp.supplyCost} {t.suppliesLabel} · {bp.manpowerCost} · {days} {t.days}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => {
                              soundFx.order();
                              onQueueUnit(type, targetProv.id);
                            }}
                            className={`rounded-md px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                              canAfford
                                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
                                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            {t.train}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Construct Province Buildings (2x2 Grid) */}
                {(() => {
                  const queuedForTarget = player.productionQueue.filter(
                    (o) => o.provinceId === targetProv.id
                  );
                  const qFactory = queuedForTarget.filter((o) => o.kind === 'factory').length;
                  const qFort = queuedForTarget.filter((o) => o.kind === 'fort').length;
                  const qHub = queuedForTarget.filter((o) => o.kind === 'supply_hub').length;
                  const qRadar = queuedForTarget.filter((o) => o.kind === 'radar').length;
                  const canFactory = player.supplies >= 95 && targetProv.factories + qFactory < 6;
                  const canFort = player.supplies >= 70 && targetProv.fortLevel + qFort < 3;
                  const canHub = player.supplies >= 75 && (targetProv.supplyHubLevel || 0) + qHub < 2;
                  const canRadar = player.supplies >= 65 && (targetProv.radarLevel || 0) + qRadar < 2;

                  return (
                    <section>
                      <h3 className="mb-2.5 text-xs font-semibold tracking-wider text-slate-400">
                        {t.constructIn} {targetProvName}
                      </h3>
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          disabled={!canFactory}
                          onClick={() => {
                            soundFx.order();
                            onBuildStructure('factory', targetProv.id);
                          }}
                          className={`rounded-lg border p-3 text-left transition-colors ${
                            canFactory
                              ? 'border-slate-700 bg-slate-900 hover:border-amber-500/70 cursor-pointer'
                              : 'border-slate-800/70 bg-slate-900/40 opacity-50 cursor-not-allowed'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <p className="text-xs font-semibold text-white">{t.buildFactory}</p>
                            <Factory className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                          </div>
                          <p className="mt-1 text-[11px] text-emerald-400">{t.buildFactoryEffect}</p>
                          <p className="mt-1.5 font-mono-num text-[11px] text-slate-400">
                            95 {t.suppliesLabel} · 12 {t.days} · {targetProv.factories}
                            {qFactory > 0 ? `+${qFactory}` : ''}/6
                          </p>
                        </button>

                        <button
                          type="button"
                          disabled={!canFort}
                          onClick={() => {
                            soundFx.order();
                            onBuildStructure('fort', targetProv.id);
                          }}
                          className={`rounded-lg border p-3 text-left transition-colors ${
                            canFort
                              ? 'border-slate-700 bg-slate-900 hover:border-amber-500/70 cursor-pointer'
                              : 'border-slate-800/70 bg-slate-900/40 opacity-50 cursor-not-allowed'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <p className="text-xs font-semibold text-white">{t.buildFort}</p>
                            <Shield className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                          </div>
                          <p className="mt-1 text-[11px] text-sky-400">{t.buildFortEffect}</p>
                          <p className="mt-1.5 font-mono-num text-[11px] text-slate-400">
                            70 {t.suppliesLabel} · 8 {t.days} · {targetProv.fortLevel}
                            {qFort > 0 ? `+${qFort}` : ''}/3
                          </p>
                        </button>

                        <button
                          type="button"
                          disabled={!canHub}
                          onClick={() => {
                            soundFx.order();
                            onBuildStructure('supply_hub', targetProv.id);
                          }}
                          className={`rounded-lg border p-3 text-left transition-colors ${
                            canHub
                              ? 'border-slate-700 bg-slate-900 hover:border-emerald-500/70 cursor-pointer'
                              : 'border-slate-800/70 bg-slate-900/40 opacity-50 cursor-not-allowed'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <p className="text-xs font-semibold text-white">{t.buildSupplyHub}</p>
                            <Warehouse className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          </div>
                          <p className="mt-1 text-[11px] text-emerald-300">{t.buildSupplyHubEffect}</p>
                          <p className="mt-1.5 font-mono-num text-[11px] text-slate-400">
                            75 {t.suppliesLabel} · 9 {t.days} · {targetProv.supplyHubLevel || 0}
                            {qHub > 0 ? `+${qHub}` : ''}/2
                          </p>
                        </button>

                        <button
                          type="button"
                          disabled={!canRadar}
                          onClick={() => {
                            soundFx.order();
                            onBuildStructure('radar', targetProv.id);
                          }}
                          className={`rounded-lg border p-3 text-left transition-colors ${
                            canRadar
                              ? 'border-slate-700 bg-slate-900 hover:border-violet-500/70 cursor-pointer'
                              : 'border-slate-800/70 bg-slate-900/40 opacity-50 cursor-not-allowed'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <p className="text-xs font-semibold text-white">{t.buildRadar}</p>
                            <Radio className="h-3.5 w-3.5 shrink-0 text-violet-400" />
                          </div>
                          <p className="mt-1 text-[11px] text-violet-300">{t.buildRadarEffect}</p>
                          <p className="mt-1.5 font-mono-num text-[11px] text-slate-400">
                            65 {t.suppliesLabel} · 8 {t.days} · {targetProv.radarLevel || 0}
                            {qRadar > 0 ? `+${qRadar}` : ''}/2
                          </p>
                        </button>
                      </div>
                    </section>
                  );
                })()}

                {/* Active Queue */}
                <section>
                  <h3 className="mb-2 text-xs font-semibold tracking-wider text-slate-400">
                    {t.activeQueue} ({player.productionQueue.length})
                  </h3>
                  {player.productionQueue.length === 0 ? (
                    <p className="text-xs text-slate-500">{t.noQueue}</p>
                  ) : (
                    <div className="space-y-2">
                      {player.productionQueue.map((item) => {
                        const pct = Math.round(
                          ((item.totalDays - item.daysRemaining) / item.totalDays) * 100
                        );
                        const label =
                          item.kind === 'division' && item.unitType
                            ? lang === 'ru'
                              ? UNIT_TEXT_RU[item.unitType].label
                              : UNIT_BLUEPRINTS[item.unitType].label
                            : item.kind === 'ship' && item.shipType
                              ? getShipLabel(item.shipType)
                              : item.kind === 'factory'
                                ? t.buildFactory
                                : item.kind === 'fort'
                                  ? t.buildFort
                                  : item.kind === 'supply_hub'
                                    ? t.buildSupplyHub
                                    : t.buildRadar;
                        const destName = gameState.provinces[item.provinceId]
                          ? getProvinceName(
                              item.provinceId,
                              gameState.provinces[item.provinceId].name,
                              lang
                            )
                          : '';
                        return (
                          <div
                            key={item.id}
                            className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5"
                          >
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="truncate font-medium text-white">
                                {label} → {destName}
                              </span>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-mono-num text-amber-300">
                                  {item.daysRemaining} {t.leftSuffix}
                                </span>
                                <button
                                  type="button"
                                  title={t.cancelRefund}
                                  aria-label={t.cancelRefund}
                                  onClick={() => {
                                    soundFx.click();
                                    onCancelOrder(item.id);
                                  }}
                                  className="flex h-5 w-5 items-center justify-center rounded bg-slate-800 text-slate-400 hover:bg-rose-900/70 hover:text-rose-200 cursor-pointer"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </div>
                            </div>
                            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                              <div
                                className="h-full bg-amber-500 transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
                  </>
                )}
              </>
            )}

            {/* TAB 1B: NAVAL FLOTILLA & DOCKS (3 SUB-TABS) */}
            {activeTab === 'fleet' && (() => {
              const upgrades = player.fleetUpgrades || { hull: 0, firepower: 0, transport: 0 };
              const totalFleetPower = Math.round(
                playerShips.reduce((s, sh) => s + getShipCombatPower(sh, upgrades), 0)
              );
              const myMissions = (gameState.navalMissions || []).filter(
                (m) => m.ownerId === gameState.playerNationId
              );
              const shipOrders = player.productionQueue.filter((o) => o.kind === 'ship');

              if (!activePortProv) {
                return (
                  <div className="space-y-3">
                    <div className="rounded-lg border border-cyan-800/50 bg-cyan-950/20 p-3 text-xs text-slate-300">
                      <div className="flex items-center gap-2 font-semibold text-cyan-300">
                        <Anchor className="h-4 w-4 shrink-0" />
                        <span>{t.drawerFleetTitle}</span>
                      </div>
                      <p className="mt-2 leading-relaxed text-slate-400">{t.landlockedNoPort}</p>
                    </div>
                  </div>
                );
              }

              const portShips = playerShips.filter((s) => s.provinceId === activePortProv.id);
              const portCapacity = getPortTransportCapacity(
                gameState,
                gameState.playerNationId,
                activePortProv.id
              );
              const portPower = Math.round(
                portShips.reduce((s, sh) => s + getShipCombatPower(sh, upgrades), 0)
              );
              const portName = getProvinceName(activePortProv.id, activePortProv.name, lang);

              const rebaseTargets = Object.values(gameState.provinces)
                .filter(
                  (p) =>
                    p.id !== activePortProv.id &&
                    isCoastalProvince(p.id) &&
                    (p.ownerId === gameState.playerNationId ||
                      getRelation(gameState, gameState.playerNationId, p.ownerId).status ===
                        'alliance')
                )
                .sort((a, b) => a.name.localeCompare(b.name));
              const effectiveRebaseTarget =
                rebaseTargets.find((p) => p.id === rebaseTargetId)?.id || rebaseTargets[0]?.id || '';

              const idleCoastalDivs = gameState.divisions.filter(
                (d) =>
                  d.ownerId === gameState.playerNationId &&
                  d.provinceId === activePortProv.id &&
                  !d.embarkedMissionId &&
                  !d.moveOrder
              );
              const chosenEmbarkIds = embarkManualCleared
                ? []
                : selectedEmbarkIds.length > 0
                  ? selectedEmbarkIds.filter((id) => idleCoastalDivs.some((d) => d.id === id))
                  : idleCoastalDivs.slice(0, Math.max(0, portCapacity)).map((d) => d.id);

              const navalTargets = Object.values(gameState.provinces)
                .filter((p) => {
                  if (p.id === activePortProv.id || !isCoastalProvince(p.id)) return false;
                  if (p.ownerId === gameState.playerNationId) return true;
                  const st = getRelation(gameState, gameState.playerNationId, p.ownerId).status;
                  return st === 'alliance' || st === 'war';
                })
                .sort((a, b) => {
                  const aWar =
                    a.ownerId !== gameState.playerNationId &&
                    getRelation(gameState, gameState.playerNationId, a.ownerId).status === 'war';
                  const bWar =
                    b.ownerId !== gameState.playerNationId &&
                    getRelation(gameState, gameState.playerNationId, b.ownerId).status === 'war';
                  if (aWar !== bWar) return aWar ? -1 : 1;
                  return a.name.localeCompare(b.name);
                });
              const effectiveNavalTarget =
                navalTargets.find((p) => p.id === navalTargetId)?.id || navalTargets[0]?.id || '';
              const navalTargetProv = effectiveNavalTarget
                ? gameState.provinces[effectiveNavalTarget]
                : null;
              const isNavalPickActive = navalPickSourceId === activePortProv.id;

              const estimateSailDays = (destId: string): number => {
                const dest = gameState.provinces[destId];
                if (!dest) return 3;
                const dist = Math.hypot(
                  activePortProv.center[0] - dest.center[0],
                  activePortProv.center[1] - dest.center[1]
                );
                const speedRed = Math.floor((upgrades.transport || 0) * 0.5);
                return Math.max(2, Math.min(6, Math.round(dist / 240) + 2 - speedRed));
              };

              const capPct =
                portCapacity > 0
                  ? Math.min(100, Math.round((chosenEmbarkIds.length / portCapacity) * 100))
                  : 0;

              return (
                <>
                  {/* Admiralty Summary + Active Port Selector */}
                  <div className="rounded-lg border border-cyan-800/50 bg-slate-900/90 p-2.5 space-y-2">
                    <div className="grid grid-cols-3 gap-1.5 text-center">
                      <div className="rounded border border-slate-800 bg-slate-950/75 px-1.5 py-1">
                        <p className="text-[9.5px] text-slate-400 truncate">{t.shipsCountLabel}</p>
                        <p className="font-mono-num text-sm font-bold text-cyan-300">
                          {playerShips.length}
                        </p>
                      </div>
                      <div className="rounded border border-slate-800 bg-slate-950/75 px-1.5 py-1">
                        <p className="text-[9.5px] text-slate-400 truncate">{t.fleetPowerLabel}</p>
                        <p className="font-mono-num text-sm font-bold text-white">
                          {totalFleetPower}
                        </p>
                      </div>
                      <div className="rounded border border-slate-800 bg-slate-950/75 px-1.5 py-1">
                        <p className="text-[9.5px] text-slate-400 truncate">{t.transportCapLabel}</p>
                        <p className="font-mono-num text-sm font-bold text-emerald-300">
                          {portCapacity}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[10.5px] text-slate-400">
                        <label htmlFor="fleet-port-select">{t.coastalPortTag}</label>
                        <span className="font-mono-num text-cyan-300">
                          {portShips.length} {t.shipsCountLabel.toLowerCase()} · {portPower} PWR
                        </span>
                      </div>
                      <select
                        id="fleet-port-select"
                        value={activePortProv.id}
                        onChange={(e) => {
                          soundFx.click();
                          onSelectTargetProvince(e.target.value);
                        }}
                        className="w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-semibold text-white focus:border-cyan-400 focus:outline-none cursor-pointer"
                      >
                        {ownedCoastalProvinces.map((cp) => {
                          const cnt = playerShips.filter((s) => s.provinceId === cp.id).length;
                          return (
                            <option key={cp.id} value={cp.id}>
                              ⚓ {getProvinceName(cp.id, cp.name, lang)} ({cnt} {t.shipsCountLabel})
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  </div>

                  {/* Segmented Flotilla Sub-Tabs */}
                  <div className="grid grid-cols-3 gap-1 rounded-lg border border-cyan-900/60 bg-[#081321] p-1">
                    {(
                      [
                        { id: 'operations', label: t.fleetTabOperations, badge: myMissions.length },
                        { id: 'shipyard', label: t.fleetTabShipyard, badge: shipOrders.length },
                        {
                          id: 'upgrades',
                          label: t.fleetTabUpgrades,
                          badge: upgrades.hull + upgrades.firepower + upgrades.transport,
                        },
                      ] as const
                    ).map((sub) => {
                      const active = fleetSubTab === sub.id;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => {
                            soundFx.click();
                            setFleetSubTab(sub.id);
                          }}
                          className={`relative flex items-center justify-center gap-1 rounded-md py-1.5 px-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            active ? 'text-slate-950' : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="fleet-subtab"
                              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                              className="absolute inset-0 rounded-md bg-cyan-500"
                            />
                          )}
                          <span className="relative z-10 truncate">{sub.label}</span>
                          {sub.badge > 0 && (
                            <span
                              className={`relative z-10 font-mono-num rounded px-1 text-[9.5px] ${
                                active
                                  ? 'bg-slate-950/25 text-slate-950'
                                  : 'bg-cyan-950 text-cyan-300'
                              }`}
                            >
                              {sub.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <AnimatePresence mode="wait">
                    {fleetSubTab === 'operations' && (
                      <motion.div
                        key="fleet-ops"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.14 }}
                        className="space-y-3"
                      >
                        {/* Coastal Assembly & Sea Transport */}
                        <section className="rounded-lg border border-cyan-700/45 bg-cyan-950/15 p-3 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-xs font-semibold tracking-wider text-cyan-200 flex items-center gap-1.5">
                              <Navigation className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                              <span className="truncate">{t.navalTransportTitle}</span>
                            </h3>
                            <span className="font-mono-num text-[11px] font-semibold text-cyan-300 shrink-0">
                              {chosenEmbarkIds.length}/{portCapacity}
                            </span>
                          </div>

                          {portCapacity > 0 && (
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                              <div
                                className="h-full bg-cyan-400 transition-all"
                                style={{ width: `${capPct}%` }}
                              />
                            </div>
                          )}

                          {portCapacity <= 0 ? (
                            <p className="text-[11px] leading-relaxed text-amber-300/90">
                              {t.noTransportShips}
                            </p>
                          ) : idleCoastalDivs.length === 0 ? (
                            <p className="text-[11px] leading-relaxed text-slate-400">
                              {t.noCoastalDivisions}
                            </p>
                          ) : (
                            <>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[10.5px] text-slate-400">
                                  {t.fleetCapacityLabel}: {chosenEmbarkIds.length}/{portCapacity}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      soundFx.click();
                                      setEmbarkManualCleared(false);
                                      setSelectedEmbarkIds(
                                        idleCoastalDivs
                                          .slice(0, Math.max(0, portCapacity))
                                          .map((d) => d.id)
                                      );
                                    }}
                                    className="rounded border border-cyan-600/50 bg-cyan-950/50 px-2 py-0.5 text-[10px] font-semibold text-cyan-200 hover:bg-cyan-900/60 cursor-pointer whitespace-nowrap"
                                  >
                                    {t.selectMaxCapBtn}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      soundFx.click();
                                      setEmbarkManualCleared(true);
                                      setSelectedEmbarkIds([]);
                                    }}
                                    className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                                  >
                                    {t.clearSelectionShort}
                                  </button>
                                </div>
                              </div>

                              <div className="max-h-28 space-y-1 overflow-y-auto pr-1">
                                {idleCoastalDivs.map((div) => {
                                  const checked = chosenEmbarkIds.includes(div.id);
                                  return (
                                    <button
                                      key={div.id}
                                      type="button"
                                      onClick={() => {
                                        soundFx.click();
                                        setEmbarkManualCleared(false);
                                        setSelectedEmbarkIds(() => {
                                          const base = embarkManualCleared ? [] : chosenEmbarkIds;
                                          if (base.includes(div.id)) {
                                            const next = base.filter((id) => id !== div.id);
                                            if (next.length === 0) {
                                              setEmbarkManualCleared(true);
                                            }
                                            return next;
                                          }
                                          if (base.length >= portCapacity) return base;
                                          return [...base, div.id];
                                        });
                                      }}
                                      className={`flex w-full items-center justify-between gap-2 rounded border px-2 py-1 text-left text-[11px] cursor-pointer transition-colors ${
                                        checked
                                          ? 'border-cyan-500/70 bg-cyan-950/45 text-white'
                                          : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-white'
                                      }`}
                                    >
                                      <span className="truncate font-medium">
                                        {checked ? '✓ ' : ''}
                                        {div.name}
                                      </span>
                                      <span className="font-mono-num text-[10px] text-slate-300 shrink-0">
                                        HP {Math.round(div.hp)} · ORG {Math.round(div.org)}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>

                              {navalTargets.length > 0 && (
                                <div className="space-y-2 pt-1">
                                  <select
                                    value={effectiveNavalTarget}
                                    onChange={(e) => {
                                      soundFx.click();
                                      setNavalTargetId(e.target.value);
                                    }}
                                    className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs font-semibold text-white focus:border-cyan-400 focus:outline-none cursor-pointer"
                                  >
                                    {navalTargets.map((tp) => {
                                      const isWar =
                                        tp.ownerId !== gameState.playerNationId &&
                                        getRelation(gameState, gameState.playerNationId, tp.ownerId)
                                          .status === 'war';
                                      const tag = isWar ? t.navalAssaultTag : t.navalTransferTag;
                                      return (
                                        <option key={tp.id} value={tp.id}>
                                          {getProvinceName(tp.id, tp.name, lang)} · {tag} (
                                          {estimateSailDays(tp.id)} {t.sailDaysSuffix})
                                        </option>
                                      );
                                    })}
                                  </select>

                                  <div className="flex flex-col gap-1.5">
                                    <button
                                      type="button"
                                      disabled={!navalTargetProv || chosenEmbarkIds.length === 0}
                                      onClick={() => {
                                        if (!navalTargetProv) return;
                                        soundFx.navalOrder();
                                        onLaunchNavalTransport(
                                          activePortProv.id,
                                          navalTargetProv.id,
                                          chosenEmbarkIds
                                        );
                                      }}
                                      className="flex w-full items-center justify-center gap-1.5 rounded-md bg-cyan-500 px-3 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-cyan-400 disabled:bg-slate-800 disabled:text-slate-500 whitespace-nowrap cursor-pointer"
                                    >
                                      <Ship className="h-3.5 w-3.5 shrink-0" />
                                      <span>{t.launchNavalBtn}</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        soundFx.click();
                                        if (isNavalPickActive) {
                                          onCancelPickNavalTarget();
                                        } else {
                                          onStartPickNavalTarget(activePortProv.id, chosenEmbarkIds);
                                        }
                                      }}
                                      className={`flex w-full items-center justify-center gap-1.5 rounded-md border px-3 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                                        isNavalPickActive
                                          ? 'border-amber-400 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                                          : 'border-cyan-600/60 bg-slate-900 text-cyan-200 hover:border-cyan-400'
                                      }`}
                                    >
                                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                                      <span>
                                        {isNavalPickActive ? t.cancelPickCoastBtn : t.pickCoastOnMapBtn}
                                      </span>
                                    </button>
                                  </div>
                                </div>
                              )}
                            </>
                          )}

                          {/* Active Voyages */}
                          {myMissions.length > 0 && (
                            <div className="border-t border-cyan-900/50 pt-2 space-y-1.5">
                              <p className="text-[11px] font-semibold text-cyan-200">
                                {t.activeVoyagesTitle} ({myMissions.length})
                              </p>
                              {myMissions.map((mission) => {
                                const fromP = gameState.provinces[mission.fromProvinceId];
                                const toP = gameState.provinces[mission.toProvinceId];
                                const pct = Math.min(
                                  100,
                                  Math.round((mission.progress / Math.max(1, mission.totalDays)) * 100)
                                );
                                return (
                                  <div
                                    key={mission.id}
                                    className="rounded border border-slate-800 bg-slate-950/75 p-2 text-[11px]"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="truncate font-semibold text-white">
                                        {fromP ? getProvinceName(fromP.id, fromP.name, lang) : ''} →{' '}
                                        {toP ? getProvinceName(toP.id, toP.name, lang) : ''}
                                      </span>
                                      <span className="font-mono-num text-cyan-300 shrink-0">
                                        {mission.divisionIds.length}D · {mission.progress}/
                                        {mission.totalDays}
                                        {t.dayShort}
                                      </span>
                                    </div>
                                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                                      <div
                                        className="h-full bg-cyan-400 transition-all"
                                        style={{ width: `${pct}%` }}
                                      />
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </section>

                        {/* Stationed Ships & Rebase */}
                        <section className="rounded-lg border border-slate-800 bg-slate-900/75 p-3 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-xs font-semibold tracking-wider text-slate-300">
                              {t.stationedFleetTitle}
                            </h3>
                            <span className="font-mono-num text-[11px] text-cyan-300">
                              {portName}: {portShips.length}
                            </span>
                          </div>

                          {portShips.length === 0 ? (
                            <p className="text-[11px] text-slate-500">
                              0 {t.shipsCountLabel.toLowerCase()}
                            </p>
                          ) : (
                            <>
                              <div className="grid grid-cols-2 gap-1.5">
                                {(['destroyer', 'cruiser', 'battleship', 'transport'] as ShipType[]).map(
                                  (st) => {
                                    const matching = portShips.filter((s) => s.shipType === st);
                                    if (matching.length === 0) return null;
                                    const maxHp = getShipMaxHp(st, upgrades);
                                    const avgHp = Math.round(
                                      matching.reduce((sum, s) => sum + s.hp, 0) / matching.length
                                    );
                                    const hpPct = Math.max(4, Math.min(100, Math.round((avgHp / Math.max(1, maxHp)) * 100)));
                                    return (
                                      <div
                                        key={st}
                                        className="rounded border border-slate-800 bg-slate-950/75 px-2 py-1.5 text-[11px]"
                                      >
                                        <div className="flex items-center justify-between font-semibold text-white">
                                          <span className="truncate">{getShipLabel(st)}</span>
                                          <span className="font-mono-num text-cyan-300">
                                            ×{matching.length}
                                          </span>
                                        </div>
                                        <p className="font-mono-num text-[10px] text-slate-400">
                                          HP {avgHp}/{maxHp}
                                        </p>
                                        <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-800">
                                          <div
                                            className={`h-full transition-all ${
                                              hpPct >= 65
                                                ? 'bg-emerald-400'
                                                : hpPct >= 35
                                                  ? 'bg-amber-400'
                                                  : 'bg-rose-400'
                                            }`}
                                            style={{ width: `${hpPct}%` }}
                                          />
                                        </div>
                                      </div>
                                    );
                                  }
                                )}
                              </div>

                              {rebaseTargets.length > 0 && (
                                <div className="flex items-center gap-1.5 pt-1">
                                  <select
                                    value={effectiveRebaseTarget}
                                    onChange={(e) => {
                                      soundFx.click();
                                      setRebaseTargetId(e.target.value);
                                    }}
                                    className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-[11px] font-semibold text-white focus:border-cyan-400 focus:outline-none cursor-pointer"
                                  >
                                    {rebaseTargets.map((rp) => (
                                      <option key={rp.id} value={rp.id}>
                                        ⚓ {getProvinceName(rp.id, rp.name, lang)}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    disabled={!effectiveRebaseTarget}
                                    onClick={() => {
                                      if (!effectiveRebaseTarget) return;
                                      soundFx.navalOrder();
                                      onRedeployFleet(activePortProv.id, effectiveRebaseTarget);
                                    }}
                                    className="rounded bg-slate-700 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-600 hover:text-slate-950 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                                  >
                                    {t.rebaseFleetBtn}
                                  </button>
                                </div>
                              )}
                            </>
                          )}
                        </section>
                      </motion.div>
                    )}

                    {fleetSubTab === 'shipyard' && (
                      <motion.div
                        key="fleet-yard"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.14 }}
                        className="space-y-3"
                      >
                        <section className="space-y-2">
                          <h3 className="text-xs font-semibold tracking-wider text-slate-400">
                            {t.shipyardTitle} ({portName})
                          </h3>
                          <div className="space-y-2">
                            {(['destroyer', 'cruiser', 'battleship', 'transport'] as ShipType[]).map(
                              (st) => {
                                const bp = SHIP_BLUEPRINTS[st];
                                const canAfford =
                                  player.supplies >= bp.supplyCost && player.manpower >= bp.manpowerCost;
                                return (
                                  <div
                                    key={st}
                                    className="flex items-center justify-between gap-2.5 rounded-lg border border-slate-800 bg-slate-900/75 p-2.5"
                                  >
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-1.5">
                                        <span className="font-mono-num rounded border border-cyan-700/60 bg-cyan-950/70 px-1.5 py-0.5 text-[10px] font-bold text-cyan-300">
                                          {bp.shortLabel}
                                        </span>
                                        <p className="truncate text-xs font-semibold text-white">
                                          {getShipLabel(st)}
                                        </p>
                                      </div>
                                      <p className="mt-0.5 text-[10.5px] text-slate-400">
                                        {getShipDesc(st)}
                                      </p>
                                      <p className="mt-1 font-mono-num text-[10.5px] text-slate-300">
                                        {bp.supplyCost} {t.suppliesLabel} · {bp.manpowerCost} ·{' '}
                                        {bp.buildDays} {t.days}
                                      </p>
                                    </div>
                                    <button
                                      type="button"
                                      disabled={!canAfford}
                                      onClick={() => {
                                        soundFx.navalOrder();
                                        onQueueShip(st, activePortProv.id);
                                      }}
                                      className={`rounded-md px-2.5 py-2 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                                        canAfford
                                          ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400 cursor-pointer'
                                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                      }`}
                                    >
                                      {t.buildShipBtn}
                                    </button>
                                  </div>
                                );
                              }
                            )}
                          </div>

                          {shipOrders.length > 0 && (
                            <div className="space-y-1.5 pt-1">
                              {shipOrders.map((item) => {
                                const pct = Math.round(
                                  ((item.totalDays - item.daysRemaining) / Math.max(1, item.totalDays)) *
                                    100
                                );
                                const destName = gameState.provinces[item.provinceId]
                                  ? getProvinceName(
                                      item.provinceId,
                                      gameState.provinces[item.provinceId].name,
                                      lang
                                    )
                                  : '';
                                return (
                                  <div
                                    key={item.id}
                                    className="rounded-lg border border-slate-800 bg-slate-900/60 p-2"
                                  >
                                    <div className="flex items-center justify-between gap-2 text-[11px]">
                                      <span className="truncate font-medium text-white">
                                        {item.shipType ? getShipLabel(item.shipType) : ''} → {destName}
                                      </span>
                                      <div className="flex items-center gap-1.5 shrink-0">
                                        <span className="font-mono-num text-cyan-300">
                                          {item.daysRemaining} {t.leftSuffix}
                                        </span>
                                        <button
                                          type="button"
                                          title={t.cancelRefund}
                                          aria-label={t.cancelRefund}
                                          onClick={() => {
                                            soundFx.click();
                                            onCancelOrder(item.id);
                                          }}
                                          className="flex h-5 w-5 items-center justify-center rounded bg-slate-800 text-slate-400 hover:bg-rose-900/70 hover:text-rose-200 cursor-pointer"
                                        >
                                          <X className="h-3 w-3" />
                                        </button>
                                      </div>
                                    </div>
                                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                                      <div
                                        className="h-full bg-cyan-400 transition-all"
                                        style={{ width: `${pct}%` }}
                                      />
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </section>
                      </motion.div>
                    )}

                    {fleetSubTab === 'upgrades' && (
                      <motion.div
                        key="fleet-upgrades"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.14 }}
                        className="space-y-2.5"
                      >
                        <h3 className="text-xs font-semibold tracking-wider text-slate-400">
                          {t.fleetUpgradesTitle}
                        </h3>
                        <div className="space-y-2">
                          {(
                            [
                              {
                                kind: 'hull' as FleetUpgradeKind,
                                name: t.hullUpgradeName,
                                desc: t.hullUpgradeDesc,
                              },
                              {
                                kind: 'firepower' as FleetUpgradeKind,
                                name: t.firepowerUpgradeName,
                                desc: t.firepowerUpgradeDesc,
                              },
                              {
                                kind: 'transport' as FleetUpgradeKind,
                                name: t.transportUpgradeName,
                                desc: t.transportUpgradeDesc,
                              },
                            ] as const
                          ).map((upg) => {
                            const cfg = FLEET_UPGRADE_CONFIG[upg.kind];
                            const lv = upgrades[upg.kind] || 0;
                            const isMax = lv >= cfg.maxLevel;
                            const supCost = !isMax ? cfg.supplyCostPerLevel[lv] : 0;
                            const cpCost = !isMax ? cfg.cpCostPerLevel[lv] : 0;
                            const canAfford =
                              !isMax && player.supplies >= supCost && player.commandPoints >= cpCost;

                            return (
                              <div
                                key={upg.kind}
                                className="rounded-lg border border-slate-800 bg-slate-900/75 p-3 space-y-2"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="truncate text-xs font-semibold text-white">
                                      {upg.name}
                                    </p>
                                    <p className="mt-0.5 text-[10.5px] text-slate-400">{upg.desc}</p>
                                  </div>

                                  {isMax ? (
                                    <span className="text-[11px] font-semibold text-emerald-400 whitespace-nowrap shrink-0">
                                      {t.maxLevelBadge}
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={!canAfford}
                                      onClick={() => {
                                        soundFx.milestone();
                                        onUpgradeFleet(upg.kind);
                                      }}
                                      className={`rounded-md px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                                        canAfford
                                          ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400 cursor-pointer'
                                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                      }`}
                                    >
                                      {t.upgradeBtn}
                                    </button>
                                  )}
                                </div>

                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5 flex-1">
                                    {[0, 1, 2].map((pip) => (
                                      <span
                                        key={pip}
                                        className={`h-1.5 flex-1 rounded-full ${
                                          pip < lv ? 'bg-cyan-400' : 'bg-slate-800'
                                        }`}
                                      />
                                    ))}
                                  </div>
                                  <span className="font-mono-num text-[10.5px] text-slate-300 shrink-0">
                                    {isMax
                                      ? `${lv}/${cfg.maxLevel}`
                                      : `${supCost} ${t.suppliesLabel} · ${cpCost} CP`}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </>
              );
            })()}

            {/* TAB 2: NATIONAL FOCUS & SPIRITS */}
            {activeTab === 'focus' && (
              <>
                {onOpenFocusTree && (
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.click();
                      onOpenFocusTree();
                    }}
                    className="flex w-full min-h-[42px] items-center justify-between gap-2 rounded-lg border border-violet-500/50 bg-violet-500/15 px-3 py-2 text-xs font-bold text-violet-100 hover:bg-violet-500/25 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <GitFork className="h-4 w-4 text-violet-300 shrink-0" />
                      <span className="truncate">{t.openFocusTreeBtn}</span>
                    </span>
                    <span className="font-mono-num rounded border border-violet-400/40 bg-violet-950/70 px-1.5 py-0.5 text-[10px] font-bold text-violet-200 shrink-0">
                      {player.completedFocuses.length}/{NATIONAL_FOCUSES.length}
                    </span>
                  </button>
                )}

                <section className="rounded-lg border border-slate-800 bg-slate-900/75 p-3">
                  <h3 className="text-xs font-semibold tracking-wider text-slate-400">
                    {t.activeNationalSpirits}
                  </h3>
                  <div className="mt-2 space-y-2">
                    {player.spirits.map((sp) => {
                      const overlordName = gameState.puppetOf
                        ? lang === 'ru'
                          ? NATION_TEXT_RU[gameState.puppetOf]?.name || gameState.nations[gameState.puppetOf]?.name || gameState.puppetOf
                          : gameState.nations[gameState.puppetOf]?.name || gameState.puppetOf
                        : '';
                      const spText =
                        sp.id === 'puppet_subject' && gameState.puppetOf
                          ? {
                              name: t.puppetSpiritName.replace('{nation}', overlordName),
                              effectSummary: t.puppetSpiritSummary,
                              description: t.puppetSpiritDesc,
                            }
                          : lang === 'ru' && SPIRIT_TEXT_RU[sp.id]
                            ? SPIRIT_TEXT_RU[sp.id]
                            : sp;
                      return (
                        <div key={sp.id} className="flex items-start gap-2 text-xs">
                          {sp.polarity === 'positive' ? (
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          ) : (
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                          )}
                          <div>
                            <p
                              className={
                                sp.polarity === 'positive'
                                  ? 'font-semibold text-emerald-300'
                                  : 'font-semibold text-rose-300'
                              }
                            >
                              {spText.name} ·{' '}
                              <span className="font-normal text-slate-300">
                                {spText.effectSummary}
                              </span>
                            </p>
                            <p className="text-[11px] text-slate-400">{spText.description}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {player.activeFocus && (() => {
                  const activeNode = NATIONAL_FOCUSES.find((f) => f.id === player.activeFocus?.id);
                  const activeTitle = activeNode
                    ? lang === 'ru' && FOCUS_TEXT_RU[activeNode.id]
                      ? FOCUS_TEXT_RU[activeNode.id].title
                      : activeNode.title
                    : '';
                  const pct = Math.round(
                    ((player.activeFocus.totalDays - player.activeFocus.daysRemaining) /
                      player.activeFocus.totalDays) *
                      100
                  );
                  return (
                    <section className="rounded-lg border border-violet-500/60 bg-violet-950/30 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-violet-200">{activeTitle}</p>
                          <p className="font-mono-num text-[11px] text-slate-300">
                            {player.activeFocus.daysRemaining} {t.leftSuffix}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={player.commandPoints < 20}
                          onClick={() => {
                            soundFx.order();
                            onRushFocus();
                          }}
                          className={`flex items-center gap-1 rounded px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                            player.commandPoints >= 20
                              ? 'bg-violet-500 text-white hover:bg-violet-400 cursor-pointer'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          <Zap className="h-3 w-3" />
                          {t.rushFocusBtn}
                        </button>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full bg-violet-400 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </section>
                  );
                })()}

                {(
                  [
                    {
                      branch: 'economy' as const,
                      title: t.branchEconomy,
                      icon: Factory,
                      accent: 'border-amber-600/40 from-[#1C1626] via-[#141729] to-slate-900',
                      iconColor: 'text-amber-300',
                    },
                    {
                      branch: 'military' as const,
                      title: t.branchMilitary,
                      icon: Swords,
                      accent: 'border-rose-600/40 from-[#211328] via-[#151629] to-slate-900',
                      iconColor: 'text-rose-300',
                    },
                    {
                      branch: 'diplomacy' as const,
                      title: t.branchDiplomacy,
                      icon: Handshake,
                      accent: 'border-sky-600/40 from-[#121C2E] via-[#13172B] to-slate-900',
                      iconColor: 'text-sky-300',
                    },
                    {
                      branch: 'special' as const,
                      title: t.branchSpecial,
                      icon: Flame,
                      accent: 'border-violet-600/50 from-[#211234] via-[#16152C] to-slate-900',
                      iconColor: 'text-violet-300',
                    },
                  ] as const
                ).map((group) => {
                  const nodes = NATIONAL_FOCUSES.filter((f) => f.branch === group.branch);
                  const BranchIcon = group.icon;
                  return (
                    <section key={group.branch} className="space-y-2">
                      <div
                        className={`flex h-10 w-full items-center gap-2.5 rounded-lg border bg-gradient-to-r px-3 ${group.accent}`}
                      >
                        <BranchIcon className={`h-4 w-4 shrink-0 ${group.iconColor}`} />
                        <h3 className="font-display text-base font-bold text-violet-100 truncate">
                          {group.title}
                        </h3>
                      </div>

                      <div className="relative pl-5 space-y-2">
                        <div
                          aria-hidden="true"
                          className="absolute left-[7px] top-3 bottom-3 w-px bg-violet-800/70"
                        />
                        {nodes.map((node) => {
                          const fText =
                            lang === 'ru' && FOCUS_TEXT_RU[node.id]
                              ? FOCUS_TEXT_RU[node.id]
                              : node;
                          const completed = player.completedFocuses.includes(node.id);
                          const isActive = player.activeFocus?.id === node.id;
                          const blockedByRival = isFocusBlockedByMutualExclusion(player, node);
                          const prereqMet =
                            (!node.requires || player.completedFocuses.includes(node.requires)) &&
                            (!node.requiresAny ||
                              node.requiresAny.some((req) => player.completedFocuses.includes(req)));
                          const canStart = canStartFocus(player, node);

                          return (
                            <div key={node.id} className="relative">
                              <span
                                className={`font-mono-num absolute -left-5 top-3 flex h-4 w-4 items-center justify-center rounded border text-[9.5px] font-bold ${
                                  completed
                                    ? 'border-emerald-500 bg-emerald-950 text-emerald-300'
                                    : isActive
                                      ? 'border-violet-400 bg-violet-500 text-white'
                                      : blockedByRival
                                        ? 'border-rose-700/70 bg-rose-950/60 text-rose-400'
                                        : prereqMet
                                          ? 'border-violet-600/80 bg-slate-900 text-violet-300'
                                          : 'border-slate-700 bg-slate-950 text-slate-500'
                                }`}
                              >
                                {node.tier}
                              </span>
                              <div
                                className={`rounded-lg border p-2.5 ${
                                  completed
                                    ? 'border-emerald-700/50 bg-emerald-950/25'
                                    : isActive
                                      ? 'border-violet-500/80 bg-violet-950/30'
                                      : blockedByRival
                                        ? 'border-rose-900/50 bg-slate-950/60 opacity-55'
                                        : 'border-violet-900/40 bg-[#131426]/80'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <p className="text-xs font-semibold text-white">
                                        {fText.title}
                                      </p>
                                      {node.mutuallyExclusiveWith && (
                                        <span className="rounded border border-amber-500/40 bg-amber-500/15 px-1 py-0.5 text-[9px] font-bold uppercase text-amber-300">
                                          ⇄
                                        </span>
                                      )}
                                    </div>
                                    <p className="mt-0.5 text-[11px] font-medium text-violet-300">
                                      {fText.rewardText}
                                    </p>
                                    <p className="mt-0.5 text-[11px] text-slate-400">
                                      {fText.description}
                                    </p>
                                  </div>

                                  {completed ? (
                                    <span className="text-[11px] font-semibold text-emerald-400 whitespace-nowrap shrink-0">
                                      {t.done}
                                    </span>
                                  ) : isActive && player.activeFocus ? (
                                    <span className="font-mono-num text-[11px] font-semibold text-violet-300 whitespace-nowrap shrink-0">
                                      {player.activeFocus.daysRemaining} {t.days}
                                    </span>
                                  ) : blockedByRival ? (
                                    <span className="flex items-center gap-1 text-[10.5px] font-semibold text-rose-400 whitespace-nowrap shrink-0">
                                      <Ban className="h-3 w-3" />
                                      {t.locked}
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={!canStart}
                                      onClick={() => {
                                        soundFx.order();
                                        onStartFocus(node.id);
                                      }}
                                      className={`rounded px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                                        canStart
                                          ? 'bg-violet-500 text-white hover:bg-violet-400 cursor-pointer'
                                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                      }`}
                                    >
                                      {prereqMet ? `${t.start} (${node.days}${t.dayShort})` : t.locked}
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </>
            )}

            {/* TAB 3: RESEARCH (BLUEPRINT SCIENCE LAB) */}
            {activeTab === 'research' && (
              <>
                <div className="flex items-center justify-between rounded-lg border border-sky-800/60 bg-sky-950/25 p-3 text-xs">
                  <span className="font-medium text-sky-100">{t.researchSlots}</span>
                  <span className="font-mono-num font-bold text-sky-300">
                    {player.activeTechs.length} / {maxResearchSlots}
                  </span>
                </div>

                {experimentalResearchTree && (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.click();
                        onOpenResearchTree();
                      }}
                      className="flex w-full min-h-[42px] items-center justify-between gap-2 rounded-lg border border-sky-500/45 bg-sky-500/15 px-3 py-2 text-xs font-bold text-sky-100 hover:bg-sky-500/25 transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <GitBranch className="h-4 w-4 text-sky-300 shrink-0" />
                        <span className="truncate">{t.openTechTreeBtn}</span>
                      </span>
                      <span className="rounded border border-amber-500/45 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300 shrink-0">
                        {t.experimentalBadge}
                      </span>
                    </button>

                    {(player.queuedTechs || []).length > 0 && (
                      <div className="rounded-lg border border-amber-500/35 bg-amber-950/20 p-2.5">
                        <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-amber-200">
                          <span>{t.researchQueueLabel}</span>
                          <span className="font-mono-num text-amber-300">
                            {(player.queuedTechs || []).length}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {(player.queuedTechs || []).map((qid, qIdx) => {
                            const qTech = TECH_ITEMS.find((item) => item.id === qid);
                            if (!qTech) return null;
                            const qTitle =
                              lang === 'ru' && TECH_TEXT_RU[qid] ? TECH_TEXT_RU[qid].title : qTech.title;
                            return (
                              <div
                                key={qid}
                                className="flex items-center gap-1 rounded border border-amber-500/40 bg-slate-900/90 pl-2 pr-1 py-0.5 text-[11px] text-amber-100"
                              >
                                <span className="font-mono-num font-bold text-amber-400">
                                  #{qIdx + 1}
                                </span>
                                <span className="truncate max-w-[140px]">{qTitle}</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    soundFx.click();
                                    onUnqueueResearch(qid);
                                  }}
                                  title={t.removeFromQueueBtn}
                                  className="flex h-4 w-4 items-center justify-center rounded text-slate-400 hover:bg-rose-500/20 hover:text-rose-200 cursor-pointer"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Category Filter Tabs */}
                <div className="grid grid-cols-4 gap-1 rounded-lg border border-sky-900/50 bg-[#0B1324] p-1">
                  {(
                    [
                      { id: 'all', label: t.techFilterAll, icon: Layers },
                      { id: 'combat', label: t.techFilterCombat, icon: Swords },
                      { id: 'industry', label: t.techFilterIndustry, icon: Factory },
                      { id: 'doctrine', label: t.techFilterDoctrine, icon: Compass },
                    ] as const
                  ).map((cat) => {
                    const CatIcon = cat.icon;
                    const active = techFilter === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          soundFx.click();
                          setTechFilter(cat.id);
                        }}
                        className={`relative flex items-center justify-center gap-1 rounded py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          active ? 'text-slate-950' : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="research-filter-tab"
                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                            className="absolute inset-0 rounded bg-sky-500"
                          />
                        )}
                        <CatIcon className="relative z-10 h-3 w-3 shrink-0" />
                        <span className="relative z-10 truncate">{cat.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2.5">
                  {TECH_ITEMS.filter(
                    (tech) => techFilter === 'all' || tech.category === techFilter
                  ).map((tech) => {
                    const techText =
                      lang === 'ru' && TECH_TEXT_RU[tech.id] ? TECH_TEXT_RU[tech.id] : tech;
                    const completed = player.completedTechs.includes(tech.id);
                    const active = player.activeTechs.find((tItem) => tItem.id === tech.id);
                    const queueIdx = (player.queuedTechs || []).indexOf(tech.id);
                    const isQueued = queueIdx !== -1;
                    const prereqMet =
                      !tech.requires || player.completedTechs.includes(tech.requires);
                    const prereqTech = tech.requires
                      ? TECH_ITEMS.find((tItem) => tItem.id === tech.requires)
                      : null;
                    const prereqTitle = prereqTech
                      ? lang === 'ru' && TECH_TEXT_RU[prereqTech.id]
                        ? TECH_TEXT_RU[prereqTech.id].title
                        : prereqTech.title
                      : '';
                    const canStart =
                      !completed &&
                      !active &&
                      prereqMet &&
                      player.activeTechs.length < maxResearchSlots;
                    const canQueue =
                      experimentalResearchTree &&
                      !completed &&
                      !active &&
                      !isQueued &&
                      !canStart &&
                      (player.queuedTechs || []).length < 10;

                    return (
                      <div
                        key={tech.id}
                        className={`rounded-lg border p-3 ${
                          completed
                            ? 'border-emerald-700/50 bg-emerald-950/25'
                            : active
                              ? 'border-sky-400/80 bg-sky-950/35'
                              : isQueued
                                ? 'border-amber-500/55 bg-amber-950/20'
                                : 'border-sky-900/45 bg-[#0B1324]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-mono-num rounded border border-sky-700/60 bg-sky-950/70 px-1.5 py-0.5 text-[10px] font-bold text-sky-300 whitespace-nowrap shrink-0">
                                {t.tierPrefix} {tech.tier}
                              </span>
                              <p className="text-sm font-semibold text-white">
                                {techText.title}
                              </p>
                            </div>
                            <p className="mt-1 text-xs font-medium text-cyan-300">{techText.effectText}</p>
                            {techText.debuffText && (
                              <p className="mt-0.5 text-[11px] font-medium text-rose-400">
                                {techText.debuffText}
                              </p>
                            )}
                            <p className="mt-1 text-[11px] text-slate-400">{techText.description}</p>
                            {!prereqMet && prereqTitle && (
                              <p className="mt-1 text-[11px] font-medium text-sky-300/90">
                                {t.requiresPrefix} {prereqTitle}
                              </p>
                            )}
                          </div>

                          {completed ? (
                            <span className="text-xs font-semibold text-emerald-400 whitespace-nowrap shrink-0">
                              {t.researched}
                            </span>
                          ) : active ? (
                            <div className="flex flex-col items-end gap-1.5 shrink-0">
                              <span className="font-mono-num text-xs font-semibold text-sky-300">
                                {active.daysRemaining} {t.days}
                              </span>
                              <button
                                type="button"
                                disabled={player.commandPoints < 15}
                                onClick={() => {
                                  soundFx.order();
                                  onBoostResearch(tech.id);
                                }}
                                className={`flex items-center gap-1 rounded px-2 py-1 text-[10.5px] font-semibold whitespace-nowrap ${
                                  player.commandPoints >= 15
                                    ? 'bg-sky-500 text-slate-950 hover:bg-sky-400 cursor-pointer'
                                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                }`}
                              >
                                <Zap className="h-3 w-3" />
                                {t.boostResearchBtn}
                              </button>
                            </div>
                          ) : isQueued ? (
                            <button
                              type="button"
                              onClick={() => {
                                soundFx.click();
                                onUnqueueResearch(tech.id);
                              }}
                              className="flex items-center gap-1 rounded-md border border-amber-400/50 bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-rose-500/20 hover:border-rose-400/50 hover:text-rose-200 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <span className="font-mono-num">#{queueIdx + 1}</span>
                              <X className="h-3 w-3" />
                            </button>
                          ) : canQueue ? (
                            <button
                              type="button"
                              onClick={() => {
                                soundFx.order();
                                onQueueResearch(tech.id);
                              }}
                              className="flex items-center gap-1 rounded-md border border-amber-500/45 bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <ListPlus className="h-3.5 w-3.5" />
                              <span>{t.queueTechBtn}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={!canStart}
                              onClick={() => {
                                soundFx.order();
                                onStartResearch(tech.id);
                              }}
                              className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                                canStart
                                  ? 'bg-sky-500 text-slate-950 hover:bg-sky-400 cursor-pointer'
                                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              {prereqMet ? `${t.research} (${tech.days}${t.dayShort})` : t.locked}
                            </button>
                          )}
                        </div>

                        {active && (
                          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                            <div
                              className="h-full bg-sky-400 transition-all"
                              style={{
                                width: `${Math.round(
                                  ((active.totalDays - active.daysRemaining) / active.totalDays) *
                                    100
                                )}%`,
                              }}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* TAB 4: DIPLOMACY */}
            {activeTab === 'diplomacy' && (
              <div className="space-y-3">
                <p className="text-xs text-slate-400">{t.diplomacyHint}</p>

                {(Object.keys(gameState.nations) as NationId[])
                  .filter((id) => id !== gameState.playerNationId)
                  .map((otherId) => {
                    const other = gameState.nations[otherId];
                    const otherName = lang === 'ru' ? NATION_TEXT_RU[otherId]?.name || other.name : other.name;
                    const rel = getRelation(gameState, gameState.playerNationId, otherId);
                    const otherDivs = gameState.divisions.filter((d) => d.ownerId === otherId).length;
                    const otherProvs = Object.values(gameState.provinces).filter(
                      (p) => p.ownerId === otherId
                    ).length;

                    if (other.eliminated) {
                      return (
                        <div
                          key={otherId}
                          className="flex items-center justify-between rounded-lg border border-slate-800/60 bg-slate-900/30 p-3 opacity-50"
                        >
                          <span className="text-xs font-semibold text-slate-400">{otherName}</span>
                          <span className="text-xs text-slate-500">{t.capitulated}</span>
                        </div>
                      );
                    }

                    const isSuzerain = gameState.puppetOf === otherId;
                    const isPlayerVassal = other.puppetOf === gameState.playerNationId;
                    const otherOverlordName = other.puppetOf
                      ? lang === 'ru'
                        ? NATION_TEXT_RU[other.puppetOf]?.name || gameState.nations[other.puppetOf]?.name || other.puppetOf
                        : gameState.nations[other.puppetOf]?.name || other.puppetOf
                      : '';
                    const peaceEval =
                      rel.status === 'war'
                        ? evaluatePeaceOffer(gameState, gameState.playerNationId, otherId)
                        : null;

                    return (
                      <div
                        key={otherId}
                        className={`rounded-lg border p-3 space-y-2.5 ${
                          isSuzerain
                            ? 'border-amber-500/50 bg-amber-950/15'
                            : isPlayerVassal
                              ? 'border-emerald-500/45 bg-emerald-950/15'
                              : 'border-slate-800 bg-slate-900/75'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <NationFlagBadge
                              nationId={other.id}
                              flagCode={other.flagCode}
                              name={otherName}
                              color={other.color}
                              borderColor={other.borderColor}
                              sizeClass="h-8 w-8"
                              roundedClass="rounded-md"
                              textClass="text-[11px] font-bold"
                            />
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <p className="text-sm font-semibold text-white">{otherName}</p>
                                {isSuzerain && (
                                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                                    {t.suzerainBadge}
                                  </span>
                                )}
                                {isPlayerVassal && (
                                  <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                                    {t.vassalBadge}
                                  </span>
                                )}
                                {!isPlayerVassal && other.puppetOf && (
                                  <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                                    {t.puppetStatusLabel.replace('{nation}', otherOverlordName)}
                                  </span>
                                )}
                              </div>
                              <p className="font-mono-num text-[11px] text-slate-400">
                                {otherDivs} {t.divisionsLabel} · {otherProvs} {t.provincesLabel} ·{' '}
                                {t.opinion}{' '}
                                <span
                                  className={
                                    rel.opinion >= 20
                                      ? 'text-emerald-400'
                                      : rel.opinion <= -20
                                        ? 'text-rose-400'
                                        : 'text-slate-300'
                                  }
                                >
                                  {rel.opinion > 0 ? `+${rel.opinion}` : rel.opinion}
                                </span>
                              </p>
                            </div>
                          </div>

                          <span
                            className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                              rel.status === 'war'
                                ? 'text-rose-400'
                                : rel.status === 'alliance'
                                  ? 'text-emerald-400'
                                  : rel.status === 'nap'
                                    ? 'text-sky-400'
                                    : 'text-slate-400'
                            }`}
                          >
                            {rel.status === 'war'
                              ? t.atWar
                              : rel.status === 'alliance'
                                ? isSuzerain
                                  ? t.puppetLockedWar
                                  : t.allied
                                : rel.status === 'nap'
                                  ? `${t.pact} (${rel.napDaysRemaining}${t.dayShort})`
                                  : t.peace}
                          </span>
                        </div>

                        {rel.status !== 'war' ? (
                          <div className="space-y-1.5 pt-1">
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                disabled={player.commandPoints < 10}
                                onClick={() => {
                                  soundFx.click();
                                  onDiplomacy(otherId, 'improve');
                                }}
                                className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                {t.envoyBtn}
                              </button>

                              {rel.status === 'peace' && (
                                <button
                                  type="button"
                                  disabled={player.commandPoints < 15 || rel.opinion < -20}
                                  onClick={() => {
                                    soundFx.order();
                                    onDiplomacy(otherId, 'nap');
                                  }}
                                  className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-medium text-sky-300 hover:bg-slate-700 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  <Lock className="mr-1 inline h-3 w-3" />
                                  {t.pactBtn}
                                </button>
                              )}

                              {rel.status !== 'alliance' && (
                                <button
                                  type="button"
                                  disabled={
                                    player.commandPoints < 75 ||
                                    rel.opinion < 65 ||
                                    Boolean(player.puppetOf) ||
                                    Boolean(other.puppetOf)
                                  }
                                  onClick={() => {
                                    soundFx.milestone();
                                    onDiplomacy(otherId, 'alliance');
                                  }}
                                  className="rounded border border-emerald-700/60 bg-emerald-950/50 px-2 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-900/60 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  <Shield className="mr-1 inline h-3 w-3" />
                                  {t.allyBtn}
                                </button>
                              )}

                              {rel.status === 'alliance' && !isSuzerain && !isPlayerVassal && (
                                <button
                                  type="button"
                                  disabled={player.commandPoints < 15}
                                  onClick={() => {
                                    soundFx.click();
                                    onDiplomacy(otherId, 'break_alliance');
                                  }}
                                  className="rounded border border-amber-700/70 bg-amber-950/50 px-2 py-1 text-[11px] font-medium text-amber-300 hover:bg-amber-900/60 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  <ShieldOff className="mr-1 inline h-3 w-3" />
                                  {t.breakAllianceBtn}
                                </button>
                              )}

                              {rel.status === 'peace' && (
                                <button
                                  type="button"
                                  disabled={player.commandPoints < 10}
                                  onClick={() => {
                                    soundFx.warDeclared();
                                    onDiplomacy(otherId, 'declare_war');
                                  }}
                                  className="rounded border border-rose-700/70 bg-rose-950/60 px-2 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-900/70 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  <Swords className="mr-1 inline h-3 w-3" />
                                  {t.declareWarBtn}
                                </button>
                              )}

                              {isSuzerain && (
                                <button
                                  type="button"
                                  disabled={player.commandPoints < 25}
                                  onClick={() => {
                                    soundFx.warDeclared();
                                    onDiplomacy(otherId, 'uprising');
                                  }}
                                  className="rounded border border-rose-500/80 bg-rose-900/70 px-2.5 py-1 text-[11px] font-bold text-rose-100 hover:bg-rose-800 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  <Flame className="mr-1 inline h-3 w-3 text-amber-300" />
                                  {t.uprisingBtn}
                                </button>
                              )}
                            </div>

                            {isSuzerain && (
                              <p className="text-[11px] text-amber-300/90">{t.uprisingHint}</p>
                            )}
                          </div>
                        ) : (
                          peaceEval && (
                            <div className="space-y-1.5 pt-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={player.commandPoints < 20 || !peaceEval.willing}
                                  onClick={() => {
                                    soundFx.milestone();
                                    onDiplomacy(otherId, 'propose_peace');
                                  }}
                                  className="rounded border border-emerald-700/70 bg-emerald-950/60 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-900/70 disabled:opacity-40 cursor-pointer"
                                >
                                  <ScrollText className="mr-1 inline h-3 w-3" />
                                  {t.proposePeaceBtn}
                                </button>
                              </div>
                              <p
                                className={`text-[11px] ${
                                  peaceEval.reason === 'extreme_crisis'
                                    ? 'text-amber-300'
                                    : peaceEval.willing
                                      ? 'text-emerald-300'
                                      : 'text-rose-300/90'
                                }`}
                              >
                                {peaceEval.reason === 'extreme_crisis'
                                  ? t.peaceExtremeHint
                                  : peaceEval.willing
                                    ? t.peaceWillingHint
                                    : t.peaceRefusedHint}
                              </p>
                            </div>
                          )
                        )}
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </motion.aside>
      )}
      </AnimatePresence>
    </>
  );
});
