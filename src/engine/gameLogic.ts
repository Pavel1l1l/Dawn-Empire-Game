import {
  FLEET_UPGRADE_CONFIG,
  INITIAL_DIVISIONS_SETUP,
  INITIAL_FLEETS_SETUP,
  INITIAL_NATIONS,
  INITIAL_PROVINCES,
  NATIONAL_FOCUSES,
  SHIP_BLUEPRINTS,
  TECH_ITEMS,
  TERRAIN_INFO,
  UNIT_BLUEPRINTS,
  VICTORY_VP_RATIO,
  isCoastalProvince,
} from '../data/gameData';
import { pickEligibleMiniEvent } from '../data/miniEvents';
import {
  AttackAlert,
  Battle,
  BattleEngagementRecord,
  BattlePosture,
  BattlePreview,
  CombatPhase,
  CommandDirectiveId,
  ConscriptionLaw,
  Difficulty,
  DiplomacyAction,
  DiplomaticRelation,
  Division,
  EconomyLaw,
  FleetUpgradeKind,
  FleetUpgrades,
  FocusNode,
  GameLogEvent,
  GameState,
  NationId,
  NationModifiers,
  NationalSpirit,
  NationState,
  NavalMission,
  NewsBulletin,
  PeaceEvaluation,
  Province,
  ShipType,
  ShipUnit,
  TechItem,
  UnitType,
} from '../types/game';
import {
  FOCUS_TEXT_RU,
  NATION_TEXT_RU,
  PROVINCE_NAME_RU,
  SPIRIT_TEXT_RU,
  TECH_TEXT_RU,
  UNIT_TEXT_RU,
} from '../i18n/translations';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatGameDate(dayOffset: number): string {
  const start = new Date(Date.UTC(1939, 8, 1)); // Sep 1, 1939
  start.setUTCDate(start.getUTCDate() + dayOffset);
  return `${MONTHS[start.getUTCMonth()]} ${start.getUTCDate()}, ${start.getUTCFullYear()}`;
}

export function isHumanNation(state: GameState, nationId: NationId): boolean {
  if (nationId === state.playerNationId) return true;
  return Boolean(state.humanNationIds?.includes(nationId));
}

export function getRelationKey(a: NationId, b: NationId): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export function getRelation(state: GameState, a: NationId, b: NationId): DiplomaticRelation {
  if (a === b) {
    return { status: 'alliance', opinion: 100, napDaysRemaining: 0 };
  }
  const key = getRelationKey(a, b);
  return state.diplomacy[key] || { status: 'peace', opinion: 0, napDaysRemaining: 0 };
}

export function getNationVP(state: GameState, nationId: NationId): number {
  return Object.values(state.provinces)
    .filter((p) => p.ownerId === nationId)
    .reduce((sum, p) => sum + p.victoryPoints, 0);
}

export function getNationFactories(state: GameState, nationId: NationId): number {
  return Object.values(state.provinces)
    .filter((p) => p.ownerId === nationId)
    .reduce((sum, p) => sum + p.factories, 0);
}

export interface ConscriptionLawConfig {
  id: ConscriptionLaw;
  cpCost: number;
  minWarSupport: number;
  requiresWar: boolean;
  manpowerGrowthMod: number;
  trainingSpeedMod: number;
  infantryAttack: number;
  factoryOutput: number;
}

export const CONSCRIPTION_LAWS: ConscriptionLawConfig[] = [
  {
    id: 'volunteer',
    cpCost: 20,
    minWarSupport: 0,
    requiresWar: false,
    manpowerGrowthMod: -0.15,
    trainingSpeedMod: -0.1,
    infantryAttack: 0.06,
    factoryOutput: 0.02,
  },
  {
    id: 'limited',
    cpCost: 20,
    minWarSupport: 20,
    requiresWar: false,
    manpowerGrowthMod: 0,
    trainingSpeedMod: 0,
    infantryAttack: 0,
    factoryOutput: 0,
  },
  {
    id: 'extensive',
    cpCost: 20,
    minWarSupport: 45,
    requiresWar: false,
    manpowerGrowthMod: 0.4,
    trainingSpeedMod: 0.1,
    infantryAttack: 0,
    factoryOutput: -0.02,
  },
  {
    id: 'total_levy',
    cpCost: 20,
    minWarSupport: 65,
    requiresWar: true,
    manpowerGrowthMod: 0.85,
    trainingSpeedMod: 0.2,
    infantryAttack: 0,
    factoryOutput: -0.08,
  },
];

export interface EconomyLawConfig {
  id: EconomyLaw;
  cpCost: number;
  minWarSupport: number;
  requiresWar: boolean;
  factoryOutput: number;
  trainingSpeedMod: number;
  manpowerGrowthMod: number;
  commandPointsDaily: number;
}

export const ECONOMY_LAWS: EconomyLawConfig[] = [
  {
    id: 'civilian',
    cpCost: 20,
    minWarSupport: 0,
    requiresWar: false,
    factoryOutput: -0.15,
    trainingSpeedMod: 0.08,
    manpowerGrowthMod: 0,
    commandPointsDaily: 0.4,
  },
  {
    id: 'early_mob',
    cpCost: 20,
    minWarSupport: 25,
    requiresWar: false,
    factoryOutput: 0,
    trainingSpeedMod: 0,
    manpowerGrowthMod: 0,
    commandPointsDaily: 0,
  },
  {
    id: 'war_economy',
    cpCost: 20,
    minWarSupport: 50,
    requiresWar: false,
    factoryOutput: 0.22,
    trainingSpeedMod: -0.15,
    manpowerGrowthMod: 0,
    commandPointsDaily: 0,
  },
  {
    id: 'total_war',
    cpCost: 20,
    minWarSupport: 70,
    requiresWar: true,
    factoryOutput: 0.38,
    trainingSpeedMod: -0.25,
    manpowerGrowthMod: -0.12,
    commandPointsDaily: 0,
  },
];

export interface BattlePostureConfig {
  id: BattlePosture;
  cpCost: number;
  maxEntrench: number;
  maxPlanning: number;
  planningDailyGain: number;
  defenseBonus: number;
  breakthroughBonus: number;
  marchSpeedMod: number;
  aiAttackThreshold: number;
}

export const BATTLE_POSTURES: BattlePostureConfig[] = [
  {
    id: 'cautious',
    cpCost: 5,
    maxEntrench: 25,
    maxPlanning: 25,
    planningDailyGain: 4,
    defenseBonus: 0.1,
    breakthroughBonus: -0.04,
    marchSpeedMod: -0.06,
    aiAttackThreshold: 65,
  },
  {
    id: 'balanced',
    cpCost: 5,
    maxEntrench: 20,
    maxPlanning: 20,
    planningDailyGain: 3,
    defenseBonus: 0,
    breakthroughBonus: 0,
    marchSpeedMod: 0,
    aiAttackThreshold: 58,
  },
  {
    id: 'spearhead',
    cpCost: 5,
    maxEntrench: 15,
    maxPlanning: 15,
    planningDailyGain: 2,
    defenseBonus: -0.08,
    breakthroughBonus: 0.12,
    marchSpeedMod: 0.15,
    aiAttackThreshold: 50,
  },
];

export function getConscriptionLaw(nation: NationState): ConscriptionLaw {
  return nation.conscriptionLaw ?? 'limited';
}

export function getEconomyLaw(nation: NationState): EconomyLaw {
  return nation.economyLaw ?? 'early_mob';
}

export function getBattlePosture(nation: NationState): BattlePosture {
  return nation.battlePosture ?? 'balanced';
}

export function getWarSupport(nation: NationState): number {
  return Math.max(0, Math.min(100, Math.round(nation.warSupport ?? 55)));
}

export function getBattlePostureConfig(nation: NationState): BattlePostureConfig {
  const id = getBattlePosture(nation);
  return BATTLE_POSTURES.find((p) => p.id === id) || BATTLE_POSTURES[1];
}

export function isNationAtWar(state: GameState, nationId: NationId): boolean {
  for (const otherId of Object.keys(state.nations) as NationId[]) {
    if (otherId === nationId || state.nations[otherId].eliminated) continue;
    if (getRelation(state, nationId, otherId).status === 'war') return true;
  }
  return false;
}

export function getEffectiveNationModifiers(nation: NationState): NationModifiers {
  const conCfg =
    CONSCRIPTION_LAWS.find((c) => c.id === getConscriptionLaw(nation)) || CONSCRIPTION_LAWS[1];
  const ecoCfg =
    ECONOMY_LAWS.find((e) => e.id === getEconomyLaw(nation)) || ECONOMY_LAWS[1];
  const posCfg = getBattlePostureConfig(nation);
  const ws = getWarSupport(nation);
  const wsDefense = ws >= 70 ? 0.08 : ws < 30 ? -0.08 : 0;
  const wsCp = ws >= 65 ? 0.5 : 0;

  let spiritInf = 0;
  let spiritArmor = 0;
  let spiritArty = 0;
  let spiritDef = 0;
  let spiritFac = 0;
  let spiritMp = 0;
  let spiritTrain = 0;
  let spiritCas = 0;
  let spiritComb = 0;
  let spiritMarch = 0;
  let spiritCross = 0;
  let spiritBrk = 0;
  let spiritCp = 0;

  for (const sp of nation.spirits || []) {
    const d = sp.modifierDeltas;
    if (!d) continue;
    spiritInf += d.infantryAttack || 0;
    spiritArmor += d.armorAttack || 0;
    spiritArty += d.artillerySupport || 0;
    spiritDef += d.defenseBonus || 0;
    spiritFac += d.factoryOutput || 0;
    spiritMp += d.manpowerGrowthMod || 0;
    spiritTrain += d.trainingSpeedMod || 0;
    spiritCas += d.casualtyReduction || 0;
    spiritComb += d.combinedArmsBonus || 0;
    spiritMarch += d.marchSpeedMod || 0;
    spiritCross += d.crossingPenaltyReduction || 0;
    spiritBrk += d.breakthroughBonus || 0;
    spiritCp += d.commandPointsDaily || 0;
  }

  return {
    ...nation.modifiers,
    infantryAttack: nation.modifiers.infantryAttack + conCfg.infantryAttack + spiritInf,
    armorAttack: nation.modifiers.armorAttack + spiritArmor,
    artillerySupport: nation.modifiers.artillerySupport + spiritArty,
    defenseBonus: nation.modifiers.defenseBonus + posCfg.defenseBonus + wsDefense + spiritDef,
    factoryOutput:
      nation.modifiers.factoryOutput + conCfg.factoryOutput + ecoCfg.factoryOutput + spiritFac,
    manpowerGrowthMod:
      nation.modifiers.manpowerGrowthMod +
      conCfg.manpowerGrowthMod +
      ecoCfg.manpowerGrowthMod +
      spiritMp,
    trainingSpeedMod:
      nation.modifiers.trainingSpeedMod +
      conCfg.trainingSpeedMod +
      ecoCfg.trainingSpeedMod +
      spiritTrain,
    casualtyReduction: nation.modifiers.casualtyReduction + spiritCas,
    combinedArmsBonus: nation.modifiers.combinedArmsBonus + spiritComb,
    marchSpeedMod: (nation.modifiers.marchSpeedMod || 0) + posCfg.marchSpeedMod + spiritMarch,
    crossingPenaltyReduction: (nation.modifiers.crossingPenaltyReduction || 0) + spiritCross,
    breakthroughBonus:
      (nation.modifiers.breakthroughBonus || 0) + posCfg.breakthroughBonus + spiritBrk,
    commandPointsDaily:
      (nation.modifiers.commandPointsDaily || 0) + ecoCfg.commandPointsDaily + wsCp + spiritCp,
  };
}

function compensateRemovedInitialSpirit(nation: NationState, spiritId: string): void {
  if (spiritId === 'ger_encircled') {
    nation.modifiers.manpowerGrowthMod += 0.15;
  } else if (spiritId === 'fra_disjointed') {
    nation.modifiers.trainingSpeedMod -= 0.2;
    nation.modifiers.infantryAttack += 0.1;
  } else if (spiritId === 'uk_manpower') {
    nation.modifiers.manpowerGrowthMod += 0.2;
  } else if (spiritId === 'ussr_purge') {
    nation.modifiers.infantryAttack += 0.15;
    nation.modifiers.defenseBonus += 0.1;
  } else if (spiritId === 'pol_two_front') {
    nation.modifiers.trainingSpeedMod -= 0.15;
  } else if (spiritId === 'bnx_narrow') {
    nation.modifiers.manpowerGrowthMod += 0.15;
  } else if (spiritId === 'ita_logistics') {
    nation.modifiers.factoryOutput += 0.1;
  } else if (spiritId === 'yug_divided') {
    nation.modifiers.trainingSpeedMod -= 0.15;
  } else if (spiritId === 'esp_recovery') {
    nation.modifiers.factoryOutput += 0.15;
    nation.modifiers.trainingSpeedMod -= 0.15;
  } else if (spiritId === 'nor_spread') {
    nation.modifiers.manpowerGrowthMod += 0.15;
  } else if (spiritId === 'dan_patchwork') {
    nation.modifiers.trainingSpeedMod -= 0.15;
  } else if (spiritId === 'tur_agrarian') {
    nation.modifiers.factoryOutput += 0.15;
  } else if (spiritId === 'alg_industry') {
    nation.modifiers.factoryOutput += 0.15;
  } else if (spiritId === 'afu_desert') {
    nation.modifiers.trainingSpeedMod -= 0.15;
  } else if (spiritId === 'asp_staff') {
    nation.modifiers.infantryAttack += 0.1;
    nation.modifiers.trainingSpeedMod -= 0.15;
  } else if (spiritId === 'mor_trade_crossroads') {
    nation.modifiers.factoryOutput += 0.12;
  } else if (spiritId === 'por_atlantic_trade') {
    nation.modifiers.trainingSpeedMod -= 0.15;
  } else if (spiritId === 'gre_aegean_debt') {
    nation.modifiers.factoryOutput += 0.12;
  } else if (spiritId === 'fin_small_pop') {
    nation.modifiers.manpowerGrowthMod += 0.2;
  }
}

function grantNationSpiritInPlace(
  nation: NationState,
  spiritInput: Omit<NationalSpirit, 'startedDay' | 'expiresDay'>,
  currentDay: number,
  durationDays?: number
): NationalSpirit {
  const spirit: NationalSpirit = {
    ...spiritInput,
    modifierDeltas: spiritInput.modifierDeltas ? { ...spiritInput.modifierDeltas } : undefined,
    startedDay: currentDay,
    expiresDay: durationDays && durationDays > 0 ? currentDay + durationDays : undefined,
  };
  nation.spirits = [...(nation.spirits || []).filter((s) => s.id !== spirit.id), spirit];
  return spirit;
}

export function getDailyIncome(
  state: GameState,
  nationId: NationId
): { supplies: number; manpower: number; commandPoints: number } {
  const nation = state.nations[nationId];
  const effMods = getEffectiveNationModifiers(nation);
  const ownedProvinces = Object.values(state.provinces).filter((p) => p.ownerId === nationId);
  const factories = ownedProvinces.reduce((sum, p) => sum + p.factories, 0);
  const supplyHubs = ownedProvinces.reduce((sum, p) => sum + (p.supplyHubLevel || 0), 0);
  const radarLevels = ownedProvinces.reduce((sum, p) => sum + (p.radarLevel || 0), 0);
  const baseSupplies = 6 + factories * 3.2 + supplyHubs * 1.5;
  const supplies = Math.round(baseSupplies * Math.max(0.35, 1 + effMods.factoryOutput));
  const baseManpower = ownedProvinces.reduce((sum, p) => sum + (p.isCapital ? 40 : 18), 0);
  const manpower = Math.max(
    10,
    Math.round(baseManpower * Math.max(0.35, 1 + effMods.manpowerGrowthMod))
  );
  const commandPoints =
    Math.round((1 + (effMods.commandPointsDaily || 0) + Math.min(2, Math.floor(radarLevels / 2))) * 10) /
    10;
  return { supplies, manpower, commandPoints };
}

let uidCounter = 1;
function nextId(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${uidCounter}_${Math.random().toString(36).slice(2, 6)}`;
}

function getRuNationName(state: GameState, id: NationId): string {
  return NATION_TEXT_RU[id]?.name || state.nations[id].name;
}

function getRuProvinceName(prov: Province): string {
  return PROVINCE_NAME_RU[prov.id] || prov.name;
}

function pushNews(
  newsFeed: NewsBulletin[],
  day: number,
  en: string,
  ru: string,
  tone: NewsBulletin['tone']
): void {
  if (newsFeed.slice(0, 4).some((item) => item.en === en)) {
    return;
  }
  newsFeed.unshift({
    id: nextId('news'),
    day,
    en,
    ru,
    tone,
  });
  if (newsFeed.length > 25) {
    newsFeed.length = 25;
  }
}

function pushAttackAlert(
  alerts: AttackAlert[],
  notifiedWarAttackers: NationId[],
  day: number,
  attackerNationId: NationId,
  kind: AttackAlert['kind'],
  provinceId?: string,
  overlordNationId?: NationId,
  targetNationId?: NationId
): void {
  const effectiveTarget = targetNationId || overlordNationId;
  if (kind === 'puppet_rebellion') {
    const filteredIdx = alerts.findIndex(
      (a) =>
        a.attackerNationId === attackerNationId &&
        a.kind === 'puppet_rebellion' &&
        (a.overlordNationId || a.targetNationId) === effectiveTarget
    );
    if (filteredIdx !== -1) return;
    alerts.unshift({
      id: nextId('atk'),
      day,
      attackerNationId,
      provinceId,
      overlordNationId,
      targetNationId: effectiveTarget,
      kind,
    });
    if (alerts.length > 10) {
      alerts.length = 10;
    }
    return;
  }

  const dedupeKey = effectiveTarget ? `${attackerNationId}->${effectiveTarget}` : attackerNationId;
  if (!effectiveTarget && notifiedWarAttackers.includes(attackerNationId)) return;
  if (!effectiveTarget) {
    notifiedWarAttackers.push(attackerNationId);
  }
  if (
    alerts.some(
      (a) =>
        a.attackerNationId === attackerNationId &&
        (a.targetNationId || a.overlordNationId) === effectiveTarget &&
        a.kind !== 'puppet_rebellion'
    )
  ) {
    return;
  }
  if (effectiveTarget && notifiedWarAttackers.includes(dedupeKey as NationId)) {
    return;
  }
  if (effectiveTarget) {
    notifiedWarAttackers.push(dedupeKey as NationId);
  }
  alerts.unshift({
    id: nextId('atk'),
    day,
    attackerNationId,
    provinceId,
    overlordNationId,
    targetNationId: effectiveTarget,
    kind,
  });
  if (alerts.length > 12) {
    alerts.length = 12;
  }
}

export function dismissAttackAlert(
  state: GameState,
  alertId?: string,
  actingNationId?: NationId
): GameState {
  if (state.attackAlerts.length === 0) return state;
  const targetId = actingNationId || state.playerNationId;
  const belongsToNation = (a: AttackAlert): boolean => {
    const recipient = a.kind === 'puppet_rebellion' ? a.overlordNationId : (a.targetNationId ?? state.playerNationId);
    return recipient === targetId || (!recipient && targetId === state.playerNationId);
  };
  return {
    ...state,
    attackAlerts: alertId
      ? state.attackAlerts.filter((a) => !(a.id === alertId && (!actingNationId || belongsToNation(a))))
      : state.attackAlerts.filter((a) => !belongsToNation(a)),
  };
}

export function createInitialGameState(
  playerNationId: NationId,
  difficulty: Difficulty,
  learningEnabled = true
): GameState {
  uidCounter = 1;
  const provinces: Record<string, Province> = {};
  for (const p of INITIAL_PROVINCES) {
    provinces[p.id] = {
      ...p,
      supplyHubLevel: p.supplyHubLevel ?? 0,
      radarLevel: p.radarLevel ?? 0,
      neighbors: [...p.neighbors],
      seaCrossings: [...p.seaCrossings],
    };
  }

  const nations = {} as Record<NationId, NationState>;
  const posturePool: Array<'aggressive' | 'balanced' | 'diplomatic'> = [
    'aggressive',
    'balanced',
    'diplomatic',
  ];
  for (const key of Object.keys(INITIAL_NATIONS) as NationId[]) {
    const base = INITIAL_NATIONS[key];
    const diffSupplyMult =
      key === playerNationId
        ? difficulty === 'recruit'
          ? 1.25
          : difficulty === 'marshal'
            ? 0.85
            : 1
        : difficulty === 'marshal'
          ? 1.2
          : difficulty === 'recruit'
            ? 0.85
            : 1;

    const postureRoll = Math.random();
    const aiPosture: NationState['aiPosture'] =
      postureRoll < 0.36
        ? 'aggressive'
        : postureRoll < 0.76
          ? 'balanced'
          : posturePool[2];

    nations[key] = {
      ...base,
      spirits: base.spirits.map((s) => ({ ...s })),
      modifiers: {
        marchSpeedMod: 0,
        crossingPenaltyReduction: 0,
        breakthroughBonus: 0,
        commandPointsDaily: 0,
        ...base.modifiers,
      },
      manpower: Math.round(base.manpower * diffSupplyMult),
      supplies: Math.round(base.supplies * diffSupplyMult),
      stability: Math.max(0, Math.min(100, base.stability ?? 70)),
      warSupport: Math.max(25, Math.min(90, base.warSupport ?? (key === 'germany' || key === 'ussr' || key === 'italy' ? 62 : 52))),
      conscriptionLaw: base.conscriptionLaw ?? 'limited',
      economyLaw: base.economyLaw ?? 'early_mob',
      battlePosture: base.battlePosture ?? 'balanced',
      puppetOf: null,
      lastStandRollDone: false,
      completedFocuses: [],
      activeFocus: null,
      completedTechs: [],
      activeTechs: [],
      queuedTechs: [],
      productionQueue: [],
      fleetUpgrades: { hull: 0, firepower: 0, transport: 0 },
      eliminated: false,
      aiPosture,
    };
  }

  const divisions: Division[] = [];
  const divisionCounts: Record<string, number> = {};
  for (const item of INITIAL_DIVISIONS_SETUP) {
    for (let i = 0; i < item.count; i++) {
      const k = `${item.nationId}_${item.type}`;
      divisionCounts[k] = (divisionCounts[k] || 0) + 1;
      const bp = UNIT_BLUEPRINTS[item.type];
      divisions.push({
        id: nextId('div'),
        name: `${divisionCounts[k]}. ${nations[item.nationId].adjective} ${bp.shortLabel}`,
        ownerId: item.nationId,
        provinceId: item.provinceId,
        type: item.type,
        hp: 100,
        org: 100,
        entrenched: 10,
        planningBonus: 0,
        moveOrder: null,
        embarkedMissionId: null,
      });
    }
  }

  const ships: ShipUnit[] = [];
  const shipCounts: Record<string, number> = {};
  for (const item of INITIAL_FLEETS_SETUP) {
    for (let i = 0; i < item.count; i++) {
      const k = `${item.nationId}_${item.shipType}`;
      shipCounts[k] = (shipCounts[k] || 0) + 1;
      const bp = SHIP_BLUEPRINTS[item.shipType];
      ships.push({
        id: nextId('ship'),
        name: `${shipCounts[k]}. ${nations[item.nationId].adjective} ${bp.shortLabel}`,
        ownerId: item.nationId,
        provinceId: item.provinceId,
        shipType: item.shipType,
        hp: bp.maxHp,
      });
    }
  }

  const diplomacy: Record<string, DiplomaticRelation> = {};
  const nationIds = Object.keys(nations) as NationId[];
  for (let i = 0; i < nationIds.length; i++) {
    for (let j = i + 1; j < nationIds.length; j++) {
      const a = nationIds[i];
      const b = nationIds[j];
      const key = getRelationKey(a, b);
      let status: DiplomaticRelation['status'] = 'peace';
      let opinion = 0;

      if ((a === 'france' && b === 'uk') || (a === 'uk' && b === 'france')) {
        status = 'alliance';
        opinion = 75;
      } else if (
        (a === 'germany' && b === 'france') ||
        (a === 'france' && b === 'germany') ||
        (a === 'germany' && b === 'poland') ||
        (a === 'poland' && b === 'germany')
      ) {
        opinion = -45;
      } else if (
        (a === 'germany' && b === 'ussr') ||
        (a === 'ussr' && b === 'germany')
      ) {
        status = 'nap';
        opinion = -10;
      } else if (
        (a === 'uk' && b === 'poland') ||
        (a === 'poland' && b === 'uk') ||
        (a === 'france' && b === 'poland') ||
        (a === 'poland' && b === 'france')
      ) {
        opinion = 40;
      } else if (
        (a === 'germany' && b === 'italy') ||
        (a === 'italy' && b === 'germany')
      ) {
        opinion = 45;
      } else if (
        (a === 'italy' && b === 'yugoslavia') ||
        (a === 'yugoslavia' && b === 'italy')
      ) {
        opinion = -30;
      } else if (
        (a === 'balkans' && b === 'yugoslavia') ||
        (a === 'yugoslavia' && b === 'balkans')
      ) {
        opinion = -15;
      } else if (
        (a === 'uk' && b === 'yugoslavia') ||
        (a === 'yugoslavia' && b === 'uk') ||
        (a === 'france' && b === 'yugoslavia') ||
        (a === 'yugoslavia' && b === 'france')
      ) {
        opinion = 25;
      } else if (
        (a === 'nordic' && b === 'ussr') ||
        (a === 'ussr' && b === 'nordic')
      ) {
        opinion = -25;
      } else if (
        (a === 'nordic' && b === 'uk') ||
        (a === 'uk' && b === 'nordic')
      ) {
        opinion = 25;
      } else if (
        (a === 'spain' && b === 'italy') ||
        (a === 'italy' && b === 'spain')
      ) {
        opinion = 25;
      } else if (
        (a === 'spain' && b === 'france') ||
        (a === 'france' && b === 'spain')
      ) {
        opinion = -20;
      } else if (
        (a === 'balkans' && b === 'germany') ||
        (a === 'germany' && b === 'balkans')
      ) {
        opinion = 20;
      } else if (
        (a === 'turkey' && b === 'uk') ||
        (a === 'uk' && b === 'turkey')
      ) {
        opinion = 20;
      } else if (
        (a === 'turkey' && b === 'germany') ||
        (a === 'germany' && b === 'turkey')
      ) {
        opinion = 15;
      } else if (
        (a === 'turkey' && b === 'ussr') ||
        (a === 'ussr' && b === 'turkey') ||
        (a === 'turkey' && b === 'balkans') ||
        (a === 'balkans' && b === 'turkey')
      ) {
        opinion = -15;
      } else if (
        (a === 'turkey' && b === 'italy') ||
        (a === 'italy' && b === 'turkey')
      ) {
        opinion = -25;
      } else if (
        (a === 'algeria' && b === 'african_union') ||
        (a === 'african_union' && b === 'algeria')
      ) {
        opinion = 25;
      } else if (
        (a === 'algeria' && b === 'france') ||
        (a === 'france' && b === 'algeria')
      ) {
        opinion = -20;
      } else if (
        (a === 'algeria' && b === 'spain') ||
        (a === 'spain' && b === 'algeria')
      ) {
        opinion = -10;
      } else if (
        (a === 'african_union' && b === 'italy') ||
        (a === 'italy' && b === 'african_union')
      ) {
        opinion = -25;
      } else if (
        (a === 'african_union' && b === 'uk') ||
        (a === 'uk' && b === 'african_union') ||
        (a === 'african_union' && b === 'asian_pact') ||
        (a === 'asian_pact' && b === 'african_union')
      ) {
        opinion = 15;
      } else if (
        (a === 'asian_pact' && b === 'turkey') ||
        (a === 'turkey' && b === 'asian_pact')
      ) {
        opinion = -20;
      } else if (
        (a === 'asian_pact' && b === 'ussr') ||
        (a === 'ussr' && b === 'asian_pact')
      ) {
        opinion = -15;
      } else if (
        (a === 'asian_pact' && b === 'uk') ||
        (a === 'uk' && b === 'asian_pact')
      ) {
        opinion = 15;
      } else if (
        (a === 'morocco' && b === 'algeria') ||
        (a === 'algeria' && b === 'morocco')
      ) {
        opinion = 20;
      } else if (
        (a === 'morocco' && b === 'african_union') ||
        (a === 'african_union' && b === 'morocco')
      ) {
        opinion = 15;
      } else if (
        (a === 'morocco' && b === 'spain') ||
        (a === 'spain' && b === 'morocco') ||
        (a === 'morocco' && b === 'france') ||
        (a === 'france' && b === 'morocco')
      ) {
        opinion = -15;
      } else if (
        (a === 'portugal' && b === 'uk') ||
        (a === 'uk' && b === 'portugal')
      ) {
        opinion = 35;
      } else if (
        (a === 'portugal' && b === 'spain') ||
        (a === 'spain' && b === 'portugal')
      ) {
        opinion = -10;
      } else if (
        (a === 'greece' && b === 'uk') ||
        (a === 'uk' && b === 'greece')
      ) {
        opinion = 25;
      } else if (
        (a === 'greece' && b === 'yugoslavia') ||
        (a === 'yugoslavia' && b === 'greece')
      ) {
        opinion = 20;
      } else if (
        (a === 'greece' && b === 'balkans') ||
        (a === 'balkans' && b === 'greece')
      ) {
        opinion = 10;
      } else if (
        (a === 'greece' && b === 'italy') ||
        (a === 'italy' && b === 'greece')
      ) {
        opinion = -20;
      } else if (
        (a === 'greece' && b === 'turkey') ||
        (a === 'turkey' && b === 'greece')
      ) {
        opinion = -15;
      } else if (
        (a === 'finland' && b === 'nordic') ||
        (a === 'nordic' && b === 'finland')
      ) {
        opinion = 45;
      } else if (
        (a === 'finland' && b === 'ussr') ||
        (a === 'ussr' && b === 'finland')
      ) {
        opinion = -35;
      } else if (
        (a === 'finland' && b === 'germany') ||
        (a === 'germany' && b === 'finland')
      ) {
        opinion = 15;
      }

      // Per-campaign diplomatic variance so every match starts with fresh nuance
      const jitter = Math.round((Math.random() - 0.5) * 12);
      const finalOpinion = Math.max(-90, Math.min(90, opinion + jitter));

      diplomacy[key] = {
        status,
        opinion: status === 'alliance' ? Math.max(55, finalOpinion) : finalOpinion,
        napDaysRemaining: status === 'nap' ? 22 + Math.floor(Math.random() * 24) : 0,
      };
    }
  }

  const totalMapVP = INITIAL_PROVINCES.reduce((s, p) => s + p.victoryPoints, 0);
  const victoryTargetVP = Math.round(totalMapVP * VICTORY_VP_RATIO);

  return {
    screen: 'PLAYING',
    playerNationId,
    difficulty,
    day: 0,
    paused: true, // Start paused so player can inspect the theater & pick first focus!
    speed: 1,
    worldTension: 25,
    autoFrontline: false,
    victoryTargetVP,
    puppetOf: null,
    puppetOffer: null,
    subjugationOffer: null,
    diplomaticOffer: null,
    diplomaticOffersByNation: {},
    subjugationOffersByNation: {},
    puppetOffersByNation: {},
    miniEventsByNation: {},
    lastPausedByName: null,
    declinedOfferCooldowns: {},
    activeMiniEvent: null,
    triggeredMiniEventIds: [],
    lastMiniEventDay: 0,
    lastStandRollDone: false,
    defeatedByNationId: null,
    campaignFlags: {
      wasPuppet: false,
      rebelledFromOverlord: false,
      hadAlliance: playerNationId === 'france' || playerNationId === 'uk',
    },
    provinces,
    nations,
    divisions,
    ships,
    navalMissions: [],
    battles: [],
    battleHistory: [],
    commandDecisionCooldowns: {},
    diplomacy,
    logs: [
      {
        id: nextId('log'),
        day: 0,
        dateLabel: formatGameDate(0),
        text: `Campaign begun as ${nations[playerNationId].name}. Press Space or Play when ready.`,
        ruText: `Кампания за страну ${NATION_TEXT_RU[playerNationId]?.name || nations[playerNationId].name} началась. Нажмите Пробел или Пуск, когда будете готовы.`,
        tone: 'info',
      },
    ],
    newsFeed: [
      {
        id: nextId('news'),
        day: 0,
        en: `Tensions rise across Europe as ${nations[playerNationId].name} mobilizes its high command.`,
        ru: `Напряжённость в Европе растёт: ${NATION_TEXT_RU[playerNationId]?.name || nations[playerNationId].name} приводит армию в готовность.`,
        tone: 'info',
      },
    ],
    attackAlerts: [],
    notifiedWarAttackers: [],
    stats: {
      battlesWon: 0,
      battlesLost: 0,
      provincesCaptured: 0,
      provincesLost: 0,
      divisionsTrained: 0,
    },
    onboarding: {
      pickedFocus: false,
      startedResearch: false,
      trainedDivision: false,
      orderedMove: false,
      checkedFleet: false,
      checkedDiplomacy: false,
      dismissed: !learningEnabled,
    },
  };
}

function applyPuppetTreatyInPlace(
  state: GameState,
  puppetId: NationId,
  overlordId: NationId
): void {
  const puppet = state.nations[puppetId];
  const overlord = state.nations[overlordId];
  if (!puppet || !overlord || overlord.eliminated || puppet.eliminated || puppetId === overlordId) {
    return;
  }

  state.diplomacy[getRelationKey(puppetId, overlordId)] = {
    status: 'alliance',
    opinion: 65,
    napDaysRemaining: 0,
  };

  const prevOverlordId = puppet.puppetOf;
  const peacePartners: NationId[] = [];
  for (const otherId of Object.keys(state.nations) as NationId[]) {
    if (otherId === puppetId || otherId === overlordId || state.nations[otherId].eliminated) continue;
    const key = getRelationKey(puppetId, otherId);
    const cur = state.diplomacy[key] || { status: 'peace', opinion: 0, napDaysRemaining: 0 };
    const overlordRel = getRelation(state, overlordId, otherId);
    if (cur.status === 'war' && overlordRel.status !== 'war') {
      state.diplomacy[key] = { status: 'peace', opinion: -10, napDaysRemaining: 0 };
      peacePartners.push(otherId);
    } else if (overlordRel.status === 'war' && cur.status !== 'war') {
      state.diplomacy[key] = {
        status: 'war',
        opinion: Math.min(cur.opinion, -45),
        napDaysRemaining: 0,
      };
    } else if (prevOverlordId && otherId === prevOverlordId && cur.status === 'alliance') {
      state.diplomacy[key] = { status: 'peace', opinion: 0, napDaysRemaining: 0 };
      peacePartners.push(otherId);
    }
  }

  // If the new puppet held any puppets of its own, liberate them so chains stay flat
  for (const subId of Object.keys(state.nations) as NationId[]) {
    const sub = state.nations[subId];
    if (sub && !sub.eliminated && sub.puppetOf === puppetId) {
      const hadSubSpirit = sub.spirits.some((s) => s.id === 'puppet_subject');
      sub.spirits = sub.spirits.filter((s) => s.id !== 'puppet_subject');
      if (hadSubSpirit) {
        sub.modifiers.factoryOutput += 0.25;
        sub.modifiers.defenseBonus -= 0.15;
      }
      sub.puppetOf = null;
      if (subId === state.playerNationId) {
        state.puppetOf = null;
        state.puppetOffer = null;
      }
    }
  }

  const puppetProvs = Object.values(state.provinces).filter((p) => p.ownerId === puppetId);

  state.battles = state.battles.filter((b) => {
    const involvesPuppet = b.attackerNationId === puppetId || b.defenderNationId === puppetId;
    if (!involvesPuppet) return true;
    const key = getRelationKey(b.attackerNationId, b.defenderNationId);
    return state.diplomacy[key]?.status === 'war';
  });

  state.divisions = state.divisions.map((div) => {
    if (!div.moveOrder) return div;
    const target = state.provinces[div.moveOrder.targetProvinceId];
    if (!target) return { ...div, moveOrder: null };
    const touchesPuppet = div.ownerId === puppetId || target.ownerId === puppetId;
    if (!touchesPuppet) return div;
    const rel = state.diplomacy[getRelationKey(div.ownerId, target.ownerId)]?.status;
    if (target.ownerId !== div.ownerId && rel !== 'war' && rel !== 'alliance') {
      return { ...div, moveOrder: null };
    }
    return div;
  });

  for (const partnerId of peacePartners) {
    state.divisions = evacuateForeignDivisions(
      state.provinces,
      state.nations,
      state.divisions,
      puppetId,
      partnerId
    );
  }

  if (puppetProvs.length > 0 && !state.divisions.some((d) => d.ownerId === puppetId)) {
    state.divisions.push({
      id: nextId('div'),
      name: `${puppet.adjective} Garrison INF`,
      ownerId: puppetId,
      provinceId: puppetProvs[0].id,
      type: 'infantry',
      hp: 100,
      org: 85,
      entrenched: 10,
      moveOrder: null,
    });
  }

  const puppetSpirit = {
    id: 'puppet_subject',
    name: `Puppet of ${overlord.name}`,
    polarity: 'negative' as const,
    effectSummary: '-25% Factory Output · +15% Defense',
    description: `Subordinate ally of ${overlord.name}, paying industrial tribute in exchange for survival.`,
  };

  const alreadyHadSpirit = puppet.spirits.some((s) => s.id === 'puppet_subject');
  puppet.spirits = [...puppet.spirits.filter((s) => s.id !== 'puppet_subject'), puppetSpirit];
  if (!alreadyHadSpirit) {
    puppet.modifiers.factoryOutput -= 0.25;
    puppet.modifiers.defenseBonus += 0.15;
  }
  puppet.puppetOf = overlordId;

  if (isHumanNation(state, puppetId)) {
    if (puppetId === state.playerNationId) {
      state.puppetOf = overlordId;
      state.puppetOffer = null;
      if (!state.multiplayerMode) {
        state.paused = true;
      }
      state.campaignFlags = {
        ...(state.campaignFlags || {}),
        wasPuppet: true,
      };
    }
    if (state.puppetOffersByNation?.[puppetId]) {
      const nextMap = { ...state.puppetOffersByNation };
      delete nextMap[puppetId];
      state.puppetOffersByNation = nextMap;
    }
    state.attackAlerts = state.attackAlerts.filter((a) => {
      const recipient = a.targetNationId ?? state.playerNationId;
      if (recipient !== puppetId) return true;
      return state.diplomacy[getRelationKey(puppetId, a.attackerNationId)]?.status === 'war';
    });
    state.notifiedWarAttackers = state.notifiedWarAttackers.filter((nid) => {
      const raw = String(nid);
      if (raw.includes('->')) {
        const [atk, tgt] = raw.split('->') as [NationId, NationId];
        if (tgt !== puppetId) return true;
        return state.diplomacy[getRelationKey(puppetId, atk)]?.status === 'war';
      }
      if (puppetId === state.playerNationId) {
        return state.diplomacy[getRelationKey(puppetId, nid)]?.status === 'war';
      }
      return true;
    });
  }
  if (isHumanNation(state, overlordId)) {
    state.attackAlerts = state.attackAlerts.filter(
      (a) => !(a.attackerNationId === puppetId && (a.targetNationId ?? state.playerNationId) === overlordId)
    );
  }

  pushNews(
    state.newsFeed,
    state.day,
    `${puppet.name} avoids total collapse by becoming a puppet state of ${overlord.name}!`,
    `${getRuNationName(state, puppetId)} избежала полного краха, став марионеткой страны ${getRuNationName(state, overlordId)}!`,
    'warning'
  );

  if (isHumanNation(state, puppetId) || isHumanNation(state, overlordId)) {
    state.logs.unshift({
      id: nextId('log'),
      day: state.day,
      dateLabel: formatGameDate(state.day),
      text: `${puppet.name} signed a puppet treaty with ${overlord.name}.`,
      ruText: `${getRuNationName(state, puppetId)} подписала договор о вассалитете со страной ${getRuNationName(state, overlordId)}.`,
      tone: isHumanNation(state, puppetId) ? 'warning' : 'victory',
    });
    state.logs = state.logs.slice(0, 30);
  }
}

export function acceptPuppetOffer(state: GameState, actingNationId?: NationId): GameState {
  const playerId = actingNationId || state.playerNationId;
  const offer =
    state.puppetOffersByNation?.[playerId] ??
    (playerId === state.playerNationId ? state.puppetOffer : null);
  if (!offer || state.nations[playerId]?.puppetOf || state.screen !== 'PLAYING') {
    return state;
  }

  const overlordId = offer.overlordNationId;
  const overlord = state.nations[overlordId];
  const player = state.nations[playerId];
  if (!overlord || overlord.eliminated || !player) {
    const nextMap = { ...(state.puppetOffersByNation || {}) };
    delete nextMap[playerId];
    return {
      ...state,
      puppetOffersByNation: nextMap,
      puppetOffer: playerId === state.playerNationId ? null : state.puppetOffer,
    };
  }

  const nextState: GameState = {
    ...state,
    nations: Object.fromEntries(
      Object.entries(state.nations).map(([k, v]) => [
        k,
        {
          ...v,
          spirits: v.spirits.map((s) => ({ ...s })),
          modifiers: { ...v.modifiers },
          fleetUpgrades: { ...(v.fleetUpgrades || { hull: 0, firepower: 0, transport: 0 }) },
        },
      ])
    ) as Record<NationId, NationState>,
    diplomacy: { ...state.diplomacy },
    battles: [...state.battles],
    divisions: state.divisions.map((d) => ({ ...d, moveOrder: d.moveOrder ? { ...d.moveOrder } : null })),
    ships: (state.ships || []).map((s) => ({ ...s })),
    navalMissions: (state.navalMissions || []).map((m) => ({ ...m, divisionIds: [...m.divisionIds] })),
    newsFeed: [...state.newsFeed],
    logs: [...state.logs],
    attackAlerts: [...state.attackAlerts],
    notifiedWarAttackers: [...state.notifiedWarAttackers],
  };

  applyPuppetTreatyInPlace(nextState, playerId, overlordId);
  return nextState;
}

export function dismissPuppetOffer(state: GameState, actingNationId?: NationId): GameState {
  const playerId = actingNationId || state.playerNationId;
  const offer =
    state.puppetOffersByNation?.[playerId] ??
    (playerId === state.playerNationId ? state.puppetOffer : null);
  if (!offer) return state;
  const nextMap = { ...(state.puppetOffersByNation || {}) };
  delete nextMap[playerId];
  return {
    ...state,
    puppetOffersByNation: nextMap,
    puppetOffer: playerId === state.playerNationId ? null : state.puppetOffer,
  };
}

export function resolveSubjugationOffer(
  state: GameState,
  choice: 'puppet' | 'annex',
  actingNationId?: NationId
): GameState {
  const playerId = actingNationId || state.playerNationId;
  const offer =
    state.subjugationOffersByNation?.[playerId] ??
    (playerId === state.playerNationId ? state.subjugationOffer : null);
  if (!offer || state.screen !== 'PLAYING') return state;
  const { targetNationId, capturedProvinceId, source } = offer;
  const target = state.nations[targetNationId];
  const player = state.nations[playerId];
  const nextSubMap = { ...(state.subjugationOffersByNation || {}) };
  delete nextSubMap[playerId];
  if (!target || !player || targetNationId === playerId) {
    return {
      ...state,
      subjugationOffersByNation: nextSubMap,
      subjugationOffer: playerId === state.playerNationId ? null : state.subjugationOffer,
      paused: state.multiplayerMode ? state.paused : false,
    };
  }

  const nextState: GameState = {
    ...state,
    provinces: Object.fromEntries(
      Object.entries(state.provinces).map(([k, v]) => [k, { ...v }])
    ),
    nations: Object.fromEntries(
      Object.entries(state.nations).map(([k, v]) => [
        k,
        {
          ...v,
          spirits: v.spirits.map((s) => ({ ...s })),
          modifiers: { ...v.modifiers },
          completedFocuses: [...v.completedFocuses],
          activeFocus: v.activeFocus ? { ...v.activeFocus } : null,
          completedTechs: [...v.completedTechs],
          activeTechs: v.activeTechs.map((t) => ({ ...t })),
          queuedTechs: [...(v.queuedTechs || [])],
          productionQueue: v.productionQueue.map((p) => ({ ...p })),
          fleetUpgrades: { ...(v.fleetUpgrades || { hull: 0, firepower: 0, transport: 0 }) },
        },
      ])
    ) as Record<NationId, NationState>,
    diplomacy: { ...state.diplomacy },
    battles: [...state.battles],
    divisions: state.divisions.map((d) => ({
      ...d,
      moveOrder: d.moveOrder ? { ...d.moveOrder } : null,
    })),
    ships: (state.ships || []).map((s) => ({ ...s })),
    navalMissions: (state.navalMissions || []).map((m) => ({ ...m, divisionIds: [...m.divisionIds] })),
    newsFeed: [...state.newsFeed],
    logs: [...state.logs],
    attackAlerts: [...state.attackAlerts],
    notifiedWarAttackers: [...state.notifiedWarAttackers],
    stats: { ...state.stats },
  };

  const nextTarget = nextState.nations[targetNationId];
  const nextPlayer = nextState.nations[playerId];

  if (choice === 'puppet') {
    const currentlyOwned = Object.values(nextState.provinces).filter(
      (p) => p.ownerId === targetNationId
    );
    if (currentlyOwned.length === 0 || source === 'capitulation') {
      const restoreId =
        (nextState.provinces[capturedProvinceId] &&
          capturedProvinceId !== nextPlayer.capitalProvinceId &&
          capturedProvinceId) ||
        Object.values(nextState.provinces).find(
          (p) => p.initialOwnerId === targetNationId && p.id !== nextPlayer.capitalProvinceId
        )?.id ||
        Object.values(nextState.provinces).find(
          (p) => p.ownerId === playerId && !p.isCapital && p.id !== nextPlayer.capitalProvinceId
        )?.id;

      if (restoreId && nextState.provinces[restoreId]) {
        nextState.provinces[restoreId].ownerId = targetNationId;
        nextState.provinces[restoreId].isCapital = true;
        nextTarget.capitalProvinceId = restoreId;
      }
    }
    nextTarget.eliminated = false;
    nextTarget.lastStandRollDone = true;
    applyPuppetTreatyInPlace(nextState, targetNationId, playerId);
    nextState.subjugationOffersByNation = nextSubMap;
    if (playerId === state.playerNationId) {
      nextState.subjugationOffer = null;
    }
    if (!state.multiplayerMode) {
      nextState.paused = false;
    }
    return nextState;
  }

  // choice === 'annex' ("take the Country as a part of it")
  let annexedCount = 0;
  const annexedProvIds = new Set<string>();
  for (const prov of Object.values(nextState.provinces)) {
    const ownedByTarget = prov.ownerId === targetNationId;
    const capturedByPlayerVassal =
      source === 'capitulation' &&
      prov.id === capturedProvinceId &&
      prov.ownerId !== playerId &&
      nextState.nations[prov.ownerId]?.puppetOf === playerId;
    if (ownedByTarget || capturedByPlayerVassal) {
      prov.ownerId = playerId;
      prov.isCapital = false;
      annexedCount += 1;
      annexedProvIds.add(prov.id);
    }
  }

  nextTarget.eliminated = true;
  nextTarget.puppetOf = null;
  nextTarget.activeFocus = null;
  nextTarget.activeTechs = [];
  nextTarget.queuedTechs = [];
  nextTarget.productionQueue = [];

  // Liberate any sub-puppets of annexed country
  for (const subId of Object.keys(nextState.nations) as NationId[]) {
    if (subId === targetNationId) continue;
    const sub = nextState.nations[subId];
    if (!sub || sub.eliminated || sub.puppetOf !== targetNationId) continue;
    const hadSpirit = sub.spirits.some((s) => s.id === 'puppet_subject');
    sub.spirits = sub.spirits.filter((s) => s.id !== 'puppet_subject');
    if (hadSpirit) {
      sub.modifiers.factoryOutput += 0.25;
      sub.modifiers.defenseBonus -= 0.15;
    }
    sub.puppetOf = null;
  }

  nextState.divisions = nextState.divisions
    .filter((d) => d.ownerId !== targetNationId)
    .map((d) =>
      d.moveOrder &&
      annexedProvIds.has(d.moveOrder.targetProvinceId) &&
      (d.ownerId === playerId || getRelation(nextState, d.ownerId, playerId).status !== 'war')
        ? { ...d, moveOrder: null }
        : d
    );
  nextState.ships = (nextState.ships || [])
    .filter((s) => s.ownerId !== targetNationId)
    .map((s) => (annexedProvIds.has(s.provinceId) ? s : s));
  nextState.navalMissions = (nextState.navalMissions || []).filter(
    (m) => m.ownerId !== targetNationId
  );
  nextState.battles = nextState.battles.filter(
    (b) => b.attackerNationId !== targetNationId && b.defenderNationId !== targetNationId
  );
  nextState.attackAlerts = nextState.attackAlerts.filter(
    (a) => a.attackerNationId !== targetNationId
  );
  nextState.notifiedWarAttackers = nextState.notifiedWarAttackers.filter(
    (nid) => nid !== targetNationId
  );
  if (nextState.diplomaticOffer?.fromNationId === targetNationId) {
    nextState.diplomaticOffer = null;
  }

  if (annexedCount > 0) {
    if (playerId === state.playerNationId) {
      nextState.stats.provincesCaptured += annexedCount;
    }
    nextPlayer.supplies = Math.min(2500, nextPlayer.supplies + annexedCount * 45);
    nextPlayer.manpower = Math.min(50000, nextPlayer.manpower + annexedCount * 350);
  }

  nextState.logs.unshift({
    id: nextId('log'),
    day: nextState.day,
    dateLabel: formatGameDate(nextState.day),
    text: `${nextTarget.name} has been fully annexed into ${nextPlayer.name}!`,
    ruText: `${getRuNationName(nextState, targetNationId)} полностью вошла в состав страны ${getRuNationName(nextState, playerId)}!`,
    tone: 'victory',
  });
  pushNews(
    nextState.newsFeed,
    nextState.day,
    `${nextPlayer.name} formally annexes ${nextTarget.name}!`,
    `${getRuNationName(nextState, playerId)} полностью присоединяет страну ${getRuNationName(nextState, targetNationId)}!`,
    'victory'
  );

  nextState.subjugationOffersByNation = nextSubMap;
  if (playerId === state.playerNationId) {
    nextState.subjugationOffer = null;
  }
  nextState.logs = nextState.logs.slice(0, 30);

  const playerVP = getNationVP(nextState, playerId);
  if (playerVP >= nextState.victoryTargetVP) {
    nextState.screen = 'VICTORY';
    nextState.winnerNationId = playerId;
    nextState.paused = true;
    nextState.puppetOffer = null;
    nextState.puppetOffersByNation = {};
  } else if (!state.multiplayerMode) {
    nextState.paused = false;
  }

  return nextState;
}

export function acceptDiplomaticOffer(state: GameState, actingNationId?: NationId): GameState {
  const playerId = actingNationId || state.playerNationId;
  const offer = state.diplomaticOffersByNation?.[playerId] ?? (playerId === state.playerNationId ? state.diplomaticOffer : null);
  if (!offer || state.screen !== 'PLAYING') return state;
  const { fromNationId, kind } = offer;
  const fromNation = state.nations[fromNationId];
  const playerNation = state.nations[playerId];
  const clearOfferFields = () => {
    const nextMap = { ...(state.diplomaticOffersByNation || {}) };
    delete nextMap[playerId];
    return {
      diplomaticOffersByNation: nextMap,
      diplomaticOffer: playerId === state.playerNationId ? null : state.diplomaticOffer,
      paused: state.multiplayerMode ? state.paused : false,
    };
  };

  if (!fromNation || fromNation.eliminated || !playerNation) {
    return {
      ...state,
      ...clearOfferFields(),
    };
  }

  const key = getRelationKey(fromNationId, playerId);
  const rel = { ...getRelation(state, fromNationId, playerId) };
  if (rel.status === 'war' || (kind === 'alliance' && rel.status === 'alliance')) {
    return {
      ...state,
      ...clearOfferFields(),
    };
  }

  const cpCost = kind === 'alliance' ? 75 : 15;
  const nextFromNation: NationState = {
    ...fromNation,
    commandPoints: Math.max(0, fromNation.commandPoints - cpCost),
  };

  if (kind === 'alliance') {
    rel.status = 'alliance';
    rel.opinion = Math.min(100, rel.opinion + 20);
  } else {
    rel.status = 'nap';
    rel.napDaysRemaining = 40;
  }

  const newsFeed = [...state.newsFeed];
  const enText =
    kind === 'alliance'
      ? `${fromNation.name} and ${playerNation.name} formed a Military Alliance!`
      : `${fromNation.name} and ${playerNation.name} signed a 40-day Non-Aggression Pact.`;
  const ruText =
    kind === 'alliance'
      ? `${getRuNationName(state, fromNationId)} и ${getRuNationName(state, playerId)} заключили военный союз!`
      : `${getRuNationName(state, fromNationId)} и ${getRuNationName(state, playerId)} подписали пакт о ненападении на 40 дней.`;
  const tone = kind === 'alliance' ? ('victory' as const) : ('info' as const);

  pushNews(newsFeed, state.day, enText, ruText, tone);

  return {
    ...state,
    ...clearOfferFields(),
    campaignFlags:
      kind === 'alliance' && (playerId === state.playerNationId || fromNationId === state.playerNationId)
        ? { ...(state.campaignFlags || {}), hadAlliance: true }
        : state.campaignFlags,
    nations: {
      ...state.nations,
      [fromNationId]: nextFromNation,
    },
    diplomacy: {
      ...state.diplomacy,
      [key]: rel,
    },
    newsFeed,
    logs: [
      {
        id: nextId('log'),
        day: state.day,
        dateLabel: formatGameDate(state.day),
        text: enText,
        ruText,
        tone,
      },
      ...state.logs,
    ].slice(0, 30),
  };
}

export function declineDiplomaticOffer(state: GameState, actingNationId?: NationId): GameState {
  const playerId = actingNationId || state.playerNationId;
  const offer = state.diplomaticOffersByNation?.[playerId] ?? (playerId === state.playerNationId ? state.diplomaticOffer : null);
  if (!offer) return state;
  const { fromNationId, kind } = offer;
  const fromNation = state.nations[fromNationId];
  const key = getRelationKey(fromNationId, playerId);
  const rel = { ...getRelation(state, fromNationId, playerId) };
  rel.opinion = Math.max(-100, rel.opinion - 8);

  const nextMap = { ...(state.diplomaticOffersByNation || {}) };
  delete nextMap[playerId];

  const enKind = kind === 'alliance' ? 'Alliance' : 'Non-Aggression Pact';
  const ruKind = kind === 'alliance' ? 'военном союзе' : 'пакте о ненападении';
  const fromName = fromNation ? fromNation.name : fromNationId;
  const ruFromName = getRuNationName(state, fromNationId);

  return {
    ...state,
    paused: state.multiplayerMode ? state.paused : false,
    diplomaticOffersByNation: nextMap,
    diplomaticOffer: playerId === state.playerNationId ? null : state.diplomaticOffer,
    declinedOfferCooldowns: {
      ...(state.declinedOfferCooldowns || {}),
      [fromNationId]: state.day + 30,
    },
    diplomacy: {
      ...state.diplomacy,
      [key]: rel,
    },
    logs: [
      {
        id: nextId('log'),
        day: state.day,
        dateLabel: formatGameDate(state.day),
        text: `Declined ${enKind} proposal from ${fromName}.`,
        ruText: `Вы отклонили предложение о ${ruKind} от страны ${ruFromName}.`,
        tone: 'info' as const,
      },
      ...state.logs,
    ].slice(0, 30),
  };
}

export function resolveMiniEvent(
  state: GameState,
  optionId: string,
  actingNationId?: NationId
): GameState {
  const playerId = actingNationId || state.playerNationId;
  const evt =
    state.miniEventsByNation?.[playerId] ??
    (playerId === state.playerNationId ? state.activeMiniEvent : null);
  if (!evt || state.screen !== 'PLAYING') return state;
  const nextEventsMap = { ...(state.miniEventsByNation || {}) };
  delete nextEventsMap[playerId];
  const option = evt.options.find((o) => o.id === optionId);
  if (!option) {
    return {
      ...state,
      miniEventsByNation: nextEventsMap,
      activeMiniEvent: playerId === state.playerNationId ? null : state.activeMiniEvent,
      paused: state.multiplayerMode ? state.paused : false,
    };
  }

  const player = state.nations[playerId];
  const nextModifiers = { ...player.modifiers };

  if (option.modifierDeltas) {
    for (const [k, delta] of Object.entries(option.modifierDeltas)) {
      if (typeof delta !== 'number') continue;
      const key = k as keyof typeof option.modifierDeltas;
      nextModifiers[key] = Number((((nextModifiers[key] as number) || 0) + delta).toFixed(3));
    }
  }

  const nextPlayer: NationState = {
    ...player,
    spirits: (player.spirits || []).map((s) => ({
      ...s,
      modifierDeltas: s.modifierDeltas ? { ...s.modifierDeltas } : undefined,
    })),
    supplies: Math.max(0, Math.round(player.supplies + (option.suppliesDelta || 0))),
    manpower: Math.max(0, Math.round(player.manpower + (option.manpowerDelta || 0))),
    commandPoints: Math.max(0, Math.min(200, Math.round(player.commandPoints + (option.cpDelta || 0)))),
    stability: Math.max(
      0,
      Math.min(100, Math.round((player.stability ?? 70) + (option.stabilityDelta || 0)))
    ),
    modifiers: nextModifiers,
  };

  if (option.removeSpiritIds && option.removeSpiritIds.length > 0) {
    const removeSet = new Set(option.removeSpiritIds);
    nextPlayer.spirits = nextPlayer.spirits.filter((sp) => {
      if (removeSet.has(sp.id)) {
        compensateRemovedInitialSpirit(nextPlayer, sp.id);
        return false;
      }
      return true;
    });
  }

  if (option.grantSpirit) {
    grantNationSpiritInPlace(
      nextPlayer,
      {
        ...option.grantSpirit,
        source: option.grantSpirit.source || 'event',
        sourceLabel: option.grantSpirit.sourceLabel || evt.title,
      },
      state.day,
      option.grantSpirit.durationDays
    );
  }

  let nextProvinces = state.provinces;
  const ownedProvs = Object.values(state.provinces).filter((p) => p.ownerId === playerId);
  if (option.buildBonus && ownedProvs.length > 0) {
    const kind = option.buildBonus.kind;
    let targetProv: Province | undefined;

    if (kind === 'fort') {
      targetProv =
        ownedProvs.find(
          (p) =>
            p.fortLevel < 3 &&
            p.neighbors.some((nid) => {
              const adj = state.provinces[nid];
              return adj && adj.ownerId !== playerId && getRelation(state, playerId, adj.ownerId).opinion < 0;
            })
        ) ||
        ownedProvs.find((p) => p.id === player.capitalProvinceId && p.fortLevel < 3) ||
        ownedProvs.find((p) => p.fortLevel < 3);
      if (targetProv) {
        nextProvinces = {
          ...state.provinces,
          [targetProv.id]: { ...targetProv, fortLevel: Math.min(3, targetProv.fortLevel + 1) },
        };
      }
    } else if (kind === 'factory') {
      targetProv =
        ownedProvs.find((p) => p.id === player.capitalProvinceId && p.factories < 6) ||
        [...ownedProvs]
          .filter((p) => p.factories < 6)
          .sort((a, b) => b.victoryPoints - a.victoryPoints)[0];
      if (targetProv) {
        nextProvinces = {
          ...state.provinces,
          [targetProv.id]: { ...targetProv, factories: Math.min(6, targetProv.factories + 1) },
        };
      }
    } else if (kind === 'radar') {
      targetProv =
        ownedProvs.find((p) => p.id === player.capitalProvinceId && (p.radarLevel || 0) < 2) ||
        ownedProvs.find((p) => (p.radarLevel || 0) < 2);
      if (targetProv) {
        nextProvinces = {
          ...state.provinces,
          [targetProv.id]: {
            ...targetProv,
            radarLevel: Math.min(2, (targetProv.radarLevel || 0) + 1),
          },
        };
      }
    } else if (kind === 'supply_hub') {
      targetProv =
        ownedProvs.find((p) => p.id === player.capitalProvinceId && (p.supplyHubLevel || 0) < 2) ||
        ownedProvs.find((p) => (p.supplyHubLevel || 0) < 2);
      if (targetProv) {
        nextProvinces = {
          ...state.provinces,
          [targetProv.id]: {
            ...targetProv,
            supplyHubLevel: Math.min(2, (targetProv.supplyHubLevel || 0) + 1),
          },
        };
      }
    }
  }

  let nextDivisions = state.divisions;
  if (option.spawnInfantry && ownedProvs.length > 0) {
    const spawnProv =
      ownedProvs.find((p) => p.id === player.capitalProvinceId) || ownedProvs[0];
    nextDivisions = [
      ...state.divisions,
      {
        id: nextId('div'),
        name: `${player.adjective} Reserve INF`,
        ownerId: playerId,
        provinceId: spawnProv.id,
        type: 'infantry',
        hp: 100,
        org: 95,
        entrenched: 5,
        moveOrder: null,
      },
    ];
  }

  let nextDiplomacy = state.diplomacy;
  if (option.targetNationId && option.opinionDelta) {
    const key = getRelationKey(playerId, option.targetNationId);
    const rel = { ...getRelation(state, playerId, option.targetNationId) };
    rel.opinion = Math.max(-100, Math.min(100, rel.opinion + option.opinionDelta));
    nextDiplomacy = { ...state.diplomacy, [key]: rel };
  }

  const nextTriggered = state.triggeredMiniEventIds.includes(evt.templateId)
    ? state.triggeredMiniEventIds
    : [...state.triggeredMiniEventIds, evt.templateId];

  const logTone =
    option.tone === 'emerald'
      ? ('victory' as const)
      : option.tone === 'rose'
        ? ('warning' as const)
        : ('info' as const);

  const nextMiniEventsMap = { ...(state.miniEventsByNation || {}) };
  delete nextMiniEventsMap[playerId];

  return {
    ...state,
    paused: state.multiplayerMode ? state.paused : false,
    miniEventsByNation: nextMiniEventsMap,
    activeMiniEvent: playerId === state.playerNationId ? null : state.activeMiniEvent,
    triggeredMiniEventIds: nextTriggered,
    worldTension: Math.max(0, Math.min(100, state.worldTension + (option.worldTensionDelta || 0))),
    nations: {
      ...state.nations,
      [playerId]: nextPlayer,
    },
    provinces: nextProvinces,
    divisions: nextDivisions,
    diplomacy: nextDiplomacy,
    logs: [
      {
        id: nextId('log'),
        day: state.day,
        dateLabel: formatGameDate(state.day),
        text: `${evt.title}: ${option.label} (${option.effectSummary})`,
        ruText: `${evt.ruTitle}: ${option.ruLabel} (${option.ruEffectSummary})`,
        tone: logTone,
      },
      ...state.logs,
    ].slice(0, 30),
  };
}

function computeTacticalPhase(
  progress: number,
  momentum: number,
  originCount: number,
  daysActive: number
): CombatPhase {
  if (originCount >= 3 && progress >= 60) return 'encirclement';
  if (progress >= 72 || (progress >= 60 && momentum >= 8)) return 'breakthrough';
  if (progress <= 28 || momentum <= -9) return 'counterattack';
  if (daysActive <= 1 && progress >= 42 && progress <= 58 && Math.abs(momentum) < 6) {
    return 'probe';
  }
  if (progress < 46) return 'hold';
  return 'assault';
}

function recordBattleEngagement(
  state: GameState,
  entry: Omit<BattleEngagementRecord, 'id'>
): void {
  if (!Array.isArray(state.battleHistory)) {
    state.battleHistory = [];
  }
  state.battleHistory.unshift({
    id: nextId('eng'),
    ...entry,
  });
  if (state.battleHistory.length > 80) {
    state.battleHistory.length = 80;
  }
}

function computeAttackForce(
  state: GameState,
  attackingDivisions: Division[],
  nationId: NationId,
  originProvinceIds: string[],
  targetProvince: Province
): { power: number; modifiers: string[] } {
  const nation = state.nations[nationId];
  const effMods = getEffectiveNationModifiers(nation);
  const modifiers: string[] = [];
  if (attackingDivisions.length === 0) return { power: 0, modifiers };

  const hasInf = attackingDivisions.some((d) => d.type === 'infantry');
  const hasArmor = attackingDivisions.some((d) => d.type === 'armor');
  const hasArty = attackingDivisions.some((d) => d.type === 'artillery');

  let total = 0;
  let armorCount = 0;
  let planningSum = 0;

  for (const div of attackingDivisions) {
    const bp = UNIT_BLUEPRINTS[div.type];
    const readiness = (div.hp / 100) * (0.45 + 0.55 * (div.org / 100));
    let divPower = bp.attack * readiness;
    if (div.type === 'infantry') divPower *= Math.max(0.4, 1 + effMods.infantryAttack);
    if (div.type === 'armor') {
      divPower *= Math.max(0.35, 1 + effMods.armorAttack + bp.breakthrough);
      armorCount += 1;
    }
    if (div.type === 'artillery') divPower *= Math.max(0.4, 1 + effMods.artillerySupport);
    total += divPower;
    planningSum += Math.max(0, Math.min(25, div.planningBonus || 0));
  }

  const avgPlanning = planningSum / attackingDivisions.length;
  if (avgPlanning >= 3) {
    total *= 1 + avgPlanning / 100;
    modifiers.push(`Battleplan +${Math.round(avgPlanning)}%`);
  }

  // Stationary friendly artillery in origin province lends indirect fire support
  const supportArtillery = state.divisions.filter(
    (d) =>
      d.ownerId === nationId &&
      originProvinceIds.includes(d.provinceId) &&
      d.type === 'artillery' &&
      !d.moveOrder &&
      !attackingDivisions.some((a) => a.id === d.id)
  );
  if (supportArtillery.length > 0) {
    const bonus = supportArtillery.length * 7 * Math.max(0.4, 1 + effMods.artillerySupport);
    total += bonus;
    modifiers.push(`Artillery Support +${Math.round(bonus)}`);
  }

  if (armorCount > 0) {
    modifiers.push(`Armor Breakthrough +25%`);
  }

  if (hasInf && (hasArmor || hasArty)) {
    const combinedBonus = 0.1 + effMods.combinedArmsBonus;
    total *= Math.max(0.5, 1 + combinedBonus);
    modifiers.push(`Combined Arms +${Math.round(combinedBonus * 100)}%`);
  }

  if ((effMods.breakthroughBonus || 0) !== 0) {
    const brk = effMods.breakthroughBonus || 0;
    total *= Math.max(0.4, 1 + brk);
    modifiers.push(`Breakthrough ${brk >= 0 ? `+${Math.round(brk * 100)}` : Math.round(brk * 100)}%`);
  }

  const originRadar = originProvinceIds.reduce(
    (max, oid) => Math.max(max, state.provinces[oid]?.radarLevel || 0),
    0
  );
  if (originRadar > 0) {
    const reconBonus = originRadar * 0.05;
    total *= 1 + reconBonus;
    modifiers.push(`Radar Recon +${Math.round(reconBonus * 100)}%`);
  }

  // Sea crossing penalty (skipped/mitigated when staging amphibious fleet support is present)
  const isSeaCrossing = originProvinceIds.some((oid) => targetProvince.seaCrossings.includes(oid));
  if (isSeaCrossing) {
    const mult = Math.min(0.95, 0.8 + (effMods.crossingPenaltyReduction || 0));
    total *= mult;
    modifiers.push(`Naval Crossing -${Math.round((1 - mult) * 100)}%`);
  }

  // Multi-axis flanking bonus when attacking from 2+ adjacent origins simultaneously
  if (originProvinceIds.length > 1) {
    const flankBonus = Math.min(0.36, (originProvinceIds.length - 1) * 0.12);
    total *= 1 + flankBonus;
    modifiers.push(`Multi-Axis Flank +${Math.round(flankBonus * 100)}%`);
  }

  // Friendly coastal warships in origin staging ports provide naval gunfire support
  if (isCoastalProvince(targetProvince.id)) {
    const upgrades = nation.fleetUpgrades || { hull: 0, firepower: 0, transport: 0 };
    const shoreBonusRaw = (state.ships || [])
      .filter(
        (s) =>
          s.ownerId === nationId &&
          originProvinceIds.includes(s.provinceId) &&
          s.shipType !== 'transport'
      )
      .reduce((sum, s) => sum + getShipShoreSupport(s, upgrades), 0);
    const shoreBonus = Math.min(0.42, shoreBonusRaw);
    if (shoreBonus >= 0.03) {
      total *= 1 + shoreBonus;
      modifiers.push(`Shore Bombardment +${Math.round(shoreBonus * 100)}%`);
    }
  }

  return { power: Math.max(1, total), modifiers };
}

function computeDefenseForce(
  state: GameState,
  defendingDivisions: Division[],
  province: Province
): { power: number; modifiers: string[] } {
  const nation = state.nations[province.ownerId];
  const effMods = getEffectiveNationModifiers(nation);
  const terrain = TERRAIN_INFO[province.terrain];
  const modifiers: string[] = ['Home Soil +15%'];

  if (province.isCapital) {
    modifiers.push('Capital Defense +18%');
  }
  if (terrain.defenseMod > 0) {
    modifiers.push(`${terrain.label} +${Math.round(terrain.defenseMod * 100)}%`);
  }
  if (province.fortLevel > 0) {
    modifiers.push(`Forts Lv.${province.fortLevel} +${province.fortLevel * 22}%`);
  }
  if ((province.radarLevel || 0) > 0) {
    const rad = province.radarLevel || 0;
    modifiers.push(`Radar Lv.${rad} +${rad * 10}%`);
  }
  if (effMods.defenseBonus !== 0) {
    const pct = Math.round(effMods.defenseBonus * 100);
    modifiers.push(`Doctrine ${pct >= 0 ? `+${pct}` : pct}%`);
  }

  if (defendingDivisions.length === 0) {
    // Resilient local militia & city garrison resistance
    const garrison =
      8 +
      province.fortLevel * 6 +
      (province.radarLevel || 0) * 3 +
      Math.round(province.victoryPoints * 1.4) +
      (province.isCapital ? 10 : 0);
    return {
      power: garrison * Math.max(0.7, 1 + terrain.defenseMod * 0.5 + effMods.defenseBonus * 0.4),
      modifiers: ['Local Garrison Resistance'],
    };
  }

  let total = 0;
  let avgEntrench = 0;
  for (const div of defendingDivisions) {
    const bp = UNIT_BLUEPRINTS[div.type];
    const readiness = (div.hp / 100) * (0.5 + 0.5 * (div.org / 100));
    let divPower = bp.defense * readiness;
    if (div.type === 'artillery') divPower *= Math.max(0.4, 1 + effMods.artillerySupport);
    total += divPower;
    avgEntrench += div.entrenched;
  }
  avgEntrench = avgEntrench / defendingDivisions.length;

  if (avgEntrench >= 5) {
    modifiers.push(`Entrenched +${Math.round(avgEntrench)}%`);
  }

  const mult = Math.max(
    0.45,
    1.15 +
      (province.isCapital ? 0.18 : 0) +
      terrain.defenseMod +
      province.fortLevel * 0.22 +
      (province.radarLevel || 0) * 0.1 +
      effMods.defenseBonus +
      avgEntrench / 100
  );

  return { power: Math.max(3, total * mult), modifiers };
}

export function calculateBattlePreview(
  state: GameState,
  fromProvinceId: string,
  toProvinceId: string,
  selectedDivisionIds?: string[],
  actingNationId?: NationId
): BattlePreview {
  const fromProv = state.provinces[fromProvinceId];
  const toProv = state.provinces[toProvinceId];
  if (!fromProv || !toProv || !fromProv.neighbors.includes(toProvinceId)) {
    return {
      fromProvinceId,
      toProvinceId,
      canAttack: false,
      reasonIfBlocked: 'Not adjacent',
      attackerPower: 0,
      defenderPower: 0,
      winChance: 0,
      modifiers: [],
    };
  }

  const playerNationId = actingNationId || fromProv.ownerId;
  const targetOwnerId = toProv.ownerId;
  const rel = getRelation(state, playerNationId, targetOwnerId);

  const candidates = state.divisions.filter(
    (d) =>
      d.ownerId === playerNationId &&
      d.provinceId === fromProvinceId &&
      !d.embarkedMissionId &&
      (!selectedDivisionIds || selectedDivisionIds.length === 0 || selectedDivisionIds.includes(d.id))
  );

  if (candidates.length === 0) {
    return {
      fromProvinceId,
      toProvinceId,
      canAttack: false,
      reasonIfBlocked: 'No divisions available',
      attackerPower: 0,
      defenderPower: 0,
      winChance: 0,
      modifiers: [],
    };
  }

  if (targetOwnerId !== playerNationId && rel.status !== 'war') {
    const reason =
      rel.status === 'alliance'
        ? 'Allied territory (can move through)'
        : rel.status === 'nap'
          ? 'Non-Aggression Pact active'
          : 'Declare war in Diplomacy first';
    return {
      fromProvinceId,
      toProvinceId,
      canAttack: rel.status === 'alliance',
      reasonIfBlocked: reason,
      attackerPower: 0,
      defenderPower: 0,
      winChance: 0,
      modifiers: [],
    };
  }

  if (targetOwnerId === playerNationId || rel.status === 'alliance') {
    return {
      fromProvinceId,
      toProvinceId,
      canAttack: true,
      attackerPower: 0,
      defenderPower: 0,
      winChance: 100,
      modifiers: ['Friendly Redeployment'],
    };
  }

  const atk = computeAttackForce(state, candidates, playerNationId, [fromProvinceId], toProv);
  const defenders = state.divisions.filter(
    (d) =>
      d.provinceId === toProvinceId &&
      !d.embarkedMissionId &&
      (d.ownerId === targetOwnerId || getRelation(state, d.ownerId, targetOwnerId).status === 'alliance')
  );
  const def = computeDefenseForce(state, defenders, toProv);

  const ratio = atk.power / (atk.power + def.power);
  const winChance = Math.min(96, Math.max(5, Math.round(ratio * 100)));

  return {
    fromProvinceId,
    toProvinceId,
    canAttack: true,
    attackerPower: Math.round(atk.power),
    defenderPower: Math.round(def.power),
    winChance,
    modifiers: [...atk.modifiers, ...def.modifiers],
  };
}

export function orderDivisionsMove(
  state: GameState,
  fromProvinceId: string,
  toProvinceId: string,
  divisionIds?: string[],
  actingNationId?: NationId
): GameState {
  const fromProv = state.provinces[fromProvinceId];
  const toProv = state.provinces[toProvinceId];
  if (!fromProv || !toProv || !fromProv.neighbors.includes(toProvinceId)) return state;

  const moverOwner = actingNationId || fromProv.ownerId;
  if (fromProv.ownerId !== moverOwner && getRelation(state, moverOwner, fromProv.ownerId).status !== 'alliance') {
    return state;
  }
  const rel = getRelation(state, moverOwner, toProv.ownerId);
  if (toProv.ownerId !== moverOwner && rel.status !== 'war' && rel.status !== 'alliance') {
    return state;
  }

  const isWarMove = toProv.ownerId !== moverOwner && rel.status === 'war';
  const terrainDays = TERRAIN_INFO[toProv.terrain].moveDays;
  const seaExtra = toProv.seaCrossings.includes(fromProvinceId) ? 1 : 0;
  const speedMod = getEffectiveNationModifiers(state.nations[moverOwner]).marchSpeedMod || 0;

  let orderedCount = 0;
  const nextDivisions = state.divisions.map((div) => {
    const matches =
      div.provinceId === fromProvinceId &&
      div.ownerId === moverOwner &&
      !div.embarkedMissionId &&
      (!isWarMove || div.org > 5) &&
      (!divisionIds || divisionIds.length === 0 || divisionIds.includes(div.id));
    if (!matches) return div;

    orderedCount += 1;
    const bp = UNIT_BLUEPRINTS[div.type];
    const totalDays = Math.max(
      1,
      Math.round(((terrainDays + seaExtra) * bp.speedFactor) / Math.max(0.45, 1 + speedMod))
    );
    return {
      ...div,
      entrenched: 0,
      moveOrder: {
        targetProvinceId: toProvinceId,
        originProvinceId: fromProvinceId,
        progress: 0,
        totalDays,
      },
    };
  });

  if (orderedCount === 0) return state;

  return {
    ...state,
    divisions: nextDivisions,
    onboarding:
      moverOwner === state.playerNationId
        ? { ...state.onboarding, orderedMove: true }
        : state.onboarding,
  };
}

export function haltProvinceDivisions(state: GameState, provinceId: string, nationId: NationId): GameState {
  return {
    ...state,
    divisions: state.divisions.map((d) =>
      d.provinceId === provinceId && d.ownerId === nationId && !d.embarkedMissionId
        ? { ...d, moveOrder: null }
        : d
    ),
  };
}

export function haltAttackingDivisions(
  state: GameState,
  targetProvinceId: string,
  nationId: NationId
): GameState {
  return {
    ...state,
    divisions: state.divisions.map((d) =>
      d.ownerId === nationId &&
      !d.embarkedMissionId &&
      d.moveOrder?.targetProvinceId === targetProvinceId
        ? { ...d, moveOrder: null }
        : d
    ),
  };
}

export function markOnboardingStep(
  state: GameState,
  step: 'checkedFleet' | 'checkedDiplomacy'
): GameState {
  if (state.onboarding[step]) return state;
  return {
    ...state,
    onboarding: {
      ...state.onboarding,
      [step]: true,
    },
  };
}

export function rallyProvinceDivisions(
  state: GameState,
  provinceId: string,
  nationId: NationId
): GameState {
  const nation = state.nations[nationId];
  const prov = state.provinces[provinceId];
  if (!nation || nation.eliminated || !prov || nation.commandPoints < 15) return state;

  const postureCfg = getBattlePostureConfig(nation);
  const eligible = state.divisions.filter(
    (d) =>
      d.ownerId === nationId &&
      d.provinceId === provinceId &&
      !d.embarkedMissionId &&
      (d.org < 100 || d.entrenched < postureCfg.maxEntrench)
  );
  if (eligible.length === 0) return state;
  const eligibleIds = new Set(eligible.map((d) => d.id));

  const nextLogs =
    nationId === state.playerNationId
      ? [
          {
            id: nextId('log'),
            day: state.day,
            dateLabel: formatGameDate(state.day),
            text: `Garrison rallied in ${prov.name}: ${eligible.length} div(s) restored +22 ORG & +5 Entrenchment.`,
            ruText: `Гарнизон в провинции ${getRuProvinceName(prov)} собран: ${eligible.length} див. (+22 ОРГ, +5 окапывания).`,
            tone: 'info' as const,
          },
          ...state.logs,
        ].slice(0, 30)
      : state.logs;

  return {
    ...state,
    nations: {
      ...state.nations,
      [nationId]: {
        ...nation,
        commandPoints: nation.commandPoints - 15,
      },
    },
    divisions: state.divisions.map((d) =>
      eligibleIds.has(d.id)
        ? {
            ...d,
            org: Math.min(100, Math.round((d.org + 22) * 10) / 10),
            entrenched: d.moveOrder ? d.entrenched : Math.min(postureCfg.maxEntrench, d.entrenched + 5),
          }
        : d
    ),
    logs: nextLogs,
  };
}

export function supportActiveBattle(
  state: GameState,
  provinceId: string,
  nationId: NationId
): GameState {
  const nation = state.nations[nationId];
  const prov = state.provinces[provinceId];
  if (!nation || nation.eliminated || !prov || nation.commandPoints < 20) return state;

  const targetBattle = state.battles.find(
    (b) =>
      b.provinceId === provinceId &&
      (b.attackerNationId === nationId || b.defenderNationId === nationId) &&
      b.boostedByNationId !== nationId
  );
  if (!targetBattle) return state;

  const isAttacker = targetBattle.attackerNationId === nationId;
  const nextProgress = Math.max(
    4,
    Math.min(96, targetBattle.progress + (isAttacker ? 12 : -12))
  );
  const nextMomentum = Math.max(
    -25,
    Math.min(25, (targetBattle.momentum || 0) + (isAttacker ? 10 : -10))
  );

  const nextLogs =
    nationId === state.playerNationId
      ? [
          {
            id: nextId('log'),
            day: state.day,
            dateLabel: formatGameDate(state.day),
            text: `Tactical fire support committed to battle for ${prov.name}.`,
            ruText: `В бой за ${getRuProvinceName(prov)} введена тактическая огневая поддержка.`,
            tone: 'victory' as const,
          },
          ...state.logs,
        ].slice(0, 30)
      : state.logs;

  return {
    ...state,
    nations: {
      ...state.nations,
      [nationId]: {
        ...nation,
        commandPoints: nation.commandPoints - 20,
      },
    },
    battles: state.battles.map((b) =>
      b.id === targetBattle.id
        ? {
            ...b,
            progress: nextProgress,
            momentum: nextMomentum,
            tacticalPhase: computeTacticalPhase(
              nextProgress,
              nextMomentum,
              b.originProvinceIds.length,
              b.daysActive
            ),
            boostedByNationId: nationId,
            modifiersSummary: b.modifiersSummary.includes('Tactical Fire Support')
              ? b.modifiersSummary
              : [...b.modifiersSummary, 'Tactical Fire Support'],
          }
        : b
    ),
    logs: nextLogs,
  };
}

export function executeCommandDirective(
  state: GameState,
  nationId: NationId,
  directiveId: CommandDirectiveId
): GameState {
  const nation = state.nations[nationId];
  if (!nation || nation.eliminated) return state;

  const existingCooldown = state.commandDecisionCooldowns?.[nationId]?.[directiveId] ?? -1;
  if (existingCooldown > state.day) return state;

  const cpCost = directiveId === 'emergency_conscription' ? 30 : 25;
  if (nation.commandPoints < cpCost) return state;
  if (directiveId === 'training_surge' && nation.productionQueue.length === 0) return state;

  let nextNation: NationState = {
    ...nation,
    commandPoints: nation.commandPoints - cpCost,
    productionQueue: nation.productionQueue.map((o) => ({ ...o })),
  };
  let text = '';
  let ruText = '';

  if (directiveId === 'emergency_conscription') {
    nextNation = {
      ...nextNation,
      manpower: Math.min(50000, nextNation.manpower + 1800),
      warSupport: Math.min(100, getWarSupport(nextNation) + 2),
    };
    text = 'High Command Directive: Emergency Mobilization drafted +1,800 Manpower (+2% War Support).';
    ruText = 'Директива Ставки: Экстренная мобилизация дала +1,800 резервистов (+2% поддержки войны).';
  } else if (directiveId === 'war_bonds') {
    nextNation = {
      ...nextNation,
      supplies: Math.min(2500, nextNation.supplies + 150),
      warSupport: Math.min(100, getWarSupport(nextNation) + 3),
    };
    text = 'High Command Directive: War Industry Bonds authorized +150 Supplies (+3% War Support).';
    ruText = 'Директива Ставки: Военные облигации принесли +150 Снабжения (+3% поддержки войны).';
  } else {
    nextNation = {
      ...nextNation,
      productionQueue: nextNation.productionQueue.map((o) => ({
        ...o,
        daysRemaining: Math.max(1, o.daysRemaining - 3),
      })),
    };
    text = 'High Command Directive: Accelerated Cadre Drill cut 3 days off active queue orders.';
    ruText = 'Директива Ставки: Ускорение подготовки сократило все заказы в очереди на 3 дня.';
  }

  const nextLogs =
    nationId === state.playerNationId
      ? [
          {
            id: nextId('log'),
            day: state.day,
            dateLabel: formatGameDate(state.day),
            text,
            ruText,
            tone: 'victory' as const,
          },
          ...state.logs,
        ].slice(0, 30)
      : state.logs;

  return {
    ...state,
    nations: {
      ...state.nations,
      [nationId]: nextNation,
    },
    commandDecisionCooldowns: {
      ...(state.commandDecisionCooldowns || {}),
      [nationId]: {
        ...(state.commandDecisionCooldowns?.[nationId] || {}),
        [directiveId]: state.day + 7,
      },
    },
    logs: nextLogs,
  };
}

export function setConscriptionLaw(
  state: GameState,
  nationId: NationId,
  law: ConscriptionLaw
): GameState {
  const nation = state.nations[nationId];
  if (!nation || nation.eliminated || getConscriptionLaw(nation) === law) return state;
  const cfg = CONSCRIPTION_LAWS.find((c) => c.id === law);
  if (!cfg || nation.commandPoints < cfg.cpCost) return state;
  if (getWarSupport(nation) < cfg.minWarSupport) return state;
  if (cfg.requiresWar && !isNationAtWar(state, nationId)) return state;

  const lawLabelsEn: Record<ConscriptionLaw, string> = {
    volunteer: 'Volunteer Corps',
    limited: 'Limited Conscription',
    extensive: 'Extensive Conscription',
    total_levy: 'All Adults Serve',
  };
  const lawLabelsRu: Record<ConscriptionLaw, string> = {
    volunteer: 'Добровольческий корпус',
    limited: 'Ограниченный призыв',
    extensive: 'Расширенный призыв',
    total_levy: 'Всеобщая мобилизация',
  };

  const nextLogs =
    nationId === state.playerNationId
      ? [
          {
            id: nextId('log'),
            day: state.day,
            dateLabel: formatGameDate(state.day),
            text: `War Cabinet enacted Conscription Law: ${lawLabelsEn[law]}.`,
            ruText: `Военный кабинет принял закон о призыве: ${lawLabelsRu[law]}.`,
            tone: 'info' as const,
          },
          ...state.logs,
        ].slice(0, 30)
      : state.logs;

  return {
    ...state,
    nations: {
      ...state.nations,
      [nationId]: {
        ...nation,
        commandPoints: nation.commandPoints - cfg.cpCost,
        conscriptionLaw: law,
      },
    },
    logs: nextLogs,
  };
}

export function setEconomyLaw(
  state: GameState,
  nationId: NationId,
  law: EconomyLaw
): GameState {
  const nation = state.nations[nationId];
  if (!nation || nation.eliminated || getEconomyLaw(nation) === law) return state;
  const cfg = ECONOMY_LAWS.find((e) => e.id === law);
  if (!cfg || nation.commandPoints < cfg.cpCost) return state;
  if (getWarSupport(nation) < cfg.minWarSupport) return state;
  if (cfg.requiresWar && !isNationAtWar(state, nationId)) return state;

  const ecoLabelsEn: Record<EconomyLaw, string> = {
    civilian: 'Civilian Industry',
    early_mob: 'Early Mobilization',
    war_economy: 'War Economy',
    total_war: 'Total War Mobilization',
  };
  const ecoLabelsRu: Record<EconomyLaw, string> = {
    civilian: 'Гражданская экономика',
    early_mob: 'Ранняя мобилизация',
    war_economy: 'Военная экономика',
    total_war: 'Тотальная мобилизация',
  };

  const nextLogs =
    nationId === state.playerNationId
      ? [
          {
            id: nextId('log'),
            day: state.day,
            dateLabel: formatGameDate(state.day),
            text: `War Cabinet enacted Economy Law: ${ecoLabelsEn[law]}.`,
            ruText: `Военный кабинет утвердил экономический курс: ${ecoLabelsRu[law]}.`,
            tone: 'info' as const,
          },
          ...state.logs,
        ].slice(0, 30)
      : state.logs;

  return {
    ...state,
    nations: {
      ...state.nations,
      [nationId]: {
        ...nation,
        commandPoints: nation.commandPoints - cfg.cpCost,
        economyLaw: law,
      },
    },
    logs: nextLogs,
  };
}

export function setBattlePosture(
  state: GameState,
  nationId: NationId,
  posture: BattlePosture
): GameState {
  const nation = state.nations[nationId];
  if (!nation || nation.eliminated || getBattlePosture(nation) === posture) return state;
  const cfg = BATTLE_POSTURES.find((p) => p.id === posture);
  if (!cfg || nation.commandPoints < cfg.cpCost) return state;

  const postureEn: Record<BattlePosture, string> = {
    cautious: 'Cautious Defense',
    balanced: 'Balanced Theater',
    spearhead: 'Spearhead Assault',
  };
  const postureRu: Record<BattlePosture, string> = {
    cautious: 'Осторожная оборона',
    balanced: 'Сбалансированный фронт',
    spearhead: 'Танковый клин',
  };

  const nextLogs =
    nationId === state.playerNationId
      ? [
          {
            id: nextId('log'),
            day: state.day,
            dateLabel: formatGameDate(state.day),
            text: `Theater Battleplan Posture shifted to: ${postureEn[posture]}.`,
            ruText: `Стратегия штаба переключена: ${postureRu[posture]}.`,
            tone: 'info' as const,
          },
          ...state.logs,
        ].slice(0, 30)
      : state.logs;

  return {
    ...state,
    nations: {
      ...state.nations,
      [nationId]: {
        ...nation,
        commandPoints: nation.commandPoints - cfg.cpCost,
        battlePosture: posture,
      },
    },
    logs: nextLogs,
  };
}

export function queueUnitProduction(
  state: GameState,
  nationId: NationId,
  unitType: UnitType,
  provinceId: string
): GameState {
  const nation = state.nations[nationId];
  const bp = UNIT_BLUEPRINTS[unitType];
  const prov = state.provinces[provinceId];
  if (!prov || prov.ownerId !== nationId) return state;
  if (nation.supplies < bp.supplyCost || nation.manpower < bp.manpowerCost) return state;

  const effMods = getEffectiveNationModifiers(nation);
  const totalDays = Math.max(3, Math.round(bp.trainDays * Math.max(0.45, 1 + effMods.trainingSpeedMod)));

  return {
    ...state,
    nations: {
      ...state.nations,
      [nationId]: {
        ...nation,
        supplies: nation.supplies - bp.supplyCost,
        manpower: nation.manpower - bp.manpowerCost,
        productionQueue: [
          ...nation.productionQueue,
          {
            id: nextId('prod'),
            kind: 'division',
            unitType,
            provinceId,
            daysRemaining: totalDays,
            totalDays,
            supplyCost: bp.supplyCost,
            manpowerCost: bp.manpowerCost,
          },
        ],
      },
    },
    onboarding:
      nationId === state.playerNationId
        ? { ...state.onboarding, trainedDivision: true }
        : state.onboarding,
  };
}

export function buildProvinceStructure(
  state: GameState,
  nationId: NationId,
  kind: 'factory' | 'fort' | 'supply_hub' | 'radar',
  provinceId: string
): GameState {
  const nation = state.nations[nationId];
  const prov = state.provinces[provinceId];
  if (!prov || prov.ownerId !== nationId) return state;

  const supplyCost =
    kind === 'factory' ? 95 : kind === 'supply_hub' ? 75 : kind === 'fort' ? 70 : 65;
  const totalDays =
    kind === 'factory' ? 12 : kind === 'supply_hub' ? 9 : kind === 'fort' ? 8 : 8;
  if (nation.supplies < supplyCost) return state;
  const queuedOfKind = nation.productionQueue.filter(
    (o) => o.kind === kind && o.provinceId === provinceId
  ).length;
  if (kind === 'fort' && prov.fortLevel + queuedOfKind >= 3) return state;
  if (kind === 'factory' && prov.factories + queuedOfKind >= 6) return state;
  if (kind === 'supply_hub' && (prov.supplyHubLevel || 0) + queuedOfKind >= 2) return state;
  if (kind === 'radar' && (prov.radarLevel || 0) + queuedOfKind >= 2) return state;

  return {
    ...state,
    nations: {
      ...state.nations,
      [nationId]: {
        ...nation,
        supplies: nation.supplies - supplyCost,
        productionQueue: [
          ...nation.productionQueue,
          {
            id: nextId('build'),
            kind,
            provinceId,
            daysRemaining: totalDays,
            totalDays,
            supplyCost,
            manpowerCost: 0,
          },
        ],
      },
    },
  };
}

export function cancelProductionOrder(
  state: GameState,
  nationId: NationId,
  orderId: string
): GameState {
  const nation = state.nations[nationId];
  const targetOrder = nation.productionQueue.find((o) => o.id === orderId);
  if (!targetOrder) return state;

  const fallbackSupply =
    targetOrder.kind === 'division' && targetOrder.unitType
      ? UNIT_BLUEPRINTS[targetOrder.unitType].supplyCost
      : targetOrder.kind === 'ship' && targetOrder.shipType
        ? SHIP_BLUEPRINTS[targetOrder.shipType].supplyCost
        : targetOrder.kind === 'factory'
          ? 95
          : targetOrder.kind === 'supply_hub'
            ? 75
            : targetOrder.kind === 'fort'
              ? 70
              : 65;
  const fallbackManpower =
    targetOrder.kind === 'division' && targetOrder.unitType
      ? UNIT_BLUEPRINTS[targetOrder.unitType].manpowerCost
      : targetOrder.kind === 'ship' && targetOrder.shipType
        ? SHIP_BLUEPRINTS[targetOrder.shipType].manpowerCost
        : 0;

  const supplyRefund = Math.round((targetOrder.supplyCost ?? fallbackSupply) * 0.75);
  const manpowerRefund = Math.round((targetOrder.manpowerCost ?? fallbackManpower) * 0.75);

  return {
    ...state,
    nations: {
      ...state.nations,
      [nationId]: {
        ...nation,
        supplies: Math.min(2500, nation.supplies + supplyRefund),
        manpower: Math.min(50000, nation.manpower + manpowerRefund),
        productionQueue: nation.productionQueue.filter((o) => o.id !== orderId),
      },
    },
  };
}

export function getShipMaxHp(shipType: ShipType, upgrades?: FleetUpgrades): number {
  const hullLv = upgrades?.hull || 0;
  return Math.round(SHIP_BLUEPRINTS[shipType].maxHp * (1 + hullLv * 0.18));
}

export function getShipCombatPower(ship: ShipUnit, upgrades?: FleetUpgrades): number {
  const bp = SHIP_BLUEPRINTS[ship.shipType];
  const maxHp = getShipMaxHp(ship.shipType, upgrades);
  const hpRatio = Math.max(0.25, Math.min(1, ship.hp / Math.max(1, maxHp)));
  const fireMult = 1 + (upgrades?.firepower || 0) * 0.2;
  return bp.power * hpRatio * fireMult;
}

export function getShipShoreSupport(ship: ShipUnit, upgrades?: FleetUpgrades): number {
  const bp = SHIP_BLUEPRINTS[ship.shipType];
  const fireMult = 1 + (upgrades?.firepower || 0) * 0.2;
  return bp.shoreSupport * fireMult;
}

export function getPortTransportCapacity(
  state: GameState,
  nationId: NationId,
  provinceId: string
): number {
  const nation = state.nations[nationId];
  if (!nation || !isCoastalProvince(provinceId)) return 0;
  const transportBonus = nation.fleetUpgrades?.transport || 0;
  return (state.ships || [])
    .filter((s) => s.ownerId === nationId && s.provinceId === provinceId && s.shipType === 'transport')
    .reduce((sum) => sum + SHIP_BLUEPRINTS.transport.transportCapacity + transportBonus, 0);
}

export function queueShipProduction(
  state: GameState,
  nationId: NationId,
  shipType: ShipType,
  provinceId: string
): GameState {
  const nation = state.nations[nationId];
  const prov = state.provinces[provinceId];
  const bp = SHIP_BLUEPRINTS[shipType];
  if (!nation || !prov || prov.ownerId !== nationId || !isCoastalProvince(provinceId)) {
    return state;
  }
  if (nation.supplies < bp.supplyCost || nation.manpower < bp.manpowerCost) {
    return state;
  }

  return {
    ...state,
    nations: {
      ...state.nations,
      [nationId]: {
        ...nation,
        supplies: nation.supplies - bp.supplyCost,
        manpower: nation.manpower - bp.manpowerCost,
        productionQueue: [
          ...nation.productionQueue,
          {
            id: nextId('shipq'),
            kind: 'ship',
            shipType,
            provinceId,
            daysRemaining: bp.buildDays,
            totalDays: bp.buildDays,
            supplyCost: bp.supplyCost,
            manpowerCost: bp.manpowerCost,
          },
        ],
      },
    },
  };
}

export function upgradeNationFleet(
  state: GameState,
  nationId: NationId,
  kind: FleetUpgradeKind
): GameState {
  const nation = state.nations[nationId];
  if (!nation || nation.eliminated) return state;
  const curUpgrades: FleetUpgrades = nation.fleetUpgrades || { hull: 0, firepower: 0, transport: 0 };
  const curLevel = curUpgrades[kind] || 0;
  const cfg = FLEET_UPGRADE_CONFIG[kind];
  if (curLevel >= cfg.maxLevel) return state;

  const supplyCost = cfg.supplyCostPerLevel[curLevel];
  const cpCost = cfg.cpCostPerLevel[curLevel];
  if (nation.supplies < supplyCost || nation.commandPoints < cpCost) return state;

  const nextLevel = curLevel + 1;
  const nextUpgrades: FleetUpgrades = { ...curUpgrades, [kind]: nextLevel };

  const nextShips = (state.ships || []).map((ship) => {
    if (ship.ownerId !== nationId || kind !== 'hull') return ship;
    const oldMax = getShipMaxHp(ship.shipType, curUpgrades);
    const newMax = getShipMaxHp(ship.shipType, nextUpgrades);
    const ratio = Math.min(1, ship.hp / Math.max(1, oldMax));
    return { ...ship, hp: Math.max(ship.hp, Math.round(newMax * ratio)) };
  });

  const upgradeLabelEn =
    kind === 'hull' ? 'Hull Armor' : kind === 'firepower' ? 'Naval Gunnery' : 'Landing Craft';
  const upgradeLabelRu =
    kind === 'hull' ? 'Броня корпуса' : kind === 'firepower' ? 'Корабельные орудия' : 'Десантные суда';

  const nextLogs =
    nationId === state.playerNationId
      ? [
          {
            id: nextId('log'),
            day: state.day,
            dateLabel: formatGameDate(state.day),
            text: `Fleet modernization: ${upgradeLabelEn} upgraded to Lv.${nextLevel}.`,
            ruText: `Модернизация флота: ${upgradeLabelRu} ур. ${nextLevel}.`,
            tone: 'victory' as const,
          },
          ...state.logs,
        ].slice(0, 30)
      : state.logs;

  return {
    ...state,
    nations: {
      ...state.nations,
      [nationId]: {
        ...nation,
        supplies: nation.supplies - supplyCost,
        commandPoints: nation.commandPoints - cpCost,
        fleetUpgrades: nextUpgrades,
      },
    },
    ships: nextShips,
    logs: nextLogs,
  };
}

export function redeployFleetShips(
  state: GameState,
  nationId: NationId,
  fromProvinceId: string,
  toProvinceId: string,
  shipIds?: string[]
): GameState {
  if (fromProvinceId === toProvinceId) return state;
  const fromProv = state.provinces[fromProvinceId];
  const toProv = state.provinces[toProvinceId];
  if (!fromProv || !toProv || !isCoastalProvince(fromProvinceId) || !isCoastalProvince(toProvinceId)) {
    return state;
  }
  const toAccessible =
    toProv.ownerId === nationId || getRelation(state, nationId, toProv.ownerId).status === 'alliance';
  if (!toAccessible) return state;

  let moved = 0;
  const nextShips = (state.ships || []).map((ship) => {
    const match =
      ship.ownerId === nationId &&
      ship.provinceId === fromProvinceId &&
      (!shipIds || shipIds.length === 0 || shipIds.includes(ship.id));
    if (!match) return ship;
    moved += 1;
    return { ...ship, provinceId: toProvinceId };
  });

  if (moved === 0) return state;

  const nextLogs =
    nationId === state.playerNationId
      ? [
          {
            id: nextId('log'),
            day: state.day,
            dateLabel: formatGameDate(state.day),
            text: `Rebased ${moved} vessel(s) from ${fromProv.name} to ${toProv.name}.`,
            ruText: `Перебазировано кораблей (${moved}) из ${getRuProvinceName(fromProv)} в ${getRuProvinceName(toProv)}.`,
            tone: 'info' as const,
          },
          ...state.logs,
        ].slice(0, 30)
      : state.logs;

  return {
    ...state,
    ships: nextShips,
    logs: nextLogs,
  };
}

export function launchNavalTransport(
  state: GameState,
  nationId: NationId,
  fromProvinceId: string,
  toProvinceId: string,
  divisionIds?: string[]
): GameState {
  if (fromProvinceId === toProvinceId) return state;
  const fromProv = state.provinces[fromProvinceId];
  const toProv = state.provinces[toProvinceId];
  if (!fromProv || !toProv || !isCoastalProvince(fromProvinceId) || !isCoastalProvince(toProvinceId)) {
    return state;
  }

  const fromAccessible =
    fromProv.ownerId === nationId || getRelation(state, nationId, fromProv.ownerId).status === 'alliance';
  if (!fromAccessible) return state;

  const targetRel = getRelation(state, nationId, toProv.ownerId);
  const isFriendly = toProv.ownerId === nationId || targetRel.status === 'alliance';
  const isHostile = toProv.ownerId !== nationId && targetRel.status === 'war';
  if (!isFriendly && !isHostile) return state;

  const capacity = getPortTransportCapacity(state, nationId, fromProvinceId);
  if (capacity <= 0) return state;

  const candidates = state.divisions.filter(
    (d) =>
      d.ownerId === nationId &&
      d.provinceId === fromProvinceId &&
      !d.embarkedMissionId &&
      (!isHostile || d.org > 10) &&
      (!divisionIds || divisionIds.length === 0 || divisionIds.includes(d.id))
  );
  if (candidates.length === 0) return state;

  const embarked = candidates.slice(0, capacity);
  const embarkedIds = embarked.map((d) => d.id);
  const embarkedSet = new Set(embarkedIds);

  const nation = state.nations[nationId];
  const upgrades: FleetUpgrades = nation.fleetUpgrades || { hull: 0, firepower: 0, transport: 0 };
  const escorts = (state.ships || []).filter(
    (s) => s.ownerId === nationId && s.provinceId === fromProvinceId && s.shipType !== 'transport'
  );
  const transportsHere = (state.ships || []).filter(
    (s) => s.ownerId === nationId && s.provinceId === fromProvinceId && s.shipType === 'transport'
  );

  const escortPower = escorts.reduce((sum, s) => sum + getShipCombatPower(s, upgrades), 0);
  const shoreSupport = Math.min(
    0.45,
    escorts.reduce((sum, s) => sum + getShipShoreSupport(s, upgrades), 0)
  );

  const dist = Math.hypot(fromProv.center[0] - toProv.center[0], fromProv.center[1] - toProv.center[1]);
  const speedReduction = Math.floor((upgrades.transport || 0) * 0.5);
  const totalDays = Math.max(2, Math.min(6, Math.round(dist / 240) + 2 - speedReduction));

  const missionId = nextId('nav');
  const perTransportCap = SHIP_BLUEPRINTS.transport.transportCapacity + (upgrades.transport || 0);
  const transportsNeeded = Math.min(
    transportsHere.length,
    Math.max(1, Math.ceil(embarked.length / Math.max(1, perTransportCap)))
  );

  const mission: NavalMission = {
    id: missionId,
    ownerId: nationId,
    fromProvinceId,
    toProvinceId,
    divisionIds: embarkedIds,
    escortPower: Math.round(escortPower),
    shoreSupport,
    shipCount: transportsNeeded + escorts.length,
    progress: 0,
    totalDays,
  };

  const nextDivisions = state.divisions.map((d) =>
    embarkedSet.has(d.id)
      ? { ...d, entrenched: 0, moveOrder: null, embarkedMissionId: missionId }
      : d
  );

  const nextLogs =
    nationId === state.playerNationId
      ? [
          {
            id: nextId('log'),
            day: state.day,
            dateLabel: formatGameDate(state.day),
            text: isHostile
              ? `Amphibious expedition launched: ${embarked.length} div(s) sailing from ${fromProv.name} to storm ${toProv.name}.`
              : `Naval convoy departed: ${embarked.length} div(s) sailing from ${fromProv.name} to ${toProv.name}.`,
            ruText: isHostile
              ? `Десантная операция: ${embarked.length} див. вышли из ${getRuProvinceName(fromProv)} к ${getRuProvinceName(toProv)}.`
              : `Морской конвой вышел из ${getRuProvinceName(fromProv)} в ${getRuProvinceName(toProv)} (${embarked.length} див.).`,
            tone: isHostile ? ('warning' as const) : ('info' as const),
          },
          ...state.logs,
        ].slice(0, 30)
      : state.logs;

  return {
    ...state,
    divisions: nextDivisions,
    navalMissions: [...(state.navalMissions || []), mission],
    logs: nextLogs,
    onboarding:
      nationId === state.playerNationId
        ? { ...state.onboarding, orderedMove: true }
        : state.onboarding,
  };
}

export function isFocusBlockedByMutualExclusion(
  nation: NationState,
  node: FocusNode
): string | null {
  if (!node.mutuallyExclusiveWith || node.mutuallyExclusiveWith.length === 0) return null;
  for (const rivalId of node.mutuallyExclusiveWith) {
    if (nation.completedFocuses.includes(rivalId) || nation.activeFocus?.id === rivalId) {
      return rivalId;
    }
  }
  return null;
}

export function canStartFocus(nation: NationState, node: FocusNode): boolean {
  if (nation.activeFocus || nation.completedFocuses.includes(node.id)) return false;
  if (isFocusBlockedByMutualExclusion(nation, node)) return false;
  if (node.requires && !nation.completedFocuses.includes(node.requires)) return false;
  if (
    node.requiresAny &&
    node.requiresAny.length > 0 &&
    !node.requiresAny.some((id) => nation.completedFocuses.includes(id))
  ) {
    return false;
  }
  return true;
}

export function startFocus(state: GameState, nationId: NationId, focusId: string): GameState {
  const nation = state.nations[nationId];
  const node = NATIONAL_FOCUSES.find((f) => f.id === focusId);
  if (!nation || !node) return state;
  if (!canStartFocus(nation, node)) return state;

  return {
    ...state,
    nations: {
      ...state.nations,
      [nationId]: {
        ...nation,
        activeFocus: {
          id: focusId,
          daysRemaining: node.days,
          totalDays: node.days,
        },
      },
    },
    onboarding:
      nationId === state.playerNationId
        ? { ...state.onboarding, pickedFocus: true }
        : state.onboarding,
  };
}

export function rushFocus(state: GameState, nationId: NationId): GameState {
  const nation = state.nations[nationId];
  if (!nation.activeFocus || nation.commandPoints < 20) return state;

  const nextNation: NationState = {
    ...nation,
    spirits: nation.spirits.map((s) => ({ ...s })),
    modifiers: { ...nation.modifiers },
    completedFocuses: [...nation.completedFocuses],
    activeFocus: {
      ...nation.activeFocus,
      daysRemaining: nation.activeFocus.daysRemaining - 4,
    },
    commandPoints: nation.commandPoints - 20,
  };

  const nextState: GameState = {
    ...state,
    provinces: Object.fromEntries(
      Object.entries(state.provinces).map(([k, v]) => [k, { ...v }])
    ),
    divisions: state.divisions.map((d) => ({ ...d })),
    diplomacy: { ...state.diplomacy },
    logs: [...state.logs],
    newsFeed: [...state.newsFeed],
    nations: {
      ...state.nations,
      [nationId]: nextNation,
    },
  };

  if (nextNation.activeFocus && nextNation.activeFocus.daysRemaining <= 0) {
    const completedId = nextNation.activeFocus.id;
    nextNation.completedFocuses.push(completedId);
    nextNation.activeFocus = null;
    applyFocusCompletion(nextState, nationId, completedId, nextState.logs);
    nextState.logs = nextState.logs.slice(0, 30);
  }

  return nextState;
}

function promoteQueuedResearchInPlace(state: GameState, nationId: NationId): boolean {
  const nation = state.nations[nationId];
  if (!nation) return false;
  const queue = [...(nation.queuedTechs || [])];
  if (queue.length === 0) return false;
  const maxSlots = nation.modifiers.extraResearchSlot ? 2 : 1;
  let changed = false;

  while (nation.activeTechs.length < maxSlots) {
    const readyIdx = queue.findIndex((qid) => {
      if (nation.completedTechs.includes(qid) || nation.activeTechs.some((t) => t.id === qid)) {
        return false;
      }
      const tech = TECH_ITEMS.find((t) => t.id === qid);
      if (!tech) return false;
      return !tech.requires || nation.completedTechs.includes(tech.requires);
    });
    if (readyIdx === -1) break;
    const [nextTechId] = queue.splice(readyIdx, 1);
    const tech = TECH_ITEMS.find((t) => t.id === nextTechId);
    if (!tech) continue;
    nation.activeTechs.push({
      id: nextTechId,
      daysRemaining: tech.days,
      totalDays: tech.days,
    });
    changed = true;
    if (nationId === state.playerNationId) {
      state.onboarding = { ...state.onboarding, startedResearch: true };
      const ruTitle = TECH_TEXT_RU[tech.id]?.title || tech.title;
      state.logs.unshift({
        id: nextId('log'),
        day: state.day,
        dateLabel: formatGameDate(state.day),
        text: `Queued research started: ${tech.title}.`,
        ruText: `Начато исследование из очереди: ${ruTitle}.`,
        tone: 'info',
      });
    }
  }

  nation.queuedTechs = queue.filter(
    (qid) => !nation.completedTechs.includes(qid) && !nation.activeTechs.some((t) => t.id === qid)
  );
  return changed;
}

export function startResearch(state: GameState, nationId: NationId, techId: string): GameState {
  const nation = state.nations[nationId];
  const tech = TECH_ITEMS.find((t) => t.id === techId);
  if (!tech) return state;
  const maxSlots = nation.modifiers.extraResearchSlot ? 2 : 1;
  if (nation.activeTechs.length >= maxSlots) return state;
  if (tech.requires && !nation.completedTechs.includes(tech.requires)) return state;
  if (nation.completedTechs.includes(techId) || nation.activeTechs.some((t) => t.id === techId)) {
    return state;
  }

  return {
    ...state,
    nations: {
      ...state.nations,
      [nationId]: {
        ...nation,
        activeTechs: [
          ...nation.activeTechs,
          { id: techId, daysRemaining: tech.days, totalDays: tech.days },
        ],
        queuedTechs: (nation.queuedTechs || []).filter((id) => id !== techId),
      },
    },
    onboarding:
      nationId === state.playerNationId
        ? { ...state.onboarding, startedResearch: true }
        : state.onboarding,
  };
}

export function queueResearch(state: GameState, nationId: NationId, techId: string): GameState {
  const nation = state.nations[nationId];
  if (!nation || nation.eliminated) return state;
  const targetTech = TECH_ITEMS.find((t) => t.id === techId);
  if (!targetTech) return state;
  if (
    nation.completedTechs.includes(techId) ||
    nation.activeTechs.some((t) => t.id === techId) ||
    (nation.queuedTechs || []).includes(techId)
  ) {
    return state;
  }

  // Collect missing prerequisites in ancestor -> descendant order
  const chain: string[] = [];
  let cursor: TechItem | undefined = targetTech;
  const seen = new Set<string>();
  while (cursor && !seen.has(cursor.id)) {
    seen.add(cursor.id);
    const id = cursor.id;
    const alreadyKnown =
      nation.completedTechs.includes(id) ||
      nation.activeTechs.some((t) => t.id === id) ||
      (nation.queuedTechs || []).includes(id);
    if (!alreadyKnown) {
      chain.unshift(id);
    }
    cursor = cursor.requires ? TECH_ITEMS.find((t) => t.id === cursor!.requires) : undefined;
  }

  if (chain.length === 0) return state;
  const currentQueue = [...(nation.queuedTechs || [])];
  if (currentQueue.length + chain.length > 10) return state;

  const nextNation: NationState = {
    ...nation,
    modifiers: { ...nation.modifiers },
    completedTechs: [...nation.completedTechs],
    activeTechs: nation.activeTechs.map((t) => ({ ...t })),
    queuedTechs: [...currentQueue, ...chain],
  };

  const nextState: GameState = {
    ...state,
    logs: [...state.logs],
    onboarding: { ...state.onboarding },
    nations: {
      ...state.nations,
      [nationId]: nextNation,
    },
  };

  promoteQueuedResearchInPlace(nextState, nationId);
  nextState.logs = nextState.logs.slice(0, 30);
  return nextState;
}

export function unqueueResearch(state: GameState, nationId: NationId, techId: string): GameState {
  const nation = state.nations[nationId];
  if (!nation) return state;
  const existingQueue = nation.queuedTechs || [];
  if (!existingQueue.includes(techId)) return state;

  // Cascade-remove any queued techs that depend on a removed queued tech
  const removed = new Set<string>([techId]);
  let expanded = true;
  while (expanded) {
    expanded = false;
    for (const qid of existingQueue) {
      if (removed.has(qid)) continue;
      const tech = TECH_ITEMS.find((t) => t.id === qid);
      if (tech?.requires && removed.has(tech.requires)) {
        removed.add(qid);
        expanded = true;
      }
    }
  }

  return {
    ...state,
    nations: {
      ...state.nations,
      [nationId]: {
        ...nation,
        queuedTechs: existingQueue.filter((id) => !removed.has(id)),
      },
    },
  };
}

export function boostResearch(state: GameState, nationId: NationId, techId: string): GameState {
  const nation = state.nations[nationId];
  const activeItem = nation.activeTechs.find((t) => t.id === techId);
  if (!activeItem || nation.commandPoints < 15) return state;

  const updatedDays = activeItem.daysRemaining - 5;
  const nextNation: NationState = {
    ...nation,
    modifiers: { ...nation.modifiers },
    completedTechs: [...nation.completedTechs],
    activeTechs: nation.activeTechs
      .map((t) => (t.id === techId ? { ...t, daysRemaining: updatedDays } : { ...t }))
      .filter((t) => t.daysRemaining > 0),
    queuedTechs: [...(nation.queuedTechs || [])],
    commandPoints: nation.commandPoints - 15,
  };

  const nextState: GameState = {
    ...state,
    logs: [...state.logs],
    onboarding: { ...state.onboarding },
    nations: {
      ...state.nations,
      [nationId]: nextNation,
    },
  };

  if (updatedDays <= 0) {
    nextNation.completedTechs.push(techId);
    applyTechCompletion(nextState, nationId, techId, nextState.logs);
    promoteQueuedResearchInPlace(nextState, nationId);
    nextState.logs = nextState.logs.slice(0, 30);
  }

  return nextState;
}

function findNearestOwnedProvinceId(
  provinces: Record<string, Province>,
  nationId: NationId,
  capitalId: string,
  fromCenter: [number, number]
): string | null {
  const owned = Object.values(provinces).filter((p) => p.ownerId === nationId);
  if (owned.length === 0) return null;
  let best = owned.find((p) => p.id === capitalId) || owned[0];
  let bestDist = Infinity;
  for (const p of owned) {
    const d = Math.hypot(p.center[0] - fromCenter[0], p.center[1] - fromCenter[1]);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best.id;
}

function evacuateForeignDivisions(
  provinces: Record<string, Province>,
  nations: Record<NationId, NationState>,
  divisions: Division[],
  nationA: NationId,
  nationB: NationId
): Division[] {
  return divisions.map((div) => {
    const isA = div.ownerId === nationA;
    const isB = div.ownerId === nationB;
    if (!isA && !isB) return div;

    const otherId = isA ? nationB : nationA;
    const curProv = provinces[div.provinceId];
    const targetProv = div.moveOrder ? provinces[div.moveOrder.targetProvinceId] : null;
    const clearMove = Boolean(targetProv && targetProv.ownerId === otherId);

    if (curProv && curProv.ownerId === otherId) {
      const homeId = findNearestOwnedProvinceId(
        provinces,
        div.ownerId,
        nations[div.ownerId].capitalProvinceId,
        curProv.center
      );
      if (homeId) {
        return {
          ...div,
          provinceId: homeId,
          moveOrder: null,
          entrenched: 0,
        };
      }
    }

    if (clearMove) {
      return { ...div, moveOrder: null };
    }
    return div;
  });
}

function computeNationStrength(state: GameState, nationId: NationId): number {
  const ownedProvs = Object.values(state.provinces).filter((p) => p.ownerId === nationId);
  const divs = state.divisions.filter((d) => d.ownerId === nationId);
  const totalVp = ownedProvs.reduce((s, p) => s + p.victoryPoints, 0);
  const totalFactories = ownedProvs.reduce((s, p) => s + p.factories, 0);
  const totalHp = divs.reduce((s, d) => s + d.hp, 0);
  return ownedProvs.length * 16 + totalVp * 3 + totalFactories * 4 + totalHp * 0.28;
}

export function evaluatePeaceOffer(
  state: GameState,
  proposerId: NationId,
  targetId: NationId
): PeaceEvaluation {
  const rel = getRelation(state, proposerId, targetId);
  if (
    proposerId === targetId ||
    rel.status !== 'war' ||
    state.nations[targetId]?.eliminated
  ) {
    return {
      canOffer: false,
      willing: false,
      extremeCase: false,
      targetStrength: 0,
      proposerStrength: 0,
      powerRatio: 1,
      reason: 'enemy_stronger',
    };
  }

  const targetStrength = computeNationStrength(state, targetId);
  const proposerStrength = computeNationStrength(state, proposerId);
  const powerRatio = targetStrength / Math.max(1, proposerStrength);

  const targetProvs = Object.values(state.provinces).filter((p) => p.ownerId === targetId);
  const initialHome = Object.values(state.provinces).filter(
    (p) => p.initialOwnerId === targetId
  );
  const lostHomeCount = initialHome.filter((p) => p.ownerId !== targetId).length;
  const lostHomeRatio = initialHome.length > 0 ? lostHomeCount / initialHome.length : 0;
  const capitalLost =
    state.provinces[state.nations[targetId].capitalProvinceId]?.ownerId !== targetId;

  const targetWars = (Object.keys(state.nations) as NationId[]).filter(
    (otherId) =>
      otherId !== targetId &&
      !state.nations[otherId].eliminated &&
      getRelation(state, targetId, otherId).status === 'war'
  ).length;

  const proposerWinningFronts = state.battles.filter(
    (b) =>
      (b.attackerNationId === proposerId && b.defenderNationId === targetId && b.progress >= 65) ||
      (b.attackerNationId === targetId && b.defenderNationId === proposerId && b.progress <= 35)
  ).length;

  // Extreme cases: collapsing homeland, lost capital + deep losses, or bogged down in 3+ simultaneous wars
  if (
    targetProvs.length <= 1 ||
    lostHomeRatio >= 0.45 ||
    (capitalLost && lostHomeRatio >= 0.25) ||
    (targetWars >= 3 && powerRatio < 1.75) ||
    (targetWars >= 2 && lostHomeRatio >= 0.25 && powerRatio < 1.35)
  ) {
    return {
      canOffer: true,
      willing: true,
      extremeCase: true,
      targetStrength,
      proposerStrength,
      powerRatio,
      reason: 'extreme_crisis',
    };
  }

  // Enemy feels stronger: refuses peace
  if (powerRatio >= 1.15) {
    return {
      canOffer: true,
      willing: false,
      extremeCase: false,
      targetStrength,
      proposerStrength,
      powerRatio,
      reason: 'enemy_stronger',
    };
  }

  // Proposer is clearly stronger, or balanced stalemate with war exhaustion / losing battles
  const willing =
    powerRatio <= 0.95 ||
    lostHomeRatio >= 0.15 ||
    targetWars >= 2 ||
    proposerWinningFronts > 0;

  return {
    canOffer: true,
    willing,
    extremeCase: false,
    targetStrength,
    proposerStrength,
    powerRatio,
    reason: willing ? 'willing' : 'enemy_stronger',
  };
}

export function performDiplomacyAction(
  state: GameState,
  actorId: NationId,
  targetId: NationId,
  action: DiplomacyAction
): GameState {
  if (actorId === targetId || state.nations[targetId].eliminated) return state;
  const actor = state.nations[actorId];
  const target = state.nations[targetId];
  const key = getRelationKey(actorId, targetId);
  const rel = { ...getRelation(state, actorId, targetId) };
  const logs = [...state.logs];
  const newsFeed = [...state.newsFeed];

  if (action === 'improve') {
    if (actor.commandPoints < 10) return state;
    rel.opinion = Math.min(100, rel.opinion + 25);
    return {
      ...state,
      nations: { ...state.nations, [actorId]: { ...actor, commandPoints: actor.commandPoints - 10 } },
      diplomacy: { ...state.diplomacy, [key]: rel },
    };
  }

  if (action === 'send_aid') {
    if (actor.supplies < 60 || rel.status === 'war') return state;
    rel.opinion = Math.min(100, rel.opinion + 20);
    return {
      ...state,
      nations: {
        ...state.nations,
        [actorId]: { ...actor, supplies: actor.supplies - 60 },
        [targetId]: { ...target, supplies: target.supplies + 60 },
      },
      diplomacy: { ...state.diplomacy, [key]: rel },
    };
  }

  if (action === 'nap') {
    if (actor.commandPoints < 15 || rel.status !== 'peace' || rel.opinion < -20) return state;
    if (isHumanNation(state, targetId) && actorId !== targetId) {
      const existingTargetOffer =
        state.diplomaticOffersByNation?.[targetId] ??
        (targetId === state.playerNationId ? state.diplomaticOffer : null);
      if (existingTargetOffer !== null) return state;
      if ((state.declinedOfferCooldowns?.[actorId] ?? -1) > state.day) return state;
      const offerObj = {
        id: nextId('dip'),
        fromNationId: actorId,
        kind: 'nap' as const,
      };
      return {
        ...state,
        paused: state.multiplayerMode ? state.paused : true,
        diplomaticOffer: targetId === state.playerNationId ? offerObj : state.diplomaticOffer,
        diplomaticOffersByNation: {
          ...(state.diplomaticOffersByNation || {}),
          [targetId]: offerObj,
        },
      };
    }
    rel.status = 'nap';
    rel.napDaysRemaining = 40;
    pushNews(
      newsFeed,
      state.day,
      `${actor.name} and ${target.name} signed a 40-day Non-Aggression Pact.`,
      `${getRuNationName(state, actorId)} и ${getRuNationName(state, targetId)} подписали пакт о ненападении.`,
      'info'
    );
    return {
      ...state,
      nations: { ...state.nations, [actorId]: { ...actor, commandPoints: actor.commandPoints - 15 } },
      diplomacy: { ...state.diplomacy, [key]: rel },
      newsFeed,
      logs: [
        {
          id: nextId('log'),
          day: state.day,
          dateLabel: formatGameDate(state.day),
          text: `${actor.name} and ${target.name} signed a 40-day Non-Aggression Pact.`,
          ruText: `${getRuNationName(state, actorId)} и ${getRuNationName(state, targetId)} подписали пакт о ненападении на 40 дней.`,
          tone: 'info' as const,
        },
        ...logs,
      ].slice(0, 30),
    };
  }

  if (action === 'alliance') {
    if (
      actor.commandPoints < 75 ||
      rel.status === 'war' ||
      rel.status === 'alliance' ||
      rel.opinion < 65 ||
      actor.puppetOf ||
      target.puppetOf
    ) {
      return state;
    }
    if (isHumanNation(state, targetId) && actorId !== targetId) {
      const existingTargetOffer =
        state.diplomaticOffersByNation?.[targetId] ??
        (targetId === state.playerNationId ? state.diplomaticOffer : null);
      if (existingTargetOffer !== null) return state;
      if ((state.declinedOfferCooldowns?.[actorId] ?? -1) > state.day) return state;
      const offerObj = {
        id: nextId('dip'),
        fromNationId: actorId,
        kind: 'alliance' as const,
      };
      return {
        ...state,
        paused: state.multiplayerMode ? state.paused : true,
        diplomaticOffer: targetId === state.playerNationId ? offerObj : state.diplomaticOffer,
        diplomaticOffersByNation: {
          ...(state.diplomaticOffersByNation || {}),
          [targetId]: offerObj,
        },
      };
    }
    rel.status = 'alliance';
    rel.opinion = Math.min(100, rel.opinion + 20);
    pushNews(
      newsFeed,
      state.day,
      `${actor.name} and ${target.name} formed a Military Alliance!`,
      `${getRuNationName(state, actorId)} и ${getRuNationName(state, targetId)} заключили военный союз!`,
      'victory'
    );
    return {
      ...state,
      campaignFlags:
        actorId === state.playerNationId || targetId === state.playerNationId
          ? { ...(state.campaignFlags || {}), hadAlliance: true }
          : state.campaignFlags,
      nations: { ...state.nations, [actorId]: { ...actor, commandPoints: actor.commandPoints - 75 } },
      diplomacy: { ...state.diplomacy, [key]: rel },
      newsFeed,
      logs: [
        {
          id: nextId('log'),
          day: state.day,
          dateLabel: formatGameDate(state.day),
          text: `${actor.name} and ${target.name} formed a Military Alliance!`,
          ruText: `${getRuNationName(state, actorId)} и ${getRuNationName(state, targetId)} заключили военный союз!`,
          tone: 'victory' as const,
        },
        ...logs,
      ].slice(0, 30),
    };
  }

  if (action === 'declare_war') {
    if (actor.puppetOf === targetId) return state;
    if (rel.status === 'war' || rel.status === 'alliance' || rel.status === 'nap') return state;
    if (actor.commandPoints < 10) return state;
    rel.status = 'war';
    rel.opinion = -100;

    const nextDiplomacy = { ...state.diplomacy, [key]: rel };
    let nextDivisions = state.divisions;
    let nextPuppetOf = state.puppetOf;
    let nextPuppetOffer = state.puppetOffer;
    let nextDiplomaticOffer = state.diplomaticOffer;
    const nextOffersByNation = state.diplomaticOffersByNation
      ? { ...state.diplomaticOffersByNation }
      : undefined;
    if (
      nextDiplomaticOffer &&
      ((nextDiplomaticOffer.fromNationId === actorId && targetId === state.playerNationId) ||
        (nextDiplomaticOffer.fromNationId === targetId && actorId === state.playerNationId))
    ) {
      nextDiplomaticOffer = null;
    }
    if (nextOffersByNation) {
      if (nextOffersByNation[targetId]?.fromNationId === actorId) {
        delete nextOffersByNation[targetId];
      }
      if (nextOffersByNation[actorId]?.fromNationId === targetId) {
        delete nextOffersByNation[actorId];
      }
    }
    let updatedActor: NationState = {
      ...actor,
      commandPoints: actor.commandPoints - 10,
      spirits: actor.spirits.map((s) => ({ ...s })),
      modifiers: { ...actor.modifiers },
    };

    const nextAttackAlerts = [...state.attackAlerts];
    const nextNotifiedWarAttackers = [...state.notifiedWarAttackers];
    if (isHumanNation(state, targetId)) {
      pushAttackAlert(
        nextAttackAlerts,
        nextNotifiedWarAttackers,
        state.day,
        actorId,
        'war_declared',
        undefined,
        undefined,
        targetId
      );
    }

    // Allies and Suzerain (overlord) of the defender honor defensive alliance!
    for (const otherId of Object.keys(state.nations) as NationId[]) {
      if (otherId === actorId || otherId === targetId || state.nations[otherId].eliminated) continue;
      const allyCheck = getRelation(state, otherId, targetId);
      const isOverlordOfTarget = target.puppetOf === otherId;
      const actorOtherRel = getRelation(state, actorId, otherId);
      if ((allyCheck.status === 'alliance' || isOverlordOfTarget) && actorOtherRel.status !== 'war') {
        const warKey = getRelationKey(actorId, otherId);
        nextDiplomacy[warKey] = { status: 'war', opinion: -90, napDaysRemaining: 0 };
        if (
          nextDiplomaticOffer &&
          ((actorId === state.playerNationId && nextDiplomaticOffer.fromNationId === otherId) ||
            (otherId === state.playerNationId && nextDiplomaticOffer.fromNationId === actorId))
        ) {
          nextDiplomaticOffer = null;
        }
        if (nextOffersByNation) {
          if (nextOffersByNation[otherId]?.fromNationId === actorId) {
            delete nextOffersByNation[otherId];
          }
          if (nextOffersByNation[actorId]?.fromNationId === otherId) {
            delete nextOffersByNation[actorId];
          }
        }
        if (actorOtherRel.status === 'alliance') {
          nextDivisions = evacuateForeignDivisions(
            state.provinces,
            state.nations,
            nextDivisions,
            actorId,
            otherId
          );
        }
        // If attacker was a puppet of the defending ally/overlord, break puppetry cleanly
        if (updatedActor.puppetOf === otherId) {
          const hadPuppetSpirit = updatedActor.spirits.some((s) => s.id === 'puppet_subject');
          updatedActor = {
            ...updatedActor,
            puppetOf: null,
            spirits: updatedActor.spirits.filter((s) => s.id !== 'puppet_subject'),
            modifiers: hadPuppetSpirit
              ? {
                  ...updatedActor.modifiers,
                  factoryOutput: updatedActor.modifiers.factoryOutput + 0.25,
                  defenseBonus: updatedActor.modifiers.defenseBonus - 0.15,
                }
              : updatedActor.modifiers,
          };
          if (actorId === state.playerNationId) {
            nextPuppetOf = null;
            nextPuppetOffer = null;
          }
        }
        if (isHumanNation(state, actorId)) {
          pushAttackAlert(
            nextAttackAlerts,
            nextNotifiedWarAttackers,
            state.day,
            otherId,
            'war_declared',
            undefined,
            undefined,
            actorId
          );
        }
        if (isHumanNation(state, otherId)) {
          pushAttackAlert(
            nextAttackAlerts,
            nextNotifiedWarAttackers,
            state.day,
            actorId,
            'war_declared',
            undefined,
            undefined,
            otherId
          );
        }
        logs.unshift({
          id: nextId('log'),
          day: state.day,
          dateLabel: formatGameDate(state.day),
          text: isOverlordOfTarget
            ? `${state.nations[otherId].name} stepped in to defend its puppet ${target.name}!`
            : `${state.nations[otherId].name} joined the war to defend ${target.name}!`,
          ruText: isOverlordOfTarget
            ? `${getRuNationName(state, otherId)} вступила в войну, защищая свою марионетку (${getRuNationName(state, targetId)})!`
            : `${getRuNationName(state, otherId)} вступила в войну на защиту страны ${getRuNationName(state, targetId)}!`,
          tone: 'warning',
        });
        pushNews(
          newsFeed,
          state.day,
          isOverlordOfTarget
            ? `${state.nations[otherId].name} enters the war to protect its puppet ${target.name}!`
            : `${state.nations[otherId].name} enters the war to defend ${target.name}!`,
          isOverlordOfTarget
            ? `${getRuNationName(state, otherId)} вступает в войну на защиту своей марионетки (${getRuNationName(state, targetId)})!`
            : `${getRuNationName(state, otherId)} вступает в войну на защиту страны ${getRuNationName(state, targetId)}!`,
          'warning'
        );
      }
    }

    logs.unshift({
      id: nextId('log'),
      day: state.day,
      dateLabel: formatGameDate(state.day),
      text: `${actor.name} declared war on ${target.name}!`,
      ruText: `${getRuNationName(state, actorId)} объявила войну стране ${getRuNationName(state, targetId)}!`,
      tone: actorId === state.playerNationId ? 'warning' : 'danger',
    });

    pushNews(
      newsFeed,
      state.day,
      `${actor.name} declared war on ${target.name}!`,
      `${getRuNationName(state, actorId)} объявила войну стране ${getRuNationName(state, targetId)}!`,
      'danger'
    );

    return {
      ...state,
      puppetOf: nextPuppetOf,
      puppetOffer: nextPuppetOffer,
      diplomaticOffer: nextDiplomaticOffer,
      diplomaticOffersByNation: nextOffersByNation,
      worldTension: Math.min(100, state.worldTension + 15),
      nations: { ...state.nations, [actorId]: updatedActor },
      diplomacy: nextDiplomacy,
      divisions: nextDivisions,
      newsFeed,
      attackAlerts: nextAttackAlerts,
      notifiedWarAttackers: nextNotifiedWarAttackers,
      logs: logs.slice(0, 30),
    };
  }

  if (action === 'break_alliance') {
    if (actor.puppetOf === targetId || target.puppetOf === actorId) return state;
    if (rel.status !== 'alliance' || actor.commandPoints < 15) return state;

    rel.status = 'peace';
    rel.opinion = Math.max(-100, rel.opinion - 45);
    rel.napDaysRemaining = 0;

    const nextDiplomacy = { ...state.diplomacy, [key]: rel };
    const nextDivisions = evacuateForeignDivisions(
      state.provinces,
      state.nations,
      state.divisions,
      actorId,
      targetId
    ).map((d) => {
      if (!d.moveOrder) return d;
      const destOwner = state.provinces[d.moveOrder.targetProvinceId]?.ownerId;
      if (
        (d.ownerId === actorId && destOwner === targetId) ||
        (d.ownerId === targetId && destOwner === actorId)
      ) {
        return { ...d, moveOrder: null };
      }
      return d;
    });

    logs.unshift({
      id: nextId('log'),
      day: state.day,
      dateLabel: formatGameDate(state.day),
      text: `${actor.name} broke their military alliance with ${target.name}.`,
      ruText: `${getRuNationName(state, actorId)} разорвала военный союз со страной ${getRuNationName(state, targetId)}.`,
      tone: 'warning',
    });

    pushNews(
      newsFeed,
      state.day,
      `${actor.name} dissolved its military alliance with ${target.name}!`,
      `${getRuNationName(state, actorId)} разорвала военный союз со страной ${getRuNationName(state, targetId)}!`,
      'warning'
    );

    return {
      ...state,
      nations: { ...state.nations, [actorId]: { ...actor, commandPoints: actor.commandPoints - 15 } },
      diplomacy: nextDiplomacy,
      divisions: nextDivisions,
      newsFeed,
      logs: logs.slice(0, 30),
    };
  }

  if (action === 'propose_peace') {
    if (rel.status !== 'war' || actor.commandPoints < 20) return state;
    const evaluation = evaluatePeaceOffer(state, actorId, targetId);
    if (!evaluation.willing) return state;

    rel.status = 'peace';
    rel.opinion = Math.max(-35, Math.min(0, rel.opinion + 45));
    rel.napDaysRemaining = 0;

    const nextDiplomacy = { ...state.diplomacy, [key]: rel };
    const nextBattles = state.battles.filter(
      (b) =>
        !(
          (b.attackerNationId === actorId && b.defenderNationId === targetId) ||
          (b.attackerNationId === targetId && b.defenderNationId === actorId)
        )
    );
    const nextDivisions = evacuateForeignDivisions(
      state.provinces,
      state.nations,
      state.divisions,
      actorId,
      targetId
    ).map((d) => {
      if (!d.moveOrder) return d;
      const destOwner = state.provinces[d.moveOrder.targetProvinceId]?.ownerId;
      if (
        (d.ownerId === actorId && destOwner === targetId) ||
        (d.ownerId === targetId && destOwner === actorId)
      ) {
        return { ...d, moveOrder: null };
      }
      return d;
    });

    logs.unshift({
      id: nextId('log'),
      day: state.day,
      dateLabel: formatGameDate(state.day),
      text: `${actor.name} and ${target.name} signed a peace treaty.`,
      ruText: `${getRuNationName(state, actorId)} и ${getRuNationName(state, targetId)} подписали мирный договор.`,
      tone: 'victory',
    });

    pushNews(
      newsFeed,
      state.day,
      `${actor.name} and ${target.name} signed a peace treaty.`,
      `${getRuNationName(state, actorId)} и ${getRuNationName(state, targetId)} подписали мирный договор.`,
      'victory'
    );

    return {
      ...state,
      puppetOffer: state.puppetOffer?.overlordNationId === targetId ? null : state.puppetOffer,
      nations: { ...state.nations, [actorId]: { ...actor, commandPoints: actor.commandPoints - 20 } },
      diplomacy: nextDiplomacy,
      battles: nextBattles,
      divisions: nextDivisions,
      newsFeed,
      attackAlerts: state.attackAlerts.filter(
        (a) => a.attackerNationId !== targetId && a.attackerNationId !== actorId
      ),
      notifiedWarAttackers: state.notifiedWarAttackers.filter(
        (nid) => nid !== targetId && nid !== actorId
      ),
      logs: logs.slice(0, 30),
    };
  }

  if (action === 'uprising') {
    if (actor.puppetOf !== targetId) return state;
    if (actor.commandPoints < 25) return state;

    const hasPuppetSpirit = actor.spirits.some((s) => s.id === 'puppet_subject');
    const nextActor: NationState = {
      ...actor,
      puppetOf: null,
      commandPoints: actor.commandPoints - 25,
      spirits: actor.spirits.filter((s) => s.id !== 'puppet_subject'),
      modifiers: hasPuppetSpirit
        ? {
            ...actor.modifiers,
            factoryOutput: actor.modifiers.factoryOutput + 0.25,
            defenseBonus: actor.modifiers.defenseBonus - 0.15,
          }
        : actor.modifiers,
    };

    const nextDiplomacy = {
      ...state.diplomacy,
      [key]: { status: 'war' as const, opinion: -100, napDaysRemaining: 0 },
    };

    const nextDivisions = evacuateForeignDivisions(
      state.provinces,
      state.nations,
      state.divisions,
      actorId,
      targetId
    );

    const actorOwned = Object.values(state.provinces).filter((p) => p.ownerId === actorId);
    const spawnProv =
      (nextActor.capitalProvinceId &&
        state.provinces[nextActor.capitalProvinceId]?.ownerId === actorId &&
        state.provinces[nextActor.capitalProvinceId]) ||
      actorOwned[0];

    if (spawnProv) {
      nextDivisions.push({
        id: nextId('div'),
        name: `${nextActor.adjective} Liberation INF`,
        ownerId: actorId,
        provinceId: spawnProv.id,
        type: 'infantry',
        hp: 100,
        org: 90,
        entrenched: 5,
        moveOrder: null,
      });
    }

    let nextAttackAlerts = [...state.attackAlerts];
    let nextNotifiedWarAttackers = [...state.notifiedWarAttackers];
    if (isHumanNation(state, actorId)) {
      pushAttackAlert(
        nextAttackAlerts,
        nextNotifiedWarAttackers,
        state.day,
        targetId,
        'war_declared',
        undefined,
        undefined,
        actorId
      );
    }
    if (isHumanNation(state, targetId)) {
      nextAttackAlerts = nextAttackAlerts.filter(
        (a) => !(a.attackerNationId === actorId && (a.overlordNationId || a.targetNationId) === targetId)
      );
      nextNotifiedWarAttackers = nextNotifiedWarAttackers.filter((nid) => {
        const raw = String(nid);
        return raw !== actorId && raw !== `${actorId}->${targetId}`;
      });
      pushAttackAlert(
        nextAttackAlerts,
        nextNotifiedWarAttackers,
        state.day,
        actorId,
        'puppet_rebellion',
        spawnProv?.id,
        targetId,
        targetId
      );
    }

    logs.unshift({
      id: nextId('log'),
      day: state.day,
      dateLabel: formatGameDate(state.day),
      text: `${actor.name} declared an uprising against suzerain ${target.name}!`,
      ruText: `${getRuNationName(state, actorId)} подняла восстание против сюзерена (${getRuNationName(state, targetId)})!`,
      tone: actorId === state.playerNationId || targetId === state.playerNationId ? 'danger' : 'warning',
    });

    pushNews(
      newsFeed,
      state.day,
      `${actor.name} launched an uprising against suzerain ${target.name}!`,
      `${getRuNationName(state, actorId)} подняла восстание против сюзерена (${getRuNationName(state, targetId)})!`,
      'danger'
    );

    let nextState: GameState = {
      ...state,
      puppetOf: actorId === state.playerNationId ? null : state.puppetOf,
      puppetOffer: actorId === state.playerNationId ? null : state.puppetOffer,
      campaignFlags:
        actorId === state.playerNationId
          ? { ...(state.campaignFlags || {}), wasPuppet: true, rebelledFromOverlord: true }
          : state.campaignFlags,
      diplomaticOffer:
        actorId === state.playerNationId && state.diplomaticOffer?.fromNationId === targetId
          ? null
          : state.diplomaticOffer,
      worldTension: Math.min(100, state.worldTension + 12),
      nations: {
        ...state.nations,
        [actorId]: nextActor,
      },
      diplomacy: nextDiplomacy,
      divisions: nextDivisions,
      newsFeed,
      attackAlerts: nextAttackAlerts,
      notifiedWarAttackers: nextNotifiedWarAttackers,
      logs: logs.slice(0, 30),
    };

    // Suzerain immediately counter-attacks in turn
    const suzerainBorderProvs = Object.values(nextState.provinces).filter(
      (p) =>
        p.ownerId === targetId &&
        p.neighbors.some((nid) => nextState.provinces[nid]?.ownerId === actorId)
    );

    for (const sProv of suzerainBorderProvs) {
      const idleHere = nextState.divisions.filter(
        (d) => d.ownerId === targetId && d.provinceId === sProv.id && !d.moveOrder
      );
      if (idleHere.length === 0) continue;
      const enemyNeighborId = sProv.neighbors.find(
        (nid) => nextState.provinces[nid]?.ownerId === actorId
      );
      if (!enemyNeighborId) continue;

      const attackersToSend =
        idleHere.length >= 2
          ? idleHere.slice(0, idleHere.length - 1).map((d) => d.id)
          : idleHere.map((d) => d.id);
      nextState = orderDivisionsMove(nextState, sProv.id, enemyNeighborId, attackersToSend, targetId);
    }

    return nextState;
  }

  return state;
}

function applyFocusCompletion(
  state: GameState,
  nationId: NationId,
  focusId: string,
  logs: GameLogEvent[]
): void {
  const nation = state.nations[nationId];
  const node = NATIONAL_FOCUSES.find((f) => f.id === focusId);
  if (!node) return;

  const capitalId = state.provinces[nation.capitalProvinceId]?.ownerId === nationId
    ? nation.capitalProvinceId
    : Object.values(state.provinces).find((p) => p.ownerId === nationId)?.id;

  // Check if this focus removes a negative National Spirit
  nation.spirits = nation.spirits.filter((sp) => {
    if (sp.removableByFocusId === focusId) {
      compensateRemovedInitialSpirit(nation, sp.id);
      if (nationId === state.playerNationId) {
        const ruSpiritName = SPIRIT_TEXT_RU[sp.id]?.name || sp.name;
        logs.unshift({
          id: nextId('log'),
          day: state.day,
          dateLabel: formatGameDate(state.day),
          text: `Negative National Spirit "${sp.name}" removed!`,
          ruText: `Негативный национальный дух «${ruSpiritName}» снят!`,
          tone: 'victory',
        });
      }
      return false;
    }
    return true;
  });

  if (focusId === 'econ_1') {
    if (capitalId) state.provinces[capitalId].factories = Math.min(6, state.provinces[capitalId].factories + 2);
    nation.supplies += 100;
    nation.stability = Math.min(100, (nation.stability ?? 70) + 4);
    grantNationSpiritInPlace(
      nation,
      {
        id: 'sp_war_mobilization',
        name: 'War Mobilization Surge',
        polarity: 'positive',
        source: 'focus',
        sourceLabel: node.title,
        effectSummary: '+12% Factory Output',
        description: 'Converted civilian workshops run extra defense contracts during early mobilization.',
        modifierDeltas: { factoryOutput: 0.12 },
      },
      state.day,
      35
    );
  } else if (focusId === 'econ_2') {
    nation.modifiers.factoryOutput += 0.2;
    nation.modifiers.trainingSpeedMod -= 0.15;
    nation.commandPoints += 20;
  } else if (focusId === 'econ_3') {
    nation.modifiers.extraResearchSlot = true;
    nation.supplies += 140;
    nation.stability = Math.min(100, (nation.stability ?? 70) + 3);
  } else if (focusId === 'econ_4') {
    nation.modifiers.factoryOutput += 0.32;
    nation.modifiers.trainingSpeedMod -= 0.1;
    nation.supplies += 150;
    if (capitalId) {
      state.provinces[capitalId].factories = Math.min(6, state.provinces[capitalId].factories + 2);
    }
    grantNationSpiritInPlace(
      nation,
      {
        id: 'sp_three_shift_surge',
        name: 'Three-Shift Industrial Surge',
        polarity: 'mixed',
        source: 'focus',
        sourceLabel: node.title,
        effectSummary: '+16% Factory Output · +12% Training Time',
        description: 'Around-the-clock heavy shifts maximize shell production while absorbing skilled labor.',
        modifierDeltas: { factoryOutput: 0.16, trainingSpeedMod: 0.12 },
      },
      state.day,
      45
    );
  } else if (focusId === 'econ_4b') {
    nation.modifiers.factoryOutput += 0.18;
    nation.modifiers.defenseBonus += 0.2;
    nation.supplies += 220;
    nation.stability = Math.min(100, (nation.stability ?? 70) + 6);
    const hubTargets = Object.values(state.provinces)
      .filter((p) => p.ownerId === nationId && (p.supplyHubLevel || 0) < 2)
      .sort((a, b) => b.victoryPoints - a.victoryPoints)
      .slice(0, 2);
    for (const hpProv of hubTargets) {
      hpProv.supplyHubLevel = Math.min(2, (hpProv.supplyHubLevel || 0) + 1);
    }
    grantNationSpiritInPlace(
      nation,
      {
        id: 'sp_dispersed_civil_def',
        name: 'Dispersed Civil Defense',
        polarity: 'positive',
        source: 'focus',
        sourceLabel: node.title,
        effectSummary: '+12% Defense · +10% Casualty Reduction',
        description: 'Decentralized depots and hardened shelters keep supply lines resilient under attack.',
        modifierDeltas: { defenseBonus: 0.12, casualtyReduction: 0.10 },
      },
      state.day,
      45
    );
  } else if (focusId === 'econ_5') {
    nation.modifiers.factoryOutput += 0.25;
    nation.modifiers.breakthroughBonus = (nation.modifiers.breakthroughBonus || 0) + 0.15;
    nation.supplies += 250;
    const targets = Object.values(state.provinces)
      .filter((p) => p.ownerId === nationId && p.factories < 6)
      .sort((a, b) => b.victoryPoints - a.victoryPoints)
      .slice(0, 2);
    for (const tp of targets) {
      tp.factories = Math.min(6, tp.factories + 1);
    }
  } else if (focusId === 'mil_1') {
    nation.manpower += 4000;
    if (capitalId) {
      for (let i = 1; i <= 2; i++) {
        state.divisions.push({
          id: nextId('div'),
          name: `${nation.adjective} Reserve ${i}. INF`,
          ownerId: nationId,
          provinceId: capitalId,
          type: 'infantry',
          hp: 100,
          org: 100,
          entrenched: 0,
          moveOrder: null,
        });
      }
    }
  } else if (focusId === 'mil_2') {
    nation.modifiers.armorAttack += 0.22;
    nation.modifiers.breakthroughBonus = (nation.modifiers.breakthroughBonus || 0) + 0.15;
    if (capitalId) {
      state.divisions.push({
        id: nextId('div'),
        name: `${nation.adjective} Vanguard TNK`,
        ownerId: nationId,
        provinceId: capitalId,
        type: 'armor',
        hp: 100,
        org: 100,
        entrenched: 0,
        moveOrder: null,
      });
    }
  } else if (focusId === 'mil_3') {
    nation.modifiers.marchSpeedMod = (nation.modifiers.marchSpeedMod || 0) + 0.22;
    nation.modifiers.breakthroughBonus = (nation.modifiers.breakthroughBonus || 0) + 0.2;
    nation.modifiers.armorAttack += 0.18;
    nation.modifiers.crossingPenaltyReduction =
      (nation.modifiers.crossingPenaltyReduction || 0) + 0.3;
    if (capitalId) {
      state.divisions.push({
        id: nextId('div'),
        name: `${nation.adjective} Blitz TNK`,
        ownerId: nationId,
        provinceId: capitalId,
        type: 'armor',
        hp: 100,
        org: 100,
        entrenched: 0,
        moveOrder: null,
      });
    }
    grantNationSpiritInPlace(
      nation,
      {
        id: 'sp_blitzkrieg_tempo',
        name: 'Blitzkrieg Tempo',
        polarity: 'mixed',
        source: 'focus',
        sourceLabel: node.title,
        effectSummary: '+18% March Speed · +12% Breakthrough · -6% Defense',
        description: 'Relentless forward spearheads accelerate encirclements while leaving flanks lightly held.',
        modifierDeltas: { marchSpeedMod: 0.18, breakthroughBonus: 0.12, defenseBonus: -0.06 },
      },
      state.day,
      40
    );
  } else if (focusId === 'mil_3b') {
    nation.modifiers.defenseBonus += 0.25;
    nation.modifiers.artillerySupport += 0.15;
    nation.stability = Math.min(100, (nation.stability ?? 70) + 10);
    const fortTargets = Object.values(state.provinces)
      .filter((p) => p.ownerId === nationId && p.fortLevel < 3)
      .sort((a, b) => b.victoryPoints - a.victoryPoints)
      .slice(0, 2);
    for (const fp of fortTargets) {
      fp.fortLevel = Math.min(3, fp.fortLevel + 1);
    }
    if (capitalId) {
      state.provinces[capitalId].radarLevel = Math.min(2, (state.provinces[capitalId].radarLevel || 0) + 1);
    }
    grantNationSpiritInPlace(
      nation,
      {
        id: 'sp_citadel_posture',
        name: 'Citadel Posture',
        polarity: 'mixed',
        source: 'focus',
        sourceLabel: node.title,
        effectSummary: '+18% Defense · +10% Artillery Support · -8% March Speed',
        description: 'Interlocking fortress sectors anchor borders firmly while slowing offensive redeployment.',
        modifierDeltas: { defenseBonus: 0.18, artillerySupport: 0.10, marchSpeedMod: -0.08 },
      },
      state.day,
      45
    );
  } else if (focusId === 'mil_4') {
    nation.modifiers.infantryAttack += 0.15;
    nation.modifiers.armorAttack += 0.15;
    nation.manpower += 2500;
    for (const d of state.divisions) {
      if (d.ownerId === nationId) {
        d.org = 100;
      }
    }
    if (capitalId) {
      state.divisions.push(
        {
          id: nextId('div'),
          name: `${nation.adjective} Guard TNK`,
          ownerId: nationId,
          provinceId: capitalId,
          type: 'armor',
          hp: 100,
          org: 100,
          entrenched: 0,
          moveOrder: null,
        },
        {
          id: nextId('div'),
          name: `${nation.adjective} Siege ART`,
          ownerId: nationId,
          provinceId: capitalId,
          type: 'artillery',
          hp: 100,
          org: 100,
          entrenched: 0,
          moveOrder: null,
        }
      );
    }
  } else if (focusId === 'mil_5') {
    nation.modifiers.breakthroughBonus = (nation.modifiers.breakthroughBonus || 0) + 0.2;
    nation.modifiers.infantryAttack += 0.15;
    nation.modifiers.armorAttack += 0.15;
    nation.modifiers.defenseBonus += 0.15;
    nation.manpower += 5000;
    for (const d of state.divisions) {
      if (d.ownerId === nationId) {
        d.hp = Math.min(100, d.hp + 25);
        d.org = Math.min(100, d.org + 25);
      }
    }
  } else if (focusId === 'dip_1') {
    nation.commandPoints += 40;
    nation.modifiers.commandPointsDaily = (nation.modifiers.commandPointsDaily || 0) + 1.5;
    for (const oid of Object.keys(state.nations) as NationId[]) {
      if (oid === nationId || state.nations[oid].eliminated) continue;
      const key = getRelationKey(nationId, oid);
      const rel = { ...getRelation(state, nationId, oid) };
      if (rel.status !== 'war') {
        rel.opinion = Math.min(100, rel.opinion + 10);
        state.diplomacy[key] = rel;
      }
    }
  } else if (focusId === 'dip_2') {
    nation.supplies += 200;
    nation.manpower += 2000;
    nation.stability = Math.min(100, (nation.stability ?? 70) + 5);
  } else if (focusId === 'dip_3') {
    nation.commandPoints += 55;
    nation.modifiers.factoryOutput += 0.15;
    for (const oid of Object.keys(state.nations) as NationId[]) {
      if (oid === nationId || state.nations[oid].eliminated) continue;
      const key = getRelationKey(nationId, oid);
      const rel = { ...getRelation(state, nationId, oid) };
      if (rel.status !== 'war') {
        rel.opinion = Math.min(100, rel.opinion + 25);
        state.diplomacy[key] = rel;
      }
    }
    if (capitalId) {
      state.divisions.push({
        id: nextId('div'),
        name: `${nation.adjective} Coalition INF`,
        ownerId: nationId,
        provinceId: capitalId,
        type: 'infantry',
        hp: 100,
        org: 100,
        entrenched: 10,
        moveOrder: null,
      });
    }
    grantNationSpiritInPlace(
      nation,
      {
        id: 'sp_coalition_pact',
        name: 'Coalition Pact Charter',
        polarity: 'positive',
        source: 'focus',
        sourceLabel: node.title,
        effectSummary: '+0.8 Daily CP · +8% Factory Output',
        description: 'Allied liaison staffs and trade corridors fortify command initiative and arms supply.',
        modifierDeltas: { commandPointsDaily: 0.8, factoryOutput: 0.08 },
      },
      state.day,
      45
    );
  } else if (focusId === 'dip_3b') {
    nation.commandPoints += 35;
    nation.modifiers.breakthroughBonus = (nation.modifiers.breakthroughBonus || 0) + 0.2;
    state.worldTension = Math.min(100, state.worldTension + 6);

    const ownedProvs = Object.values(state.provinces).filter((p) => p.ownerId === nationId);
    const borderTargets = new Set<string>();
    for (const p of ownedProvs) {
      for (const nId of p.neighbors) borderTargets.add(nId);
    }
    const annexable = Array.from(borderTargets)
      .map((pid) => state.provinces[pid])
      .filter((p): p is Province => {
        if (!p || p.ownerId === nationId || p.isCapital || p.victoryPoints > 4) return false;
        if (isHumanNation(state, p.ownerId)) return false;
        const ownerDivs = state.divisions.some((d) => d.provinceId === p.id && !d.embarkedMissionId);
        if (ownerDivs) return false;
        const rel = getRelation(state, nationId, p.ownerId);
        return rel.status !== 'alliance' && rel.status !== 'nap';
      })
      .sort((a, b) => a.victoryPoints - b.victoryPoints);

    if (annexable.length > 0) {
      const seized = annexable[0];
      const victimId = seized.ownerId;
      seized.ownerId = nationId;
      seized.isCapital = false;
      const relKey = getRelationKey(nationId, victimId);
      const rel = { ...getRelation(state, nationId, victimId) };
      rel.opinion = Math.max(-100, rel.opinion - 45);
      state.diplomacy[relKey] = rel;
      pushNews(
        state.newsFeed,
        state.day,
        `${nation.name} forces ${state.nations[victimId].name} to cede ${seized.name} via territorial ultimatum!`,
        `${getRuNationName(state, nationId)} вынудила страну ${getRuNationName(state, victimId)} уступить ${getRuProvinceName(seized)} по ультиматуму!`,
        'warning'
      );
    } else if (capitalId) {
      for (let i = 1; i <= 2; i++) {
        state.divisions.push({
          id: nextId('div'),
          name: `${nation.adjective} Shock ${i}. INF`,
          ownerId: nationId,
          provinceId: capitalId,
          type: 'infantry',
          hp: 100,
          org: 100,
          entrenched: 0,
          moveOrder: null,
        });
      }
    }
    grantNationSpiritInPlace(
      nation,
      {
        id: 'sp_brinkmanship',
        name: 'Aggressive Brinkmanship',
        polarity: 'mixed',
        source: 'focus',
        sourceLabel: node.title,
        effectSummary: '+12% Breakthrough · -12% Manpower Growth',
        description: 'Coercive diplomacy emboldens shock troops while sparking domestic mobilization fatigue.',
        modifierDeltas: { breakthroughBonus: 0.12, manpowerGrowthMod: -0.12 },
      },
      state.day,
      40
    );
  } else if (focusId === 'dip_4') {
    const ownedPorts = Object.values(state.provinces)
      .filter((p) => p.ownerId === nationId && isCoastalProvince(p.id))
      .sort((a, b) => (b.isCapital ? 100 : b.victoryPoints) - (a.isCapital ? 100 : a.victoryPoints));
    const curUpgrades: FleetUpgrades = nation.fleetUpgrades || { hull: 0, firepower: 0, transport: 0 };
    nation.fleetUpgrades = {
      ...curUpgrades,
      firepower: Math.min(FLEET_UPGRADE_CONFIG.firepower.maxLevel, (curUpgrades.firepower || 0) + 1),
    };
    if (ownedPorts.length > 0) {
      const port = ownedPorts[0];
      const spawnClasses: ShipType[] = ['cruiser', 'destroyer', 'transport'];
      for (const st of spawnClasses) {
        const bp = SHIP_BLUEPRINTS[st];
        state.ships.push({
          id: nextId('ship'),
          name: `${nation.adjective} Admiralty ${bp.shortLabel}`,
          ownerId: nationId,
          provinceId: port.id,
          shipType: st,
          hp: getShipMaxHp(st, nation.fleetUpgrades),
        });
      }
    } else {
      nation.commandPoints += 50;
      if (capitalId) {
        for (let i = 1; i <= 2; i++) {
          state.divisions.push({
            id: nextId('div'),
            name: `${nation.adjective} Admiralty ${i}. ART`,
            ownerId: nationId,
            provinceId: capitalId,
            type: 'artillery',
            hp: 100,
            org: 100,
            entrenched: 0,
            moveOrder: null,
          });
        }
      }
    }
  } else if (focusId === 'dip_5') {
    nation.commandPoints += 65;
    nation.modifiers.commandPointsDaily = (nation.modifiers.commandPointsDaily || 0) + 1.5;
    nation.modifiers.casualtyReduction += 0.25;
    nation.modifiers.trainingSpeedMod -= 0.15;
    nation.stability = Math.min(100, (nation.stability ?? 70) + 10);
  } else if (focusId === 'spec_1') {
    nation.modifiers.defenseBonus += 0.12;
    nation.commandPoints += 25;
    if (capitalId) {
      for (let i = 1; i <= 2; i++) {
        state.divisions.push({
          id: nextId('div'),
          name: `${nation.adjective} Phantom ${i}. INF`,
          ownerId: nationId,
          provinceId: capitalId,
          type: 'infantry',
          hp: 100,
          org: 100,
          entrenched: 10,
          moveOrder: null,
        });
      }
    }
  } else if (focusId === 'spec_2') {
    nation.supplies += 180;
    nation.commandPoints += 30;
    for (const div of state.divisions) {
      if (div.ownerId !== nationId && getRelation(state, nationId, div.ownerId).status === 'war') {
        div.org = Math.max(20, div.org - 25);
      }
    }
    if (isHumanNation(state, nationId)) {
      pushNews(
        state.newsFeed,
        state.day,
        `Sabotage cells disrupt enemy supply lines across ${nation.name}'s front!`,
        `Диверсанты страны ${getRuNationName(state, nationId)} нарушили снабжение на вражеском фронте!`,
        'victory'
      );
    }
  } else if (focusId === 'spec_3') {
    nation.modifiers.marchSpeedMod = (nation.modifiers.marchSpeedMod || 0) + 0.25;
    nation.modifiers.breakthroughBonus = (nation.modifiers.breakthroughBonus || 0) + 0.2;
    nation.modifiers.crossingPenaltyReduction =
      (nation.modifiers.crossingPenaltyReduction || 0) + 0.5;
    if (capitalId) {
      state.divisions.push({
        id: nextId('div'),
        name: `${nation.adjective} Lightning TNK`,
        ownerId: nationId,
        provinceId: capitalId,
        type: 'armor',
        hp: 100,
        org: 100,
        entrenched: 0,
        moveOrder: null,
      });
    }
  } else if (focusId === 'spec_3b') {
    nation.supplies += 200;
    for (const div of state.divisions) {
      if (div.ownerId !== nationId && getRelation(state, nationId, div.ownerId).status === 'war') {
        div.org = Math.max(15, div.org - 30);
        div.hp = Math.max(30, div.hp - 18);
      }
    }
    const ownedProvs = Object.values(state.provinces).filter((p) => p.ownerId === nationId);
    let damagedFort = false;
    for (const p of ownedProvs) {
      if (damagedFort) break;
      for (const adjId of p.neighbors) {
        const adj = state.provinces[adjId];
        if (adj && adj.ownerId !== nationId && adj.fortLevel > 0 && getRelation(state, nationId, adj.ownerId).status === 'war') {
          adj.fortLevel = Math.max(0, adj.fortLevel - 1);
          damagedFort = true;
          break;
        }
      }
    }
    if (capitalId) {
      for (let i = 1; i <= 2; i++) {
        state.divisions.push({
          id: nextId('div'),
          name: `${nation.adjective} Partisan ${i}. INF`,
          ownerId: nationId,
          provinceId: capitalId,
          type: 'infantry',
          hp: 100,
          org: 95,
          entrenched: 5,
          moveOrder: null,
        });
      }
    }
    pushNews(
      state.newsFeed,
      state.day,
      `Fifth column uprisings erupt behind enemy lines in support of ${nation.name}!`,
      `Восстания пятой колонны вспыхнули в тылу противников страны ${getRuNationName(state, nationId)}!`,
      'warning'
    );
    grantNationSpiritInPlace(
      nation,
      {
        id: 'sp_clandestine_blowback',
        name: 'Clandestine Blowback',
        polarity: 'mixed',
        source: 'focus',
        sourceLabel: node.title,
        effectSummary: '+12% Infantry Attack · -10% Factory Output',
        description: 'Covert operations bolster partisan raids while strict security checks slow domestic factories.',
        modifierDeltas: { infantryAttack: 0.12, factoryOutput: -0.10 },
      },
      state.day,
      35
    );
  } else if (focusId === 'spec_4') {
    nation.modifiers.artillerySupport += 0.28;
    nation.modifiers.armorAttack += 0.2;
    nation.supplies += 220;
    nation.manpower += 3000;
    if (capitalId) {
      state.divisions.push({
        id: nextId('div'),
        name: `${nation.adjective} Rocket ART`,
        ownerId: nationId,
        provinceId: capitalId,
        type: 'artillery',
        hp: 100,
        org: 100,
        entrenched: 0,
        moveOrder: null,
      });
    }
    grantNationSpiritInPlace(
      nation,
      {
        id: 'sp_experimental_ordnance',
        name: 'Experimental Ordnance',
        polarity: 'positive',
        source: 'focus',
        sourceLabel: node.title,
        effectSummary: '+16% Artillery Support · +12% Armor Attack',
        description: 'Prototype rocket salvos and heavy munitions supercharge frontline firepower.',
        modifierDeltas: { artillerySupport: 0.16, armorAttack: 0.12 },
      },
      state.day,
      40
    );
  } else if (focusId === 'spec_5') {
    nation.modifiers.defenseBonus += 0.22;
    nation.modifiers.artillerySupport += 0.25;
    nation.stability = Math.min(100, (nation.stability ?? 70) + 8);
    const fortTargets = Object.values(state.provinces)
      .filter((p) => p.ownerId === nationId && p.fortLevel < 3)
      .sort((a, b) => b.victoryPoints - a.victoryPoints)
      .slice(0, 2);
    for (const fp of fortTargets) {
      fp.fortLevel = Math.min(3, fp.fortLevel + 1);
      fp.radarLevel = Math.min(2, (fp.radarLevel || 0) + 1);
    }
  }

  if (isHumanNation(state, nationId)) {
    const ruFocus = FOCUS_TEXT_RU[focusId];
    logs.unshift({
      id: nextId('log'),
      day: state.day,
      dateLabel: formatGameDate(state.day),
      text: `Focus completed: ${node.title} (${node.rewardText}).`,
      ruText: `Фокус завершён: ${ruFocus?.title || node.title} (${ruFocus?.rewardText || node.rewardText}).`,
      tone: 'victory',
    });
  }
}

function applyTechCompletion(
  state: GameState,
  nationId: NationId,
  techId: string,
  logs: GameLogEvent[]
): void {
  const nation = state.nations[nationId];
  const tech = TECH_ITEMS.find((t) => t.id === techId);
  if (!tech) return;

  if (techId === 'tech_rifles') {
    nation.modifiers.infantryAttack += 0.22;
  } else if (techId === 'tech_anti_tank') {
    nation.modifiers.infantryAttack += 0.18;
    nation.modifiers.breakthroughBonus = (nation.modifiers.breakthroughBonus || 0) + 0.15;
  } else if (techId === 'tech_tanks') {
    nation.modifiers.armorAttack += 0.28;
  } else if (techId === 'tech_heavy_armor') {
    nation.modifiers.armorAttack += 0.30;
    nation.modifiers.defenseBonus += 0.12;
    nation.modifiers.marchSpeedMod = (nation.modifiers.marchSpeedMod || 0) - 0.12;
  } else if (techId === 'tech_arty') {
    nation.modifiers.artillerySupport += 0.28;
  } else if (techId === 'tech_rocket_arty') {
    nation.modifiers.artillerySupport += 0.25;
    nation.modifiers.breakthroughBonus = (nation.modifiers.breakthroughBonus || 0) + 0.15;
    nation.modifiers.factoryOutput -= 0.10;
  } else if (techId === 'tech_industry') {
    nation.modifiers.factoryOutput += 0.28;
  } else if (techId === 'tech_assembly') {
    nation.modifiers.factoryOutput += 0.22;
    nation.modifiers.trainingSpeedMod -= 0.18;
  } else if (techId === 'tech_medicine') {
    nation.modifiers.casualtyReduction += 0.32;
  } else if (techId === 'tech_conscription_law') {
    nation.modifiers.manpowerGrowthMod += 0.35;
    nation.modifiers.trainingSpeedMod -= 0.12;
    nation.modifiers.factoryOutput -= 0.15;
  } else if (techId === 'tech_engineering') {
    nation.modifiers.marchSpeedMod = (nation.modifiers.marchSpeedMod || 0) + 0.15;
    nation.modifiers.crossingPenaltyReduction =
      (nation.modifiers.crossingPenaltyReduction || 0) + 0.15;
  } else if (techId === 'tech_synthetic_fuel') {
    nation.modifiers.marchSpeedMod = (nation.modifiers.marchSpeedMod || 0) + 0.15;
    nation.modifiers.factoryOutput += 0.15;
    nation.modifiers.manpowerGrowthMod -= 0.10;
  } else if (techId === 'tech_combined') {
    nation.modifiers.combinedArmsBonus += 0.18;
  } else if (techId === 'tech_encryption') {
    nation.modifiers.defenseBonus += 0.15;
    nation.modifiers.commandPointsDaily = (nation.modifiers.commandPointsDaily || 0) + 1;
  } else if (techId === 'tech_blitz_doctrine') {
    nation.modifiers.infantryAttack += 0.15;
    nation.modifiers.armorAttack += 0.15;
    nation.modifiers.marchSpeedMod = (nation.modifiers.marchSpeedMod || 0) + 0.20;
    nation.modifiers.defenseBonus -= 0.10;
    nation.modifiers.casualtyReduction -= 0.12;
  } else if (techId === 'tech_shock_waves') {
    nation.modifiers.infantryAttack += 0.20;
    nation.modifiers.trainingSpeedMod -= 0.18;
    nation.modifiers.armorAttack -= 0.08;
    nation.modifiers.casualtyReduction -= 0.15;
  } else if (techId === 'tech_mechanized') {
    nation.modifiers.infantryAttack += 0.20;
    nation.modifiers.marchSpeedMod = (nation.modifiers.marchSpeedMod || 0) + 0.20;
  } else if (techId === 'tech_super_heavy_armor') {
    nation.modifiers.armorAttack += 0.25;
    nation.modifiers.breakthroughBonus = (nation.modifiers.breakthroughBonus || 0) + 0.20;
    nation.modifiers.factoryOutput -= 0.10;
  } else if (techId === 'tech_precision_arty') {
    nation.modifiers.artillerySupport += 0.25;
    nation.modifiers.defenseBonus += 0.15;
  } else if (techId === 'tech_dispersed_industry') {
    nation.modifiers.factoryOutput += 0.25;
    nation.modifiers.defenseBonus += 0.12;
  } else if (techId === 'tech_amphibious_corps') {
    nation.modifiers.crossingPenaltyReduction =
      (nation.modifiers.crossingPenaltyReduction || 0) + 0.30;
    nation.modifiers.breakthroughBonus = (nation.modifiers.breakthroughBonus || 0) + 0.15;
  } else if (techId === 'tech_grand_battleplan') {
    nation.modifiers.combinedArmsBonus += 0.20;
    nation.modifiers.defenseBonus += 0.18;
    nation.modifiers.commandPointsDaily = (nation.modifiers.commandPointsDaily || 0) + 1;
    nation.modifiers.marchSpeedMod = (nation.modifiers.marchSpeedMod || 0) - 0.10;
  }

  if (nationId === state.playerNationId) {
    const summary = tech.debuffText ? `${tech.effectText} | ${tech.debuffText}` : tech.effectText;
    const ruTech = TECH_TEXT_RU[techId];
    const ruSummary = ruTech
      ? ruTech.debuffText
        ? `${ruTech.effectText} | ${ruTech.debuffText}`
        : ruTech.effectText
      : summary;
    logs.unshift({
      id: nextId('log'),
      day: state.day,
      dateLabel: formatGameDate(state.day),
      text: `Research completed: ${tech.title} (${summary}).`,
      ruText: `Исследование завершено: ${ruTech?.title || tech.title} (${ruSummary}).`,
      tone: 'victory',
    });
  }
}

function runAutomationForNation(state: GameState, nationId: NationId, isPlayerAutoFrontline: boolean): GameState {
  const nation = state.nations[nationId];
  if (nation.eliminated) return state;

  let next = state;

  // 1. AI economy/research/focus & dynamic diplomacy (only for AI nations)
  if (!isPlayerAutoFrontline) {
    const posture = nation.aiPosture || 'balanced';

    // Varied Focus Selection (respecting requires, requiresAny, and mutuallyExclusiveWith)
    if (!nation.activeFocus) {
      const availableFocuses = NATIONAL_FOCUSES.filter((f) => canStartFocus(nation, f));
      if (availableFocuses.length > 0) {
        const curingIds = new Set(
          nation.spirits.map((s) => s.removableByFocusId).filter(Boolean)
        );
        const weighted = availableFocuses.map((f) => {
          let w = 1;
          if (curingIds.has(f.id)) w += 1.4;
          if (posture === 'aggressive') {
            if (f.branch === 'military' || f.branch === 'special') w += 2.0;
            if (f.branch === 'economy') w += 0.8;
          } else if (posture === 'diplomatic') {
            if (f.branch === 'diplomacy' || f.branch === 'economy') w += 2.0;
            if (f.branch === 'military') w += 0.8;
          } else {
            w += 1.2;
          }
          return { item: f, weight: w * (0.6 + Math.random() * 0.8) };
        });
        weighted.sort((a, b) => b.weight - a.weight);
        next = startFocus(next, nationId, weighted[0].item.id);
      }
    }

    // Varied Research Selection
    const maxSlots = next.nations[nationId].modifiers.extraResearchSlot ? 2 : 1;
    if (next.nations[nationId].activeTechs.length < maxSlots) {
      const availableTechs = TECH_ITEMS.filter(
        (t) =>
          !next.nations[nationId].completedTechs.includes(t.id) &&
          !next.nations[nationId].activeTechs.some((a) => a.id === t.id) &&
          (!t.requires || next.nations[nationId].completedTechs.includes(t.requires))
      );
      if (availableTechs.length > 0) {
        const weightedTechs = availableTechs.map((t) => {
          let w = 1;
          if (posture === 'aggressive' && t.category === 'combat') w += 1.6;
          if (posture === 'diplomatic' && t.category === 'industry') w += 1.6;
          if (t.category === 'doctrine') w += 1.1;
          return { item: t, weight: w * (0.5 + Math.random()) };
        });
        weightedTechs.sort((a, b) => b.weight - a.weight);
        next = startResearch(next, nationId, weightedTechs[0].item.id);
      }
    }

    // Cache owned provinces & ports once for this nation tick
    const cachedOwnedProvs = Object.values(next.provinces).filter((p) => p.ownerId === nationId);

    // Dynamic Army Recruitment & Infrastructure Scaling
    const curNation = next.nations[nationId];
    if (curNation.productionQueue.length < 2) {
      const ownedProvs = cachedOwnedProvs;
      const spawnProv =
        ownedProvs.find((p) => p.id === curNation.capitalProvinceId) || ownedProvs[0];
      if (spawnProv) {
        const myDivs = next.divisions.filter((d) => d.ownerId === nationId).length;
        const desiredDivs = Math.min(26, Math.max(8, ownedProvs.length * 3));
        const shouldBuildInfra = myDivs >= 4 && Math.random() < (posture === 'diplomatic' ? 0.45 : 0.28);

        if (!shouldBuildInfra && myDivs < desiredDivs && curNation.supplies >= 85 && curNation.manpower >= 700) {
          const roll = Math.random();
          const type: UnitType =
            posture === 'aggressive'
              ? roll < 0.48
                ? 'infantry'
                : roll < 0.78
                  ? 'armor'
                  : 'artillery'
              : roll < 0.58
                ? 'infantry'
                : roll < 0.8
                  ? 'artillery'
                  : 'armor';
          next = queueUnitProduction(next, nationId, type, spawnProv.id);
        } else if (curNation.supplies >= 115 && spawnProv.factories < 5 && Math.random() < 0.5) {
          next = buildProvinceStructure(next, nationId, 'factory', spawnProv.id);
        } else if (curNation.supplies >= 100 && (spawnProv.supplyHubLevel || 0) < 1 && Math.random() < 0.4) {
          next = buildProvinceStructure(next, nationId, 'supply_hub', spawnProv.id);
        } else if (curNation.supplies >= 95) {
          const borderProv = ownedProvs.find(
            (p) =>
              p.fortLevel < 2 &&
              p.neighbors.some((nid) => {
                const adj = next.provinces[nid];
                return adj && adj.ownerId !== nationId && getRelation(next, nationId, adj.ownerId).opinion < 0;
              })
          );
          if (borderProv) {
            next = buildProvinceStructure(next, nationId, 'fort', borderProv.id);
          }
        }
      }
    }

    // AI Naval Ship Construction & Fleet Modernization
    const aiNation = next.nations[nationId];
    const ownedPorts = cachedOwnedProvs.filter((p) => isCoastalProvince(p.id));
    if (ownedPorts.length > 0) {
      const myShips = (next.ships || []).filter((s) => s.ownerId === nationId);
      const desiredShips = Math.min(10, Math.max(2, ownedPorts.length + 1));
      const queuedShip = aiNation.productionQueue.some((o) => o.kind === 'ship');

      if (!queuedShip && aiNation.productionQueue.length < 3 && myShips.length < desiredShips) {
        const portTarget =
          ownedPorts.find((p) => p.id === aiNation.capitalProvinceId) ||
          ownedPorts.sort((a, b) => b.factories - a.factories)[0];
        const hasTransport = myShips.some((s) => s.shipType === 'transport');
        const shipRoll = Math.random();
        const shipChoice: ShipType = !hasTransport
          ? 'transport'
          : aiNation.supplies >= 175 && aiNation.manpower >= 950 && shipRoll < 0.28
            ? 'battleship'
            : aiNation.supplies >= 115 && shipRoll < 0.62
              ? 'cruiser'
              : shipRoll < 0.84
                ? 'destroyer'
                : 'transport';
        const sbp = SHIP_BLUEPRINTS[shipChoice];
        if (aiNation.supplies >= sbp.supplyCost + 25 && aiNation.manpower >= sbp.manpowerCost + 400) {
          next = queueShipProduction(next, nationId, shipChoice, portTarget.id);
        }
      }

      // AI Fleet Upgrades
      const upgNation = next.nations[nationId];
      const upgrades = upgNation.fleetUpgrades || { hull: 0, firepower: 0, transport: 0 };
      if (myShips.length >= 2 && Math.random() < 0.24) {
        const candidateKinds: FleetUpgradeKind[] =
          posture === 'aggressive' ? ['firepower', 'transport', 'hull'] : ['hull', 'firepower', 'transport'];
        for (const kind of candidateKinds) {
          const lv = upgrades[kind] || 0;
          const cfg = FLEET_UPGRADE_CONFIG[kind];
          if (
            lv < cfg.maxLevel &&
            upgNation.supplies >= cfg.supplyCostPerLevel[lv] + 45 &&
            upgNation.commandPoints >= cfg.cpCostPerLevel[lv] + 15
          ) {
            next = upgradeNationFleet(next, nationId, kind);
            break;
          }
        }
      }
    }

    // AI War Cabinet Laws & Battleplan Posture
    const cabNation = next.nations[nationId];
    if (cabNation.commandPoints >= 25 && Math.random() < 0.25) {
      const atWarNow = isNationAtWar(next, nationId);
      const ws = getWarSupport(cabNation);
      const curEco = getEconomyLaw(cabNation);
      const curCon = getConscriptionLaw(cabNation);
      if (atWarNow && curEco === 'early_mob' && ws >= 50) {
        next = setEconomyLaw(next, nationId, 'war_economy');
      } else if (atWarNow && curEco === 'war_economy' && ws >= 70 && cabNation.supplies < 240) {
        next = setEconomyLaw(next, nationId, 'total_war');
      } else if (atWarNow && curCon === 'limited' && ws >= 45 && cabNation.manpower < 6500) {
        next = setConscriptionLaw(next, nationId, 'extensive');
      }
    }
    const wantedPosture: BattlePosture =
      posture === 'aggressive' ? 'spearhead' : posture === 'diplomatic' ? 'cautious' : 'balanced';
    if (
      getBattlePosture(next.nations[nationId]) !== wantedPosture &&
      next.nations[nationId].commandPoints >= 15 &&
      Math.random() < 0.2
    ) {
      next = setBattlePosture(next, nationId, wantedPosture);
    }

    // Dynamic Geopolitical Drift, Alliances, NAPs, Peace & War Declarations (ALL Nations!)
    const allOtherIds = (Object.keys(next.nations) as NationId[]).filter(
      (oid) => oid !== nationId && !next.nations[oid].eliminated
    );
    const ownedProvsNow = Object.values(next.provinces).filter((p) => p.ownerId === nationId);
    const neighborNationIds = Array.from(
      new Set(
        ownedProvsNow
          .flatMap((p) => p.neighbors.map((nid) => next.provinces[nid]?.ownerId))
          .filter((oid): oid is NationId => Boolean(oid) && oid !== nationId && !next.nations[oid].eliminated)
      )
    );

    const activeWars = allOtherIds.filter(
      (oid) => getRelation(next, nationId, oid).status === 'war'
    );
    const activeAllies = allOtherIds.filter(
      (oid) => getRelation(next, nationId, oid).status === 'alliance'
    );
    const peaceNeighbors = neighborNationIds.filter(
      (oid) => getRelation(next, nationId, oid).status === 'peace'
    );

    // A. Geopolitical Friction & Alignment Drift (~15% chance per 2-day tick, softer early pacing)
    if (peaceNeighbors.length > 0 && Math.random() < 0.15) {
      const driftTarget = peaceNeighbors[Math.floor(Math.random() * peaceNeighbors.length)];
      const key = getRelationKey(nationId, driftTarget);
      const rel = { ...getRelation(next, nationId, driftTarget) };
      const sharedEnemy = activeWars.some(
        (eid) => getRelation(next, driftTarget, eid).status === 'war'
      );

      let delta = 0;
      if (sharedEnemy) {
        delta = 7 + Math.floor(Math.random() * 8);
      } else {
        const myStr = computeNationStrength(next, nationId);
        const theirStr = computeNationStrength(next, driftTarget);
        const frictionBias =
          posture === 'aggressive'
            ? 0.58
            : posture === 'balanced'
              ? rel.opinion <= 5 && myStr > theirStr * 1.2
                ? 0.46
                : 0.36
              : rel.opinion < -15
                ? 0.32
                : 0.22;

        if (Math.random() < frictionBias) {
          delta = -(4 + Math.floor(Math.random() * 6));
        } else {
          delta = 5 + Math.floor(Math.random() * 7);
        }
      }
      rel.opinion = Math.max(-100, Math.min(100, rel.opinion + delta));
      next = {
        ...next,
        diplomacy: {
          ...next.diplomacy,
          [key]: rel,
        },
      };
    }

    // B. Envoys, Alliances & Flank NAPs (puppets stay bound to their suzerain)
    const diploNation = next.nations[nationId];
    const maxAllies = posture === 'diplomatic' ? 3 : 2;
    const isOfferBlockedFor = (oid: NationId) =>
      next.diplomaticOffersByNation?.[oid] != null ||
      (oid === next.playerNationId && next.diplomaticOffer !== null) ||
      (next.declinedOfferCooldowns?.[nationId] ?? -1) > next.day;

    if (!diploNation.puppetOf) {
      if (diploNation.commandPoints >= 75 && activeAllies.length < maxAllies && Math.random() < 0.22) {
        const allyCandidate = allOtherIds
          .filter((oid) => {
            if (isHumanNation(next, oid) && isOfferBlockedFor(oid)) return false;
            if (next.nations[oid]?.puppetOf) return false;
            const rel = getRelation(next, nationId, oid);
            if (rel.status !== 'peace' || rel.opinion < 65) return false;
            const targetAllies = allOtherIds.filter(
              (x) => x !== oid && getRelation(next, oid, x).status === 'alliance'
            ).length;
            return targetAllies < 3;
          })
          .sort(
            (a, b) =>
              getRelation(next, nationId, b).opinion - getRelation(next, nationId, a).opinion
          )[0];

        if (allyCandidate) {
          next = performDiplomacyAction(next, nationId, allyCandidate, 'alliance');
        }
      } else if (
        next.nations[nationId].commandPoints >= 20 &&
        activeAllies.length < maxAllies &&
        Math.random() < 0.18
      ) {
        const envoyCandidate = allOtherIds
          .filter((oid) => {
            if (next.nations[oid]?.puppetOf) return false;
            const rel = getRelation(next, nationId, oid);
            return rel.status === 'peace' && rel.opinion >= -15 && rel.opinion < 70;
          })
          .sort(
            (a, b) =>
              getRelation(next, nationId, b).opinion - getRelation(next, nationId, a).opinion
          )[0];
        if (envoyCandidate) {
          next = performDiplomacyAction(next, nationId, envoyCandidate, 'improve');
        }
      } else if (
        activeWars.length >= 1 &&
        next.nations[nationId].commandPoints >= 20 &&
        peaceNeighbors.length > 0 &&
        Math.random() < 0.18
      ) {
        const napCandidate = peaceNeighbors.find((oid) => {
          if (isHumanNation(next, oid) && isOfferBlockedFor(oid)) return false;
          const rel = getRelation(next, nationId, oid);
          return rel.opinion >= -15;
        });
        if (napCandidate) {
          next = performDiplomacyAction(next, nationId, napCandidate, 'nap');
        }
      }
    }

    // C. Peace Between Overstretched or Stalemated AI Belligerents (never overrides human nations)
    if (
      activeWars.length >= 1 &&
      Math.random() < (activeWars.length >= 2 ? 0.22 : 0.08)
    ) {
      for (const enemyId of activeWars) {
        if (isHumanNation(next, enemyId) || next.nations[enemyId].commandPoints < 20) continue;
        const peaceEval = evaluatePeaceOffer(next, enemyId, nationId);
        if (peaceEval.willing && (activeWars.length === 1 || peaceEval.extremeCase)) {
          next = performDiplomacyAction(next, enemyId, nationId, 'propose_peace');
          break;
        }
      }
    }

    // D. Late-game Anti-Freeze: If boxed in with 0 peace neighbors and no wars, break a lukewarm alliance (never break vassalage)
    if (
      activeWars.length === 0 &&
      peaceNeighbors.length === 0 &&
      activeAllies.length > 0 &&
      next.day >= 45 &&
      next.nations[nationId].commandPoints >= 20 &&
      next.divisions.filter((d) => d.ownerId === nationId).length >= 8 &&
      Math.random() < 0.14
    ) {
      const lukewarmAlly = activeAllies
        .filter(
          (oid) =>
            next.nations[oid]?.puppetOf !== nationId &&
            next.nations[nationId]?.puppetOf !== oid
        )
        .find((oid) => getRelation(next, nationId, oid).opinion < 70);
      if (lukewarmAlly) {
        next = performDiplomacyAction(next, nationId, lukewarmAlly, 'break_alliance');
      }
    }

    // E. Puppet Liberation Uprising OR Universal War Declarations
    const warNation = next.nations[nationId];
    const currentWarIds = allOtherIds.filter(
      (oid) => getRelation(next, nationId, oid).status === 'war'
    );
    const myDivCount = next.divisions.filter((d) => d.ownerId === nationId).length;
    const myStr = computeNationStrength(next, nationId);

    if (warNation.puppetOf && !next.nations[warNation.puppetOf]?.eliminated) {
      const overlordId = warNation.puppetOf;
      const overlordWars = allOtherIds.filter(
        (oid) => oid !== overlordId && getRelation(next, overlordId, oid).status === 'war'
      ).length;
      const overlordStr = computeNationStrength(next, overlordId);
      const overlordVulnerable =
        overlordWars >= 2 || overlordStr < myStr * 2.15 || (overlordWars >= 1 && Math.random() < 0.12);

      if (
        warNation.commandPoints >= 25 &&
        next.day >= 18 &&
        (myDivCount >= 2 || ownedProvsNow.length >= 2) &&
        ((overlordVulnerable && Math.random() < 0.18) || Math.random() < 0.015)
      ) {
        next = performDiplomacyAction(next, nationId, overlordId, 'uprising');
      }
    } else {
      const enemyStrTotal = currentWarIds.reduce((s, eid) => s + computeNationStrength(next, eid), 0);

      const canConsiderNewWar =
        warNation.commandPoints >= 10 &&
        myDivCount >= 4 &&
        (currentWarIds.length === 0 ||
          (currentWarIds.length === 1 &&
            posture === 'aggressive' &&
            next.day >= 38 &&
            myDivCount >= 9 &&
            myStr >= enemyStrTotal * 1.75));

      if (canConsiderNewWar) {
        const opinionCeiling = posture === 'aggressive' ? -32 : -40;
        const warTargets = neighborNationIds
          .filter((tid) => {
            const rel = getRelation(next, nationId, tid);
            if (rel.status !== 'peace' || rel.opinion > opinionCeiling) return false;

            const minDay =
              tid === next.playerNationId
                ? next.difficulty === 'recruit'
                  ? 26
                  : next.difficulty === 'commander'
                    ? 20
                    : 15
                : 18;
            if (next.day < minDay) return false;

            const targetWars = allOtherIds.filter(
              (x) => x !== tid && getRelation(next, tid, x).status === 'war'
            ).length;
            const myCoalition =
              myStr +
              activeAllies.reduce((s, aid) => s + computeNationStrength(next, aid) * 0.6, 0);
            const targetAllies = allOtherIds.filter(
              (x) =>
                x !== tid &&
                (getRelation(next, tid, x).status === 'alliance' || next.nations[tid]?.puppetOf === x) &&
                getRelation(next, nationId, x).status !== 'alliance'
            );
            const targetCoalition =
              computeNationStrength(next, tid) +
              targetAllies.reduce((s, aid) => s + computeNationStrength(next, aid) * 0.7, 0);

            const requiredRatio =
              targetWars > 0 ? 0.52 : posture === 'aggressive' ? 0.6 : 0.72;
            return myCoalition >= targetCoalition * requiredRatio;
          })
          .sort(
            (a, b) =>
              getRelation(next, nationId, a).opinion - getRelation(next, nationId, b).opinion
          );

        if (warTargets.length > 0) {
          const nationKeys = Object.keys(next.nations) as NationId[];
          let activeGlobalWars = 0;
          for (let i = 0; i < nationKeys.length; i++) {
            if (next.nations[nationKeys[i]].eliminated) continue;
            for (let j = i + 1; j < nationKeys.length; j++) {
              if (next.nations[nationKeys[j]].eliminated) continue;
              if (getRelation(next, nationKeys[i], nationKeys[j]).status === 'war') {
                activeGlobalWars++;
              }
            }
          }

          const chosenTarget =
            warTargets.length > 1 && Math.random() < 0.35 ? warTargets[1] : warTargets[0];
          const chosenRel = getRelation(next, nationId, chosenTarget);
          let attackChance =
            posture === 'aggressive' ? 0.13 : posture === 'balanced' ? 0.07 : 0.035;
          if (chosenRel.opinion <= -70) attackChance += 0.08;
          if (chosenTarget === next.playerNationId && next.difficulty === 'recruit') {
            attackChance *= 0.65;
          }
          if (currentWarIds.length > 0) {
            attackChance *= 0.45;
          }
          if (activeGlobalWars >= 4) {
            attackChance *= 0.38;
          } else if (activeGlobalWars === 0 && next.day >= 28) {
            attackChance *= 1.45;
          }
          if (Math.random() < attackChance) {
            next = performDiplomacyAction(next, nationId, chosenTarget, 'declare_war');
          }
        }
      }
    }
  }

  // 2. Frontline Division Movement (AI nations OR Player when Auto-Frontline is enabled)
  const atWarWith = (Object.keys(next.nations) as NationId[]).filter(
    (otherId) => otherId !== nationId && !next.nations[otherId].eliminated && getRelation(next, nationId, otherId).status === 'war'
  );

  if (atWarWith.length > 0) {
    // Build multi-hop shortest-path next-step map across owned/allied provinces toward any frontline province
    const nextHopTowardFront: Record<string, string> = {};
    if (!isPlayerAutoFrontline) {
      const queue: string[] = [];
      const visited = new Set<string>();
      for (const p of Object.values(next.provinces)) {
        const canStage =
          p.ownerId === nationId || getRelation(next, nationId, p.ownerId).status === 'alliance';
        if (!canStage) continue;
        const touchesEnemy = p.neighbors.some((nid) =>
          atWarWith.includes(next.provinces[nid]?.ownerId)
        );
        if (touchesEnemy) {
          visited.add(p.id);
          queue.push(p.id);
        }
      }

      let head = 0;
      while (head < queue.length) {
        const curId = queue[head++];
        const curProv = next.provinces[curId];
        if (!curProv) continue;
        for (const nid of curProv.neighbors) {
          if (visited.has(nid)) continue;
          const adj = next.provinces[nid];
          if (
            !adj ||
            (adj.ownerId !== nationId &&
              getRelation(next, nationId, adj.ownerId).status !== 'alliance')
          ) {
            continue;
          }
          visited.add(nid);
          nextHopTowardFront[nid] = curId;
          queue.push(nid);
        }
      }
    }

    const idleProvinces = Array.from(
      new Set(
        next.divisions
          .filter((d) => d.ownerId === nationId && !d.moveOrder && !d.embarkedMissionId)
          .map((d) => d.provinceId)
      )
    );

    const provCountByOwner = new Map<NationId, number>();
    for (const p of Object.values(next.provinces)) {
      provCountByOwner.set(p.ownerId, (provCountByOwner.get(p.ownerId) || 0) + 1);
    }

    for (const provId of idleProvinces) {
      const prov = next.provinces[provId];
      if (!prov) continue;
      const idleHere = next.divisions.filter(
        (d) => d.ownerId === nationId && d.provinceId === provId && !d.moveOrder && !d.embarkedMissionId
      );
      if (idleHere.length === 0) continue;

      // Check adjacent enemy provinces
      const enemyTargets = prov.neighbors.filter((nid) =>
        atWarWith.includes(next.provinces[nid]?.ownerId)
      );

      if (enemyTargets.length > 0) {
        // Only launch attacks with rested divisions (>= 35 ORG) and keep 1 garrison when 2+ units are present
        const readyAttackers = idleHere.filter((d) => d.org >= 35);
        const maxAttackers = idleHere.length >= 2 ? idleHere.length - 1 : idleHere.length;
        const attackersToSend = readyAttackers.slice(0, maxAttackers).map((d) => d.id);

        if (attackersToSend.length > 0) {
          let bestTarget: string | null = null;
          let bestChance = 0;

          for (const tid of enemyTargets) {
            const targetOwner = next.provinces[tid]?.ownerId;
            const targetProvCount = targetOwner ? provCountByOwner.get(targetOwner) || 2 : 2;
            const postureThresh = getBattlePostureConfig(next.nations[nationId]).aiAttackThreshold;
            const minThreshold = targetProvCount === 1 && !isPlayerAutoFrontline ? 48 : postureThresh;
            const preview = calculateBattlePreview(next, provId, tid, attackersToSend, nationId);
            if (preview.canAttack && preview.winChance >= minThreshold && preview.winChance > bestChance) {
              bestChance = preview.winChance;
              bestTarget = tid;
            }
          }

          if (bestTarget) {
            next = orderDivisionsMove(next, provId, bestTarget, attackersToSend, nationId);
          }
        }
      } else if (idleHere.length >= 1 && !isPlayerAutoFrontline) {
        // Move rear units across multi-hop friendly/allied territory toward the active war front
        const stepForward = nextHopTowardFront[provId];
        if (stepForward) {
          const isCapital = prov.id === next.nations[nationId].capitalProvinceId;
          if (!isCapital || idleHere.length >= 2) {
            const moveDivs = isCapital
              ? idleHere.slice(0, idleHere.length - 1).map((d) => d.id)
              : idleHere.map((d) => d.id);
            next = orderDivisionsMove(next, provId, stepForward, moveDivs, nationId);
            continue;
          }
        }

        // If isolated on a coast or idle in a port with transports, launch an AI amphibious landing!
        if (isCoastalProvince(provId) && Math.random() < 0.35) {
          const cap = getPortTransportCapacity(next, nationId, provId);
          const readySea = idleHere.filter((d) => d.org >= 60);
          if (cap > 0 && readySea.length >= 2) {
            const enemyPorts = Object.values(next.provinces).filter(
              (p) => isCoastalProvince(p.id) && atWarWith.includes(p.ownerId)
            );
            if (enemyPorts.length > 0) {
              const targetCoast = enemyPorts.sort((a, b) => {
                const da = Math.hypot(a.center[0] - prov.center[0], a.center[1] - prov.center[1]);
                const db = Math.hypot(b.center[0] - prov.center[0], b.center[1] - prov.center[1]);
                return da - db;
              })[0];
              const maxSend = Math.min(cap, Math.max(1, readySea.length - 1));
              next = launchNavalTransport(
                next,
                nationId,
                provId,
                targetCoast.id,
                readySea.slice(0, maxSend).map((d) => d.id)
              );
            }
          }
        }
      }
    }
  }

  return next;
}

export function advanceDay(prevState: GameState): {
  state: GameState;
  events: { battleStarted: boolean; provinceCaptured: boolean };
} {
  if (prevState.screen !== 'PLAYING') {
    return { state: prevState, events: { battleStarted: false, provinceCaptured: false } };
  }

  let battleStarted = false;
  let provinceCaptured = false;

  // Deep-clone mutable working structures cleanly
  const state: GameState = {
    ...prevState,
    day: prevState.day + 1,
    provinces: { ...prevState.provinces },
    nations: { ...prevState.nations },
    divisions: prevState.divisions.map((d) => ({
      ...d,
      moveOrder: d.moveOrder ? { ...d.moveOrder } : null,
    })),
    ships: (prevState.ships || []).map((s) => ({ ...s })),
    navalMissions: (prevState.navalMissions || []).map((m) => ({
      ...m,
      divisionIds: [...m.divisionIds],
    })),
    battles: prevState.battles.map((b) => ({
      ...b,
      originProvinceIds: [...b.originProvinceIds],
      modifiersSummary: [...b.modifiersSummary],
    })),
    battleHistory: [...(prevState.battleHistory || [])],
    commandDecisionCooldowns: { ...(prevState.commandDecisionCooldowns || {}) },
    diplomacy: { ...prevState.diplomacy },
    logs: [...prevState.logs],
    newsFeed: [...prevState.newsFeed],
    attackAlerts: [...prevState.attackAlerts],
    notifiedWarAttackers: [...prevState.notifiedWarAttackers],
    stats: { ...prevState.stats },
  };

  for (const pid of Object.keys(state.provinces)) {
    state.provinces[pid] = { ...state.provinces[pid] };
  }
  for (const nid of Object.keys(state.nations) as NationId[]) {
    state.nations[nid] = {
      ...state.nations[nid],
      spirits: state.nations[nid].spirits.map((s) => ({ ...s })),
      modifiers: { ...state.nations[nid].modifiers },
      completedFocuses: [...state.nations[nid].completedFocuses],
      activeFocus: state.nations[nid].activeFocus ? { ...state.nations[nid].activeFocus } : null,
      completedTechs: [...state.nations[nid].completedTechs],
      activeTechs: state.nations[nid].activeTechs.map((t) => ({ ...t })),
      queuedTechs: [...(state.nations[nid].queuedTechs || [])],
      productionQueue: state.nations[nid].productionQueue.map((p) => ({ ...p })),
      fleetUpgrades: { ...(state.nations[nid].fleetUpgrades || { hull: 0, firepower: 0, transport: 0 }) },
    };
  }

  // 1. Tick Non-Aggression Pacts
  for (const key of Object.keys(state.diplomacy)) {
    const rel = { ...state.diplomacy[key] };
    if (rel.status === 'nap' && rel.napDaysRemaining > 0) {
      rel.napDaysRemaining -= 1;
      if (rel.napDaysRemaining <= 0) {
        rel.status = 'peace';
        const [aId, bId] = key.split('|') as [NationId, NationId];
        if (aId && bId && (isHumanNation(state, aId) || isHumanNation(state, bId))) {
          const otherId = aId === state.playerNationId ? bId : bId === state.playerNationId ? aId : bId;
          const aName = state.nations[aId]?.name || aId;
          const bName = state.nations[bId]?.name || bId;
          const otherName = state.nations[otherId]?.name || otherId;
          state.logs.unshift({
            id: nextId('log'),
            day: state.day,
            dateLabel: formatGameDate(state.day),
            text: `Non-Aggression Pact with ${otherName} has expired.`,
            ruText: `Пакт о ненападении со страной ${getRuNationName(state, otherId)} истёк.`,
            tone: 'warning',
          });
          pushNews(
            state.newsFeed,
            state.day,
            `Non-Aggression Pact between ${aName} and ${bName} has expired.`,
            `Пакт о ненападении между ${getRuNationName(state, aId)} и ${getRuNationName(state, bId)} истёк.`,
            'warning'
          );
        }
      }
      state.diplomacy[key] = rel;
    }
  }

  // 2. Daily Income, Production, Focus, Research per nation (single-pass province index)
  const dailyMetricsByNation = {} as Record<
    NationId,
    { factories: number; supplyHubs: number; radarLevels: number; baseManpower: number }
  >;
  for (const nid of Object.keys(state.nations) as NationId[]) {
    dailyMetricsByNation[nid] = { factories: 0, supplyHubs: 0, radarLevels: 0, baseManpower: 0 };
  }
  for (const pid of Object.keys(state.provinces)) {
    const p = state.provinces[pid];
    const m = dailyMetricsByNation[p.ownerId];
    if (!m) continue;
    m.factories += p.factories;
    m.supplyHubs += p.supplyHubLevel || 0;
    m.radarLevels += p.radarLevel || 0;
    m.baseManpower += p.isCapital ? 40 : 18;
  }

  for (const nationId of Object.keys(state.nations) as NationId[]) {
    const nation = state.nations[nationId];
    if (nation.eliminated) continue;

    // Expire timed National Spirits before calculating daily modifiers
    if (nation.spirits.some((sp) => sp.expiresDay !== undefined && state.day >= sp.expiresDay)) {
      nation.spirits = nation.spirits.filter((sp) => {
        if (sp.expiresDay !== undefined && state.day >= sp.expiresDay) {
          if (nationId === state.playerNationId) {
            const ruSpiritName = sp.ruName || SPIRIT_TEXT_RU[sp.id]?.name || sp.name;
            state.logs.unshift({
              id: nextId('log'),
              day: state.day,
              dateLabel: formatGameDate(state.day),
              text: `National Spirit "${sp.name}" has expired.`,
              ruText: `Срок действия национального духа «${ruSpiritName}» истёк.`,
              tone: 'info',
            });
          }
          return false;
        }
        return true;
      });
    }

    const m = dailyMetricsByNation[nationId];
    const effMods = getEffectiveNationModifiers(nation);
    const incomeSupplies = Math.round(
      (6 + m.factories * 3.2 + m.supplyHubs * 1.5) * Math.max(0.35, 1 + effMods.factoryOutput)
    );
    const incomeManpower = Math.max(
      10,
      Math.round(m.baseManpower * Math.max(0.35, 1 + effMods.manpowerGrowthMod))
    );
    nation.supplies = Math.min(2500, nation.supplies + incomeSupplies);
    if (nation.puppetOf && !state.nations[nation.puppetOf]?.eliminated) {
      const overlord = state.nations[nation.puppetOf];
      overlord.supplies = Math.min(2500, overlord.supplies + Math.max(2, Math.round(incomeSupplies * 0.25)));
    }
    nation.manpower = Math.min(50000, nation.manpower + incomeManpower);
    const dailyCp =
      1 + (effMods.commandPointsDaily || 0) + Math.min(2, Math.floor(m.radarLevels / 2));
    nation.commandPoints = Math.min(200, nation.commandPoints + dailyCp);

    // Daily War Support equilibrium drift toward geopolitical reality
    const nationAtWar = isNationAtWar(state, nationId);
    const curWs = getWarSupport(nation);
    const targetWs = Math.max(
      20,
      Math.min(
        95,
        Math.round(
          38 +
            state.worldTension * 0.35 +
            (nationAtWar ? 14 : 0) +
            (nation.stability >= 75 ? 4 : nation.stability < 40 ? -6 : 0)
        )
      )
    );
    if (curWs < targetWs) {
      nation.warSupport = Math.min(targetWs, curWs + 1);
    } else if (curWs > targetWs && state.day % 2 === 0) {
      nation.warSupport = Math.max(targetWs, curWs - 1);
    } else {
      nation.warSupport = curWs;
    }

    // Production Queue
    const remainingQueue = [];
    for (const order of nation.productionQueue) {
      let curProv = state.provinces[order.provinceId];
      if (!curProv || curProv.ownerId !== nationId) {
        if (order.kind === 'division') {
          const fallbackProv =
            (state.provinces[nation.capitalProvinceId]?.ownerId === nationId &&
              state.provinces[nation.capitalProvinceId]) ||
            Object.values(state.provinces)
              .filter((p) => p.ownerId === nationId)
              .sort((a, b) => b.victoryPoints - a.victoryPoints)[0];
          if (fallbackProv) {
            order.provinceId = fallbackProv.id;
            curProv = fallbackProv;
          } else {
            continue;
          }
        } else if (order.kind === 'ship') {
          const fallbackPort = Object.values(state.provinces)
            .filter((p) => p.ownerId === nationId && isCoastalProvince(p.id))
            .sort((a, b) => b.factories - a.factories)[0];
          if (fallbackPort) {
            order.provinceId = fallbackPort.id;
            curProv = fallbackPort;
          } else {
            const sbp = order.shipType ? SHIP_BLUEPRINTS[order.shipType] : null;
            const refund = Math.round((order.supplyCost ?? sbp?.supplyCost ?? 55) * 0.75);
            const mpRefund = Math.round((order.manpowerCost ?? sbp?.manpowerCost ?? 300) * 0.75);
            nation.supplies = Math.min(2500, nation.supplies + refund);
            nation.manpower = Math.min(50000, nation.manpower + mpRefund);
            continue;
          }
        } else {
          const fallbackSupply =
            order.kind === 'factory'
              ? 95
              : order.kind === 'supply_hub'
                ? 75
                : order.kind === 'fort'
                  ? 70
                  : 65;
          const refund = Math.round((order.supplyCost ?? fallbackSupply) * 0.75);
          nation.supplies = Math.min(2500, nation.supplies + refund);
          if (nationId === state.playerNationId) {
            const enKind =
              order.kind === 'factory'
                ? 'Factory'
                : order.kind === 'fort'
                  ? 'Bunker Fort'
                  : order.kind === 'supply_hub'
                    ? 'Supply Hub'
                    : 'Radar Station';
            const ruKind =
              order.kind === 'factory'
                ? 'фабрики'
                : order.kind === 'fort'
                  ? 'бункера'
                  : order.kind === 'supply_hub'
                    ? 'узла снабжения'
                    : 'радара';
            const lostName = curProv?.name || order.provinceId;
            const ruLostName = curProv ? getRuProvinceName(curProv) : order.provinceId;
            state.logs.unshift({
              id: nextId('log'),
              day: state.day,
              dateLabel: formatGameDate(state.day),
              text: `${enKind} construction in lost ${lostName} cancelled (+${refund} Supplies refunded).`,
              ruText: `Строительство (${ruKind}) в потерянной провинции ${ruLostName} отменено (+${refund} снабжения возвращено).`,
              tone: 'warning',
            });
          }
          continue;
        }
      }

      order.daysRemaining -= 1;
      if (order.daysRemaining <= 0) {
        const targetProv = state.provinces[order.provinceId];
        if (targetProv && targetProv.ownerId === nationId) {
          if (order.kind === 'ship' && order.shipType) {
            const sbp = SHIP_BLUEPRINTS[order.shipType];
            const count =
              state.ships.filter((s) => s.ownerId === nationId && s.shipType === order.shipType).length + 1;
            const maxHp = getShipMaxHp(order.shipType, nation.fleetUpgrades);
            state.ships.push({
              id: nextId('ship'),
              name: `${count}. ${nation.adjective} ${sbp.shortLabel}`,
              ownerId: nationId,
              provinceId: order.provinceId,
              shipType: order.shipType,
              hp: maxHp,
            });
            if (nationId === state.playerNationId) {
              state.logs.unshift({
                id: nextId('log'),
                day: state.day,
                dateLabel: formatGameDate(state.day),
                text: `${sbp.label} commissioned at ${targetProv.name}.`,
                ruText: `Корабль (${sbp.shortLabel}) спущен на воду в порту ${getRuProvinceName(targetProv)}.`,
                tone: 'victory',
              });
            }
          } else if (order.kind === 'division' && order.unitType) {
            const bp = UNIT_BLUEPRINTS[order.unitType];
            const ruUnitLabel = UNIT_TEXT_RU[order.unitType]?.label || bp.label;
            const count = state.divisions.filter((d) => d.ownerId === nationId).length + 1;
            state.divisions.push({
              id: nextId('div'),
              name: `${count}. ${nation.adjective} ${bp.shortLabel}`,
              ownerId: nationId,
              provinceId: order.provinceId,
              type: order.unitType,
              hp: 100,
              org: 85,
              entrenched: 0,
              planningBonus: 0,
              moveOrder: null,
            });
            if (nationId === state.playerNationId) {
              state.stats.divisionsTrained += 1;
              state.logs.unshift({
                id: nextId('log'),
                day: state.day,
                dateLabel: formatGameDate(state.day),
                text: `${bp.label} deployed in ${targetProv.name}.`,
                ruText: `${ruUnitLabel} развёрнута в провинции ${getRuProvinceName(targetProv)}.`,
                tone: 'info',
              });
            }
          } else if (order.kind === 'factory') {
            targetProv.factories = Math.min(6, targetProv.factories + 1);
            if (nationId === state.playerNationId) {
              state.logs.unshift({
                id: nextId('log'),
                day: state.day,
                dateLabel: formatGameDate(state.day),
                text: `New Factory built in ${targetProv.name}.`,
                ruText: `Новая фабрика построена в провинции ${getRuProvinceName(targetProv)}.`,
                tone: 'info',
              });
            }
          } else if (order.kind === 'fort') {
            targetProv.fortLevel = Math.min(3, targetProv.fortLevel + 1);
            if (nationId === state.playerNationId) {
              state.logs.unshift({
                id: nextId('log'),
                day: state.day,
                dateLabel: formatGameDate(state.day),
                text: `Bunker Fort upgraded to Lv.${targetProv.fortLevel} in ${targetProv.name}.`,
                ruText: `Бункер улучшен до ур. ${targetProv.fortLevel} в провинции ${getRuProvinceName(targetProv)}.`,
                tone: 'info',
              });
            }
          } else if (order.kind === 'supply_hub') {
            targetProv.supplyHubLevel = Math.min(2, (targetProv.supplyHubLevel || 0) + 1);
            if (nationId === state.playerNationId) {
              state.logs.unshift({
                id: nextId('log'),
                day: state.day,
                dateLabel: formatGameDate(state.day),
                text: `Supply Hub upgraded to Lv.${targetProv.supplyHubLevel} in ${targetProv.name}.`,
                ruText: `Узел снабжения улучшен до ур. ${targetProv.supplyHubLevel} в провинции ${getRuProvinceName(targetProv)}.`,
                tone: 'info',
              });
            }
          } else if (order.kind === 'radar') {
            targetProv.radarLevel = Math.min(2, (targetProv.radarLevel || 0) + 1);
            if (nationId === state.playerNationId) {
              state.logs.unshift({
                id: nextId('log'),
                day: state.day,
                dateLabel: formatGameDate(state.day),
                text: `Radar Station upgraded to Lv.${targetProv.radarLevel} in ${targetProv.name}.`,
                ruText: `Радарная станция улучшена до ур. ${targetProv.radarLevel} в провинции ${getRuProvinceName(targetProv)}.`,
                tone: 'info',
              });
            }
          }
        }
      } else {
        remainingQueue.push(order);
      }
    }
    nation.productionQueue = remainingQueue;

    // National Focus
    if (nation.activeFocus) {
      nation.activeFocus.daysRemaining -= 1;
      if (nation.activeFocus.daysRemaining <= 0) {
        const completedId = nation.activeFocus.id;
        nation.completedFocuses.push(completedId);
        nation.activeFocus = null;
        applyFocusCompletion(state, nationId, completedId, state.logs);
      }
    }

    // Research
    const nextTechs = [];
    for (const active of nation.activeTechs) {
      active.daysRemaining -= 1;
      if (active.daysRemaining <= 0) {
        nation.completedTechs.push(active.id);
        applyTechCompletion(state, nationId, active.id, state.logs);
      } else {
        nextTechs.push(active);
      }
    }
    nation.activeTechs = nextTechs;
    promoteQueuedResearchInPlace(state, nationId);
  }

  let lastPlayerCaptor: NationId | null = null;
  const lastCaptorByNation: Partial<Record<NationId, NationId>> = {};
  const lastLostProvinceByNation: Partial<Record<NationId, string>> = {};

  // Repair stationed warships slightly in friendly ports
  for (const ship of state.ships) {
    const prov = state.provinces[ship.provinceId];
    if (prov && (prov.ownerId === ship.ownerId || getRelation(state, ship.ownerId, prov.ownerId).status === 'alliance')) {
      const maxHp = getShipMaxHp(ship.shipType, state.nations[ship.ownerId]?.fleetUpgrades);
      if (ship.hp < maxHp) {
        ship.hp = Math.min(maxHp, ship.hp + 6);
      }
    }
  }

  // 3. Division March Progress & Combat Engagement
  const inBattleProvSet = new Set(state.battles.map((b) => b.provinceId));
  const divisionsByProvince = new Map<string, Division[]>();
  for (const d of state.divisions) {
    if (d.embarkedMissionId) continue;
    const arr = divisionsByProvince.get(d.provinceId);
    if (arr) arr.push(d);
    else divisionsByProvince.set(d.provinceId, [d]);
  }

  for (const div of state.divisions) {
    if (div.embarkedMissionId) {
      continue;
    }
    if (!div.moveOrder) {
      // Recover organization, HP, entrenchment, and frontline battleplan planning when stationary
      const prov = state.provinces[div.provinceId];
      const inBattle = inBattleProvSet.has(div.provinceId);
      if (!inBattle && prov && (prov.ownerId === div.ownerId || getRelation(state, div.ownerId, prov.ownerId).status === 'alliance')) {
        const divNation = state.nations[div.ownerId];
        const postureCfg = getBattlePostureConfig(divNation);
        const hubLevel = prov.supplyHubLevel || 0;
        div.org = Math.min(100, div.org + 8 + hubLevel * 4);
        div.entrenched = Math.min(postureCfg.maxEntrench, div.entrenched + 2);
        const onHostileFront = prov.neighbors.some((nid) => {
          const adj = state.provinces[nid];
          if (!adj || adj.ownerId === div.ownerId) return false;
          const adjRel = getRelation(state, div.ownerId, adj.ownerId);
          return adjRel.status === 'war' || (adjRel.status === 'peace' && adjRel.opinion < -15);
        });
        if (onHostileFront) {
          div.planningBonus = Math.min(
            postureCfg.maxPlanning,
            (div.planningBonus || 0) + postureCfg.planningDailyGain
          );
        } else {
          div.planningBonus = Math.max(0, (div.planningBonus || 0) - 2);
        }
        if (div.hp < 100 && divNation.manpower >= 25) {
          div.hp = Math.min(100, div.hp + 4 + hubLevel * 2);
          divNation.manpower -= 15;
        }
      }
      continue;
    }

    const targetProv = state.provinces[div.moveOrder.targetProvinceId];
    if (!targetProv) {
      div.moveOrder = null;
      continue;
    }

    const rel = getRelation(state, div.ownerId, targetProv.ownerId);

    // Friendly move vs Enemy attack
    if (targetProv.ownerId === div.ownerId || rel.status === 'alliance') {
      div.moveOrder.progress += 1;
      if (div.moveOrder.progress >= div.moveOrder.totalDays) {
        div.provinceId = targetProv.id;
        div.moveOrder = null;
      }
    } else if (rel.status === 'war') {
      // Attacking enemy province!
      div.moveOrder.progress += 1;
      if (div.moveOrder.progress >= Math.max(1, Math.floor(div.moveOrder.totalDays * 0.75))) {
        // Engage battle on targetProv!
        const defenders = (divisionsByProvince.get(targetProv.id) || []).filter(
          (d) =>
            d.ownerId === targetProv.ownerId ||
            getRelation(state, d.ownerId, targetProv.ownerId).status === 'alliance'
        );

        const canInstantOccupy =
          defenders.length === 0 &&
          targetProv.fortLevel === 0 &&
          !targetProv.isCapital &&
          targetProv.victoryPoints < 4 &&
          div.moveOrder.progress >= div.moveOrder.totalDays;

        if (canInstantOccupy) {
          // Undefended province captured immediately!
          const oldOwner = targetProv.ownerId;
          targetProv.ownerId = div.ownerId;
          targetProv.isCapital = false;
          div.provinceId = targetProv.id;
          div.moveOrder = null;
          provinceCaptured = true;
          lastCaptorByNation[oldOwner] = div.ownerId;
          lastLostProvinceByNation[oldOwner] = targetProv.id;
          if (oldOwner === state.playerNationId) {
            state.stats.provincesLost += 1;
            lastPlayerCaptor = div.ownerId;
          }
          pushNews(
            state.newsFeed,
            state.day,
            `${state.nations[div.ownerId].name} advances into ${targetProv.name} against ${state.nations[oldOwner].name}!`,
            `${getRuNationName(state, div.ownerId)} занимает ${getRuProvinceName(targetProv)} (${getRuNationName(state, oldOwner)})!`,
            oldOwner === state.playerNationId ? 'danger' : 'warning'
          );
          if (div.ownerId === state.playerNationId) {
            state.stats.provincesCaptured += 1;
            state.logs.unshift({
              id: nextId('log'),
              day: state.day,
              dateLabel: formatGameDate(state.day),
              text: `Captured ${targetProv.name} from ${state.nations[oldOwner].name}!`,
              ruText: `Провинция ${getRuProvinceName(targetProv)} захвачена у страны ${getRuNationName(state, oldOwner)}!`,
              tone: 'victory',
            });
          } else if (oldOwner === state.playerNationId) {
            state.logs.unshift({
              id: nextId('log'),
              day: state.day,
              dateLabel: formatGameDate(state.day),
              text: `Lost ${targetProv.name} to ${state.nations[div.ownerId].name}!`,
              ruText: `Потеряна провинция ${getRuProvinceName(targetProv)} (${getRuNationName(state, div.ownerId)})!`,
              tone: 'danger',
            });
          }
        } else {
          // Ensure a Battle exists for targetProv (prevent 0-day phantom battles from exhausted divisions)
          let battle = state.battles.find(
            (b) => b.provinceId === targetProv.id && b.attackerNationId === div.ownerId
          );
          if (!battle) {
            if (div.org <= 5) {
              div.moveOrder = null;
              continue;
            }
            battle = {
              id: nextId('bat'),
              provinceId: targetProv.id,
              attackerNationId: div.ownerId,
              defenderNationId: targetProv.ownerId,
              originProvinceIds: [div.moveOrder.originProvinceId],
              attackerPower: 10,
              defenderPower: 10,
              progress: 46,
              daysActive: 0,
              modifiersSummary: [],
              attackerCasualties: 0,
              defenderCasualties: 0,
              momentum: 0,
              tacticalPhase: 'probe',
              attackerDivCount: 1,
              defenderDivCount: 0,
              boostedByNationId: null,
            };
            state.battles.push(battle);
            if (div.ownerId === state.playerNationId || targetProv.ownerId === state.playerNationId) {
              battleStarted = true;
            }
            if (isHumanNation(state, targetProv.ownerId)) {
              pushAttackAlert(
                state.attackAlerts,
                state.notifiedWarAttackers,
                state.day,
                div.ownerId,
                'battle_started',
                targetProv.id,
                undefined,
                targetProv.ownerId
              );
            }
          } else if (!battle.originProvinceIds.includes(div.moveOrder.originProvinceId)) {
            battle.originProvinceIds.push(div.moveOrder.originProvinceId);
          }
          // Hold march progress at engagement point until battle resolves
          div.moveOrder.progress = div.moveOrder.totalDays;
        }
      }
    } else {
      // Peace/NAP signed while marching -> cancel order
      div.moveOrder = null;
    }
  }

  // 3b. Advance Active Naval Missions (Convoys & Amphibious Landings)
  const remainingMissions: NavalMission[] = [];
  for (const mission of state.navalMissions) {
    const embarkedDivs = state.divisions.filter(
      (d) => d.ownerId === mission.ownerId && d.embarkedMissionId === mission.id
    );
    if (embarkedDivs.length === 0 || state.nations[mission.ownerId]?.eliminated) {
      continue;
    }

    const toProv = state.provinces[mission.toProvinceId];
    if (!toProv) {
      for (const d of embarkedDivs) d.embarkedMissionId = null;
      continue;
    }

    mission.progress += 1;
    if (mission.progress < mission.totalDays) {
      remainingMissions.push(mission);
      continue;
    }

    const rel = getRelation(state, mission.ownerId, toProv.ownerId);
    const isFriendly = toProv.ownerId === mission.ownerId || rel.status === 'alliance';
    const isWar = toProv.ownerId !== mission.ownerId && rel.status === 'war';

    const findFriendlyPort = (): string => {
      const fromP = state.provinces[mission.fromProvinceId];
      if (fromP && (fromP.ownerId === mission.ownerId || getRelation(state, mission.ownerId, fromP.ownerId).status === 'alliance')) {
        return fromP.id;
      }
      const ownedPorts = Object.values(state.provinces).filter(
        (p) => p.ownerId === mission.ownerId && isCoastalProvince(p.id)
      );
      if (ownedPorts.length > 0) return ownedPorts[0].id;
      return findNearestOwnedProvinceId(
        state.provinces,
        mission.ownerId,
        state.nations[mission.ownerId].capitalProvinceId,
        toProv.center
      ) || mission.fromProvinceId;
    };

    if (!isFriendly && !isWar) {
      const safePort = findFriendlyPort();
      for (const d of embarkedDivs) {
        d.embarkedMissionId = null;
        d.provinceId = safePort;
        d.moveOrder = null;
      }
      continue;
    }

    if (isFriendly) {
      for (const d of embarkedDivs) {
        d.embarkedMissionId = null;
        d.provinceId = toProv.id;
        d.moveOrder = null;
      }
      // Rebase transports used in the convoy to destination port
      let movedTransports = 0;
      const upgrades = state.nations[mission.ownerId].fleetUpgrades || { hull: 0, firepower: 0, transport: 0 };
      const perCap = SHIP_BLUEPRINTS.transport.transportCapacity + (upgrades.transport || 0);
      const neededTransports = Math.max(1, Math.ceil(embarkedDivs.length / Math.max(1, perCap)));
      for (const s of state.ships) {
        if (
          s.ownerId === mission.ownerId &&
          s.provinceId === mission.fromProvinceId &&
          s.shipType === 'transport' &&
          movedTransports < neededTransports
        ) {
          s.provinceId = toProv.id;
          movedTransports += 1;
        }
      }
      if (mission.ownerId === state.playerNationId) {
        state.logs.unshift({
          id: nextId('log'),
          day: state.day,
          dateLabel: formatGameDate(state.day),
          text: `Naval convoy arrived at ${toProv.name} (${embarkedDivs.length} div(s) landed).`,
          ruText: `Морской конвой прибыл в ${getRuProvinceName(toProv)} (высажено див.: ${embarkedDivs.length}).`,
          tone: 'info',
        });
      }
      continue;
    }

    // Hostile Amphibious Landing: Check Enemy Coastal Naval Interception
    const enemyCoastalShips = state.ships.filter(
      (s) =>
        s.provinceId === toProv.id &&
        s.shipType !== 'transport' &&
        (s.ownerId === toProv.ownerId || getRelation(state, s.ownerId, toProv.ownerId).status === 'alliance')
    );

    if (enemyCoastalShips.length > 0) {
      const enemyUpgrades = state.nations[toProv.ownerId]?.fleetUpgrades;
      const enemyPower = enemyCoastalShips.reduce(
        (sum, s) => sum + getShipCombatPower(s, state.nations[s.ownerId]?.fleetUpgrades || enemyUpgrades),
        0
      );
      const friendlyEscorts = state.ships.filter(
        (s) => s.ownerId === mission.ownerId && s.provinceId === mission.fromProvinceId && s.shipType !== 'transport'
      );
      const friendlyPower = friendlyEscorts.reduce(
        (sum, s) => sum + getShipCombatPower(s, state.nations[mission.ownerId]?.fleetUpgrades),
        0
      );

      // Exchange naval fire
      const atkDmg = Math.max(8, Math.round(friendlyPower * 0.45));
      const defDmg = Math.max(8, Math.round(enemyPower * 0.45));
      for (const es of enemyCoastalShips) {
        es.hp -= Math.round(atkDmg / enemyCoastalShips.length);
      }
      if (friendlyEscorts.length > 0) {
        for (const fs of friendlyEscorts) {
          fs.hp -= Math.round(defDmg / friendlyEscorts.length);
        }
      }
      state.ships = state.ships.filter((s) => s.hp > 0);

      if (enemyPower > friendlyPower * 1.75 + 14) {
        // Enemy fleet repelled amphibious convoy!
        const safePort = findFriendlyPort();
        for (const d of embarkedDivs) {
          d.embarkedMissionId = null;
          d.provinceId = safePort;
          d.moveOrder = null;
          d.org = Math.max(15, d.org - 28);
        }
        recordBattleEngagement(state, {
          provinceId: toProv.id,
          attackerNationId: mission.ownerId,
          defenderNationId: toProv.ownerId,
          winnerNationId: toProv.ownerId,
          loserNationId: mission.ownerId,
          outcome: 'amphibious_repulsed',
          startedDay: Math.max(0, state.day - mission.totalDays),
          endedDay: state.day,
          durationDays: Math.max(1, mission.totalDays),
          attackerCasualties: embarkedDivs.length * 140,
          defenderCasualties: Math.max(40, enemyCoastalShips.length * 35),
          attackerPower: Math.round(friendlyPower),
          defenderPower: Math.round(enemyPower),
          attackerDivCount: embarkedDivs.length,
          defenderDivCount: enemyCoastalShips.length,
          originCount: 1,
          finalPhase: 'hold',
          modifiersSummary: ['Coastal Naval Interception'],
        });
        pushNews(
          state.newsFeed,
          state.day,
          `${state.nations[toProv.ownerId].name}'s coastal fleet intercepted ${state.nations[mission.ownerId].name}'s landing at ${toProv.name}!`,
          `Флот страны ${getRuNationName(state, toProv.ownerId)} перехватил морской десант (${getRuNationName(state, mission.ownerId)}) у ${getRuProvinceName(toProv)}!`,
          mission.ownerId === state.playerNationId ? 'danger' : 'victory'
        );
        continue;
      }
    }

    // Coastal approach secured — resolve landing vs amphibious battle
    const defenders = state.divisions.filter(
      (d) =>
        d.provinceId === toProv.id &&
        !d.embarkedMissionId &&
        (d.ownerId === toProv.ownerId || getRelation(state, d.ownerId, toProv.ownerId).status === 'alliance')
    );

    if (
      defenders.length === 0 &&
      toProv.fortLevel === 0 &&
      !toProv.isCapital &&
      toProv.victoryPoints < 4
    ) {
      const oldOwner = toProv.ownerId;
      toProv.ownerId = mission.ownerId;
      toProv.isCapital = false;
      provinceCaptured = true;
      lastCaptorByNation[oldOwner] = mission.ownerId;
      lastLostProvinceByNation[oldOwner] = toProv.id;
      if (oldOwner === state.playerNationId) {
        state.stats.provincesLost += 1;
        lastPlayerCaptor = mission.ownerId;
      }
      if (mission.ownerId === state.playerNationId) {
        state.stats.provincesCaptured += 1;
      }
      for (const d of embarkedDivs) {
        d.embarkedMissionId = null;
        d.provinceId = toProv.id;
        d.moveOrder = null;
      }
      recordBattleEngagement(state, {
        provinceId: toProv.id,
        attackerNationId: mission.ownerId,
        defenderNationId: oldOwner,
        winnerNationId: mission.ownerId,
        loserNationId: oldOwner,
        outcome: 'amphibious_captured',
        startedDay: Math.max(0, state.day - mission.totalDays),
        endedDay: state.day,
        durationDays: Math.max(1, mission.totalDays),
        attackerCasualties: Math.max(25, embarkedDivs.length * 30),
        defenderCasualties: 65,
        attackerPower: Math.round(embarkedDivs.length * 14 + mission.escortPower * 0.25),
        defenderPower: 10,
        attackerDivCount: embarkedDivs.length,
        defenderDivCount: 0,
        originCount: 1,
        finalPhase: 'breakthrough',
        modifiersSummary:
          mission.shoreSupport > 0
            ? [`Naval Bombardment +${Math.round(mission.shoreSupport * 100)}%`]
            : ['Unopposed Beachhead'],
      });
      pushNews(
        state.newsFeed,
        state.day,
        `${state.nations[mission.ownerId].name} lands unopposed at ${toProv.name}!`,
        `${getRuNationName(state, mission.ownerId)} высадила морской десант и заняла ${getRuProvinceName(toProv)}!`,
        oldOwner === state.playerNationId ? 'danger' : 'victory'
      );
    } else {
      const stagingPort = findFriendlyPort();
      for (const d of embarkedDivs) {
        d.embarkedMissionId = null;
        d.provinceId = stagingPort;
        d.moveOrder = {
          targetProvinceId: toProv.id,
          originProvinceId: stagingPort,
          progress: 1,
          totalDays: 1,
        };
      }
      let battle = state.battles.find(
        (b) => b.provinceId === toProv.id && b.attackerNationId === mission.ownerId
      );
      if (!battle) {
        const initProgress = Math.min(68, 46 + Math.round(mission.shoreSupport * 35));
        battle = {
          id: nextId('bat'),
          provinceId: toProv.id,
          attackerNationId: mission.ownerId,
          defenderNationId: toProv.ownerId,
          originProvinceIds: [stagingPort],
          attackerPower: 10,
          defenderPower: 10,
          progress: initProgress,
          daysActive: 0,
          modifiersSummary: mission.shoreSupport > 0 ? [`Naval Bombardment +${Math.round(mission.shoreSupport * 100)}%`] : [],
          attackerCasualties: 0,
          defenderCasualties: 0,
          momentum: mission.shoreSupport > 0 ? 6 : 0,
          tacticalPhase: mission.shoreSupport > 0 ? 'assault' : 'probe',
          attackerDivCount: embarkedDivs.length,
          defenderDivCount: defenders.length,
          boostedByNationId: null,
        };
        state.battles.push(battle);
        if (mission.ownerId === state.playerNationId || toProv.ownerId === state.playerNationId) {
          battleStarted = true;
        }
        if (isHumanNation(state, toProv.ownerId)) {
          pushAttackAlert(
            state.attackAlerts,
            state.notifiedWarAttackers,
            state.day,
            mission.ownerId,
            'battle_started',
            toProv.id,
            undefined,
            toProv.ownerId
          );
        }
      } else if (!battle.originProvinceIds.includes(stagingPort)) {
        battle.originProvinceIds.push(stagingPort);
      }
    }
  }
  state.navalMissions = remainingMissions;

  // 4. Resolve Active Province Battles
  const survivingBattles: Battle[] = [];
  for (const battle of state.battles) {
    const targetProv = state.provinces[battle.provinceId];
    const allBattleAttackers = state.divisions.filter(
      (d) =>
        d.ownerId === battle.attackerNationId &&
        d.moveOrder?.targetProvinceId === battle.provinceId
    );
    if (
      !targetProv ||
      targetProv.ownerId !== battle.defenderNationId ||
      getRelation(state, battle.attackerNationId, battle.defenderNationId).status !== 'war'
    ) {
      for (const a of allBattleAttackers) {
        a.moveOrder = null;
      }
      continue;
    }

    const attackers = allBattleAttackers.filter((d) => d.org > 5);
    const allDefenders = state.divisions.filter(
      (d) =>
        d.provinceId === battle.provinceId &&
        !d.embarkedMissionId &&
        (d.ownerId === battle.defenderNationId ||
          getRelation(state, d.ownerId, battle.defenderNationId).status === 'alliance')
    );
    const defenders = allDefenders.filter((d) => d.org > 5);

    if (attackers.length === 0) {
      // Attack stalled / exhausted: clear move orders (and displace if stranded) for all attackers including <= 5 ORG
      const displacedIds = new Set<string>();
      for (const a of allBattleAttackers) {
        a.moveOrder = null;
        const originProv = state.provinces[a.provinceId];
        if (
          !originProv ||
          (originProv.ownerId !== a.ownerId &&
            getRelation(state, originProv.ownerId, a.ownerId).status !== 'alliance')
        ) {
          const fallback = originProv?.neighbors.find(
            (nid) =>
              state.provinces[nid]?.ownerId === a.ownerId ||
              getRelation(state, state.provinces[nid]?.ownerId, a.ownerId).status === 'alliance'
          );
          if (fallback) {
            a.provinceId = fallback;
          } else {
            displacedIds.add(a.id);
          }
        }
      }
      if (displacedIds.size > 0) {
        state.divisions = state.divisions.filter((d) => !displacedIds.has(d.id));
      }
      if (battle.attackerNationId === state.playerNationId) state.stats.battlesLost += 1;
      if (battle.defenderNationId === state.playerNationId) state.stats.battlesWon += 1;
      recordBattleEngagement(state, {
        provinceId: targetProv.id,
        attackerNationId: battle.attackerNationId,
        defenderNationId: battle.defenderNationId,
        winnerNationId: battle.defenderNationId,
        loserNationId: battle.attackerNationId,
        outcome: 'stalled',
        startedDay: Math.max(0, state.day - Math.max(1, battle.daysActive)),
        endedDay: state.day,
        durationDays: Math.max(1, battle.daysActive),
        attackerCasualties: Math.round(battle.attackerCasualties || 0),
        defenderCasualties: Math.round(battle.defenderCasualties || 0),
        attackerPower: battle.attackerPower,
        defenderPower: battle.defenderPower,
        attackerDivCount: battle.attackerDivCount || allBattleAttackers.length,
        defenderDivCount: battle.defenderDivCount || allDefenders.length,
        originCount: battle.originProvinceIds.length,
        finalPhase: battle.tacticalPhase || 'hold',
        modifiersSummary: [...battle.modifiersSummary],
      });
      continue;
    }

    const atkForce = computeAttackForce(
      state,
      attackers,
      battle.attackerNationId,
      battle.originProvinceIds,
      targetProv
    );
    const defForce = computeDefenseForce(state, defenders, targetProv);

    battle.attackerPower = Math.round(atkForce.power);
    battle.defenderPower = Math.round(defForce.power);
    battle.attackerDivCount = attackers.length;
    battle.defenderDivCount = defenders.length;
    battle.modifiersSummary = [...atkForce.modifiers, ...defForce.modifiers];
    battle.daysActive += 1;

    const ratio = atkForce.power / (atkForce.power + defForce.power);
    // Modernized combat pacing: tactical momentum + phase inertia + multi-axis flanking smooth out erratic spikes
    const prevMomentum = battle.momentum || 0;
    const rawDrive = (ratio - 0.5) * 16 + prevMomentum * 0.28;
    const tacticalSwing = (Math.random() - 0.5) * 4.5;
    const shift = Math.max(-14, Math.min(14, rawDrive + tacticalSwing));
    battle.momentum = Math.max(-25, Math.min(25, Math.round((prevMomentum * 0.55 + shift * 1.15) * 10) / 10));
    battle.progress = Math.max(0, Math.min(100, battle.progress + shift));
    battle.tacticalPhase = computeTacticalPhase(
      battle.progress,
      battle.momentum,
      battle.originProvinceIds.length,
      battle.daysActive
    );

    // Apply ORG & HP attrition plus daily manpower casualty tracking
    const atkCasualtyMult = Math.max(
      0.25,
      Math.min(1.8, 1 - getEffectiveNationModifiers(state.nations[battle.attackerNationId]).casualtyReduction)
    );
    const defCasualtyMult = Math.max(
      0.25,
      Math.min(1.8, 1 - getEffectiveNationModifiers(state.nations[battle.defenderNationId]).casualtyReduction)
    );
    const defenderEntrenchMitigation = Math.min(
      0.3,
      targetProv.fortLevel * 0.08 + TERRAIN_INFO[targetProv.terrain].defenseMod * 0.25
    );

    let dayAtkCas = 0;
    let dayDefCas = 0;
    for (const a of attackers) {
      const dmgRoll = 0.84 + Math.random() * 0.32;
      a.org = Math.max(0, a.org - (3.0 + (1 - ratio) * 7.4) * dmgRoll);
      const hpDrop = 1.35 * atkCasualtyMult * dmgRoll;
      a.hp = Math.max(20, a.hp - hpDrop);
      a.planningBonus = Math.max(0, (a.planningBonus || 0) - 4);
      dayAtkCas += Math.round(hpDrop * 52 + (1 - ratio) * 28);
    }
    if (defenders.length === 0) {
      dayDefCas += Math.round(18 + ratio * 22);
    } else {
      for (const d of defenders) {
        const dmgRoll = 0.84 + Math.random() * 0.32;
        d.org = Math.max(0, d.org - (2.8 + ratio * 7.8) * (1 - defenderEntrenchMitigation) * dmgRoll);
        const hpDrop = 1.35 * defCasualtyMult * (1 - defenderEntrenchMitigation * 0.45) * dmgRoll;
        d.hp = Math.max(20, d.hp - hpDrop);
        dayDefCas += Math.round(hpDrop * 48 + ratio * 24);
      }
    }
    battle.attackerCasualties = (battle.attackerCasualties || 0) + dayAtkCas;
    battle.defenderCasualties = (battle.defenderCasualties || 0) + dayDefCas;

    const defendersBroken =
      allDefenders.length === 0
        ? battle.daysActive >= 2 && battle.progress >= 88
        : battle.daysActive >= 3 && battle.progress >= 58 && allDefenders.every((d) => d.org <= 10);

    if (battle.progress >= 100 || defendersBroken) {
      // Attacker wins province!
      const oldOwnerId = targetProv.ownerId;
      targetProv.ownerId = battle.attackerNationId;
      targetProv.isCapital = false;
      provinceCaptured = true;
      lastCaptorByNation[oldOwnerId] = battle.attackerNationId;
      lastLostProvinceByNation[oldOwnerId] = targetProv.id;
      if (oldOwnerId === state.playerNationId) {
        state.stats.provincesLost += 1;
        lastPlayerCaptor = battle.attackerNationId;
      }

      pushNews(
        state.newsFeed,
        state.day,
        `${state.nations[battle.attackerNationId].name} captures ${targetProv.name} from ${state.nations[oldOwnerId].name}!`,
        `${getRuNationName(state, battle.attackerNationId)} захватывает ${getRuProvinceName(targetProv)} у страны ${getRuNationName(state, oldOwnerId)}!`,
        oldOwnerId === state.playerNationId ? 'danger' : battle.attackerNationId === state.playerNationId ? 'victory' : 'warning'
      );

      // Retreat surviving defenders to adjacent friendly province, or disband if encircled!
      const findRetreatFor = (ownerId: NationId): string | undefined =>
        targetProv.neighbors.find((nid) => {
          const nProv = state.provinces[nid];
          if (!nProv) return false;
          return nProv.ownerId === ownerId || getRelation(state, nProv.ownerId, ownerId).status === 'alliance';
        });

      let encircledLosses = 0;
      let shatteredCount = 0;
      state.divisions = state.divisions.filter((d) => {
        if (d.provinceId === targetProv.id && d.ownerId !== battle.attackerNationId) {
          const divRetreatProv = findRetreatFor(d.ownerId);
          if (divRetreatProv) {
            d.provinceId = divRetreatProv;
            d.org = Math.max(28, d.org);
            d.entrenched = 0;
            d.planningBonus = 0;
            d.moveOrder = null;
            return true;
          }
          // Encircled and destroyed!
          shatteredCount += 1;
          encircledLosses += Math.round(d.hp * 6.5);
          return false;
        }
        return true;
      });
      battle.defenderCasualties = (battle.defenderCasualties || 0) + encircledLosses;

      // Update War Support from battle result & encirclement pocket collapse
      const atkNationRef = state.nations[battle.attackerNationId];
      const defNationRef = state.nations[oldOwnerId];
      if (atkNationRef) {
        atkNationRef.warSupport = Math.min(
          100,
          getWarSupport(atkNationRef) + (shatteredCount > 0 ? 4 : 2)
        );
      }
      if (defNationRef) {
        defNationRef.warSupport = Math.max(
          15,
          getWarSupport(defNationRef) - (shatteredCount > 0 ? 5 : 2)
        );
      }

      if (shatteredCount > 0) {
        pushNews(
          state.newsFeed,
          state.day,
          `Pocket collapsed in ${targetProv.name}! ${shatteredCount} encircled ${state.nations[oldOwnerId].adjective} division(s) shattered!`,
          `Котёл в провинции ${getRuProvinceName(targetProv)} закрыт! Уничтожены окружённые дивизии (${shatteredCount})!`,
          oldOwnerId === state.playerNationId ? 'danger' : battle.attackerNationId === state.playerNationId ? 'victory' : 'warning'
        );
        if (battle.attackerNationId === state.playerNationId || oldOwnerId === state.playerNationId) {
          state.logs.unshift({
            id: nextId('log'),
            day: state.day,
            dateLabel: formatGameDate(state.day),
            text: `Encirclement pocket closed in ${targetProv.name}: ${shatteredCount} division(s) shattered!`,
            ruText: `Окружение в провинции ${getRuProvinceName(targetProv)}: уничтожено дивизий — ${shatteredCount}!`,
            tone: battle.attackerNationId === state.playerNationId ? 'victory' : 'danger',
          });
        }
      }

      // Advance ALL battle attackers (including <= 5 ORG divisions) into captured province
      for (const a of allBattleAttackers) {
        a.provinceId = targetProv.id;
        a.moveOrder = null;
      }

      recordBattleEngagement(state, {
        provinceId: targetProv.id,
        attackerNationId: battle.attackerNationId,
        defenderNationId: oldOwnerId,
        winnerNationId: battle.attackerNationId,
        loserNationId: oldOwnerId,
        outcome: 'captured',
        startedDay: Math.max(0, state.day - Math.max(1, battle.daysActive)),
        endedDay: state.day,
        durationDays: Math.max(1, battle.daysActive),
        attackerCasualties: Math.round(battle.attackerCasualties || 0),
        defenderCasualties: Math.round(battle.defenderCasualties || 0),
        shatteredDivisions: shatteredCount > 0 ? shatteredCount : undefined,
        attackerPower: battle.attackerPower,
        defenderPower: battle.defenderPower,
        attackerDivCount: attackers.length,
        defenderDivCount: allDefenders.length,
        originCount: battle.originProvinceIds.length,
        finalPhase: battle.tacticalPhase || 'breakthrough',
        modifiersSummary: [...battle.modifiersSummary],
      });

      if (battle.attackerNationId === state.playerNationId) {
        state.stats.battlesWon += 1;
        state.stats.provincesCaptured += 1;
        state.logs.unshift({
          id: nextId('log'),
          day: state.day,
          dateLabel: formatGameDate(state.day),
          text: `Victory at ${targetProv.name}! Captured from ${state.nations[oldOwnerId].name}.`,
          ruText: `Победа в битве за ${getRuProvinceName(targetProv)}! Захвачено у страны ${getRuNationName(state, oldOwnerId)}.`,
          tone: 'victory',
        });
      } else if (oldOwnerId === state.playerNationId) {
        state.stats.battlesLost += 1;
        state.logs.unshift({
          id: nextId('log'),
          day: state.day,
          dateLabel: formatGameDate(state.day),
          text: `Lost ${targetProv.name} to ${state.nations[battle.attackerNationId].name}!`,
          ruText: `Потеряна провинция ${getRuProvinceName(targetProv)} (${getRuNationName(state, battle.attackerNationId)})!`,
          tone: 'danger',
        });
      }
    } else if (battle.progress <= 0 || (battle.daysActive >= 3 && attackers.every((a) => a.org <= 10))) {
      // Defender holds! Clear move orders for ALL battle attackers including low-ORG divisions
      const displacedIds = new Set<string>();
      for (const a of allBattleAttackers) {
        a.moveOrder = null;
        const originProv = state.provinces[a.provinceId];
        if (
          !originProv ||
          (originProv.ownerId !== a.ownerId &&
            getRelation(state, originProv.ownerId, a.ownerId).status !== 'alliance')
        ) {
          const fallback = originProv?.neighbors.find(
            (nid) =>
              state.provinces[nid]?.ownerId === a.ownerId ||
              getRelation(state, state.provinces[nid]?.ownerId, a.ownerId).status === 'alliance'
          );
          if (fallback) {
            a.provinceId = fallback;
          } else {
            displacedIds.add(a.id);
          }
        }
      }
      if (displacedIds.size > 0) {
        state.divisions = state.divisions.filter((d) => !displacedIds.has(d.id));
      }

      recordBattleEngagement(state, {
        provinceId: targetProv.id,
        attackerNationId: battle.attackerNationId,
        defenderNationId: battle.defenderNationId,
        winnerNationId: battle.defenderNationId,
        loserNationId: battle.attackerNationId,
        outcome: 'repulsed',
        startedDay: Math.max(0, state.day - Math.max(1, battle.daysActive)),
        endedDay: state.day,
        durationDays: Math.max(1, battle.daysActive),
        attackerCasualties: Math.round(battle.attackerCasualties || 0),
        defenderCasualties: Math.round(battle.defenderCasualties || 0),
        attackerPower: battle.attackerPower,
        defenderPower: battle.defenderPower,
        attackerDivCount: attackers.length,
        defenderDivCount: allDefenders.length,
        originCount: battle.originProvinceIds.length,
        finalPhase: battle.tacticalPhase || 'counterattack',
        modifiersSummary: [...battle.modifiersSummary],
      });

      pushNews(
        state.newsFeed,
        state.day,
        `${state.nations[battle.defenderNationId].name} repulses ${state.nations[battle.attackerNationId].name} at ${targetProv.name}!`,
        `${getRuNationName(state, battle.defenderNationId)} отбила натиск страны ${getRuNationName(state, battle.attackerNationId)} (${getRuProvinceName(targetProv)})!`,
        battle.defenderNationId === state.playerNationId ? 'victory' : 'info'
      );
      if (battle.attackerNationId === state.playerNationId) {
        state.stats.battlesLost += 1;
        state.logs.unshift({
          id: nextId('log'),
          day: state.day,
          dateLabel: formatGameDate(state.day),
          text: `Offensive at ${targetProv.name} repulsed.`,
          ruText: `Наступление на ${getRuProvinceName(targetProv)} отбито противником.`,
          tone: 'warning',
        });
      } else if (battle.defenderNationId === state.playerNationId) {
        state.stats.battlesWon += 1;
        state.logs.unshift({
          id: nextId('log'),
          day: state.day,
          dateLabel: formatGameDate(state.day),
          text: `Held ${targetProv.name} against ${state.nations[battle.attackerNationId].name}!`,
          ruText: `Удержана провинция ${getRuProvinceName(targetProv)} против страны ${getRuNationName(state, battle.attackerNationId)}!`,
          tone: 'victory',
        });
      }
    } else {
      if (battle.daysActive === 2 || battle.daysActive % 3 === 0) {
        if (battle.progress >= 58) {
          pushNews(
            state.newsFeed,
            state.day,
            `${state.nations[battle.defenderNationId].name} is losing to ${state.nations[battle.attackerNationId].name} in ${targetProv.name}!`,
            `${getRuNationName(state, battle.defenderNationId)} проигрывает стране ${getRuNationName(state, battle.attackerNationId)} в битве за ${getRuProvinceName(targetProv)}!`,
            battle.defenderNationId === state.playerNationId ? 'danger' : 'warning'
          );
        } else if (battle.progress <= 42) {
          pushNews(
            state.newsFeed,
            state.day,
            `${state.nations[battle.attackerNationId].name} is losing ground to ${state.nations[battle.defenderNationId].name} at ${targetProv.name}!`,
            `${getRuNationName(state, battle.attackerNationId)} уступает стране ${getRuNationName(state, battle.defenderNationId)} под городом ${getRuProvinceName(targetProv)}!`,
            battle.attackerNationId === state.playerNationId ? 'warning' : 'info'
          );
        }
      }
      survivingBattles.push(battle);
    }
  }
  state.battles = survivingBattles;

  // 4b. Evacuate or scuttle ships stationed in newly captured ports
  if (state.ships.length > 0) {
    const relocatedShips: ShipUnit[] = [];
    for (const s of state.ships) {
      const p = state.provinces[s.provinceId];
      const stillFriendly =
        p && (p.ownerId === s.ownerId || getRelation(state, s.ownerId, p.ownerId).status === 'alliance');
      if (stillFriendly) {
        relocatedShips.push(s);
        continue;
      }
      const altPort = Object.values(state.provinces).find(
        (cp) => cp.ownerId === s.ownerId && isCoastalProvince(cp.id)
      );
      if (altPort) {
        relocatedShips.push({ ...s, provinceId: altPort.id });
      }
    }
    state.ships = relocatedShips;
  }

  // 5. Check Nation Elimination & Relocate Capital if needed (single-pass province ownership map)
  const ownedByNation = {} as Record<NationId, Province[]>;
  for (const nid of Object.keys(state.nations) as NationId[]) {
    ownedByNation[nid] = [];
  }
  for (const pid of Object.keys(state.provinces)) {
    const prov = state.provinces[pid];
    ownedByNation[prov.ownerId]?.push(prov);
  }

  let capitulatedToPlayerCandidate: {
    targetNationId: NationId;
    capturedProvinceId: string;
    source: 'capitulation';
  } | null = null;

  for (const nationId of Object.keys(state.nations) as NationId[]) {
    const nation = state.nations[nationId];
    if (nation.eliminated) continue;
    const owned = ownedByNation[nationId] || [];
    if (owned.length === 0) {
      const rawCap = lastCaptorByNation[nationId] || null;
      const effCap =
        rawCap && state.nations[rawCap]?.puppetOf ? state.nations[rawCap].puppetOf! : rawCap;
      if (effCap && effCap !== nationId && isHumanNation(state, effCap)) {
        const offerPayload = {
          targetNationId: nationId,
          capturedProvinceId: lastLostProvinceByNation[nationId] || nation.capitalProvinceId,
          source: 'capitulation' as const,
        };
        if (state.multiplayerMode) {
          if (!state.subjugationOffersByNation?.[effCap]) {
            state.subjugationOffersByNation = {
              ...(state.subjugationOffersByNation || {}),
              [effCap]: offerPayload,
            };
          }
        } else if (!capitulatedToPlayerCandidate && effCap === state.playerNationId) {
          capitulatedToPlayerCandidate = offerPayload;
        }
      }

      nation.eliminated = true;
      nation.activeTechs = [];
      nation.queuedTechs = [];
      nation.activeFocus = null;
      nation.productionQueue = [];
      state.divisions = state.divisions.filter((d) => d.ownerId !== nationId);
      state.ships = state.ships.filter((s) => s.ownerId !== nationId);
      state.navalMissions = state.navalMissions.filter((m) => m.ownerId !== nationId);
      if (state.puppetOffer?.overlordNationId === nationId) {
        state.puppetOffer = null;
      }
      if (state.diplomaticOffer?.fromNationId === nationId) {
        state.diplomaticOffer = null;
      }
      if (state.diplomaticOffersByNation) {
        for (const key of Object.keys(state.diplomaticOffersByNation) as NationId[]) {
          if (key === nationId || state.diplomaticOffersByNation[key]?.fromNationId === nationId) {
            delete state.diplomaticOffersByNation[key];
          }
        }
      }
      if (state.puppetOffersByNation) {
        for (const key of Object.keys(state.puppetOffersByNation) as NationId[]) {
          if (key === nationId || state.puppetOffersByNation[key]?.overlordNationId === nationId) {
            delete state.puppetOffersByNation[key];
          }
        }
      }
      state.logs.unshift({
        id: nextId('log'),
        day: state.day,
        dateLabel: formatGameDate(state.day),
        text: `${nation.name} has capitulated!`,
        ruText: `${getRuNationName(state, nationId)} капитулировала!`,
        tone: nationId === state.playerNationId ? 'danger' : 'info',
      });
      pushNews(
        state.newsFeed,
        state.day,
        `${nation.name} has capitulated!`,
        `${getRuNationName(state, nationId)} капитулировала!`,
        'danger'
      );

      // Auto-liberate ALL puppets (player or AI) if their suzerain capitulates
      for (const subId of Object.keys(state.nations) as NationId[]) {
        if (subId === nationId) continue;
        const sub = state.nations[subId];
        if (!sub || sub.eliminated || sub.puppetOf !== nationId) continue;
        const hadPuppetSpirit = sub.spirits.some((s) => s.id === 'puppet_subject');
        sub.spirits = sub.spirits.filter((s) => s.id !== 'puppet_subject');
        if (hadPuppetSpirit) {
          sub.modifiers.factoryOutput += 0.25;
          sub.modifiers.defenseBonus -= 0.15;
        }
        sub.puppetOf = null;
        if (subId === state.playerNationId) {
          state.puppetOf = null;
          state.puppetOffer = null;
          state.logs.unshift({
            id: nextId('log'),
            day: state.day,
            dateLabel: formatGameDate(state.day),
            text: `${nation.name} collapsed! ${sub.name} is free from puppet rule.`,
            ruText: `${getRuNationName(state, nationId)} пала! ${getRuNationName(state, subId)} освободилась от статуса марионетки.`,
            tone: 'victory',
          });
        }
        pushNews(
          state.newsFeed,
          state.day,
          `With ${nation.name}'s collapse, ${sub.name} regains full sovereignty!`,
          `После краха страны ${getRuNationName(state, nationId)} ${getRuNationName(state, subId)} вновь обрела независимость!`,
          'victory'
        );
      }
    } else if (state.provinces[nation.capitalProvinceId]?.ownerId !== nationId) {
      // Relocate capital to highest-VP remaining province
      const nextCap = [...owned].sort((a, b) => b.victoryPoints - a.victoryPoints)[0];
      nation.capitalProvinceId = nextCap.id;
      nextCap.isCapital = true;
      pushNews(
        state.newsFeed,
        state.day,
        `${nation.name} evacuates its capital to ${nextCap.name}!`,
        `Столица страны ${getRuNationName(state, nationId)} перенесена в город ${getRuProvinceName(nextCap)}!`,
        'warning'
      );
    }
  }

  // 6. Check Last-Province 33% Puppet Offer (Player Choice vs AI Auto-Puppet) & Victory / Defeat Calculation
  for (const nid of Object.keys(state.nations) as NationId[]) {
    const curNation = state.nations[nid];
    if (curNation.eliminated) continue;
    const nidOwned = ownedByNation[nid] || [];

    if (nidOwned.length > 1 && curNation.lastStandRollDone && !curNation.puppetOf) {
      curNation.lastStandRollDone = false;
      if (nid === state.playerNationId) {
        state.lastStandRollDone = false;
      }
    }

    if (
      nid !== state.playerNationId &&
      nidOwned.length === 1 &&
      !curNation.puppetOf &&
      !curNation.lastStandRollDone
    ) {
      const lastProv = nidOwned[0];
      const activeInvader = state.battles.find(
        (b) => b.provinceId === lastProv.id && b.defenderNationId === nid
      )?.attackerNationId;
      const neighborInvader = lastProv.neighbors
        .map((adjId) => state.provinces[adjId]?.ownerId)
        .find(
          (oid): oid is NationId =>
            Boolean(oid) &&
            oid !== nid &&
            getRelation(state, nid, oid!).status === 'war'
        );
      const rawCaptorId = lastCaptorByNation[nid] || activeInvader || neighborInvader || null;
      const effectiveCaptorId =
        rawCaptorId && state.nations[rawCaptorId]?.puppetOf
          ? state.nations[rawCaptorId].puppetOf!
          : rawCaptorId;

      if (
        effectiveCaptorId &&
        effectiveCaptorId !== nid &&
        !state.nations[effectiveCaptorId]?.eliminated
      ) {
        curNation.lastStandRollDone = true;
        if (isHumanNation(state, effectiveCaptorId)) {
          const hasSubOffer =
            state.multiplayerMode
              ? Boolean(state.subjugationOffersByNation?.[effectiveCaptorId])
              : Boolean(state.subjugationOffer);
          if (
            !isHumanNation(state, nid) &&
            !hasSubOffer &&
            !state.puppetOffer &&
            (state.multiplayerMode || (!state.diplomaticOffer && !state.activeMiniEvent)) &&
            Math.random() < 0.35
          ) {
            const subPayload = {
              targetNationId: nid,
              capturedProvinceId: lastProv.id,
              source: 'last_province' as const,
            };
            if (state.multiplayerMode) {
              state.subjugationOffersByNation = {
                ...(state.subjugationOffersByNation || {}),
                [effectiveCaptorId]: subPayload,
              };
            } else {
              state.subjugationOffer = subPayload;
              state.paused = true;
            }
          }
        } else if (!isHumanNation(state, nid) && Math.random() < 0.33) {
          applyPuppetTreatyInPlace(state, nid, effectiveCaptorId);
        }
      }
    }
  }

  const playerOwned = ownedByNation[state.playerNationId] || [];
  let playerVP = 0;
  for (const p of playerOwned) {
    playerVP += p.victoryPoints;
  }

  if (
    !state.multiplayerMode &&
    playerOwned.length === 1 &&
    !state.puppetOf &&
    !state.puppetOffer &&
    !state.lastStandRollDone
  ) {
    const lastProv = playerOwned[0];
    const activeInvader = state.battles.find(
      (b) => b.provinceId === lastProv.id && b.defenderNationId === state.playerNationId
    )?.attackerNationId;
    const neighborInvader = lastProv.neighbors
      .map((nid) => state.provinces[nid]?.ownerId)
      .find(
        (oid): oid is NationId =>
          Boolean(oid) &&
          oid !== state.playerNationId &&
          getRelation(state, state.playerNationId, oid!).status === 'war'
      );
    const rawCaptorId = lastPlayerCaptor || activeInvader || neighborInvader || null;
    const captorId =
      rawCaptorId && state.nations[rawCaptorId]?.puppetOf
        ? state.nations[rawCaptorId].puppetOf!
        : rawCaptorId;

    if (captorId && !state.nations[captorId]?.eliminated) {
      state.lastStandRollDone = true;
      state.nations[state.playerNationId].lastStandRollDone = true;
      if (Math.random() < 0.33) {
        state.puppetOffer = { overlordNationId: captorId };
        state.paused = true;
        pushNews(
          state.newsFeed,
          state.day,
          `${state.nations[captorId].name} offers puppet terms to ${state.nations[state.playerNationId].name}!`,
          `${getRuNationName(state, captorId)} предлагает стране ${getRuNationName(state, state.playerNationId)} стать марионеткой!`,
          'warning'
        );
        state.logs.unshift({
          id: nextId('log'),
          day: state.day,
          dateLabel: formatGameDate(state.day),
          text: `Only 1 province remains! ${state.nations[captorId].name} offered puppet status.`,
          ruText: `Осталась 1 провинция! ${getRuNationName(state, captorId)} предложила статус марионетки.`,
          tone: 'warning',
        });
      }
    }
  }

  if (state.multiplayerMode) {
    // Check if any contender reached European Victory Target VP
    let winnerId: NationId | null = null;
    for (const nid of Object.keys(state.nations) as NationId[]) {
      if (state.nations[nid].eliminated) continue;
      const vpSum = (ownedByNation[nid] || []).reduce((s, p) => s + p.victoryPoints, 0);
      if (vpSum >= state.victoryTargetVP) {
        winnerId = nid;
        break;
      }
    }
    if (winnerId) {
      state.screen = 'VICTORY';
      state.winnerNationId = winnerId;
      state.paused = true;
      state.puppetOffer = null;
      state.subjugationOffer = null;
    }
  } else if (playerOwned.length === 0 || state.nations[state.playerNationId].eliminated) {
    state.nations[state.playerNationId].eliminated = true;
    state.screen = 'DEFEAT';
    state.paused = true;
    state.puppetOffer = null;
    state.subjugationOffer = null;
    if (lastPlayerCaptor) {
      state.defeatedByNationId = lastPlayerCaptor;
    }
  } else if (playerVP >= state.victoryTargetVP) {
    state.screen = 'VICTORY';
    state.winnerNationId = state.playerNationId;
    state.paused = true;
    state.puppetOffer = null;
    state.subjugationOffer = null;
  } else if (
    !state.subjugationOffer &&
    !state.puppetOffer &&
    capitulatedToPlayerCandidate
  ) {
    state.subjugationOffer = capitulatedToPlayerCandidate;
    state.paused = true;
  }

  state.logs = state.logs.slice(0, 30);

  // 7. Run AI / Auto-Frontline automation every 2 days
  let finalState = state;
  if (finalState.screen === 'PLAYING' && finalState.day % 2 === 0) {
    for (const nid of Object.keys(finalState.nations) as NationId[]) {
      if (isHumanNation(finalState, nid)) {
        const autoOn =
          nid === finalState.playerNationId
            ? finalState.autoFrontline
            : Boolean(finalState.autoFrontlineByNation?.[nid]);
        if (autoOn) {
          finalState = runAutomationForNation(finalState, nid, true);
        }
      } else {
        finalState = runAutomationForNation(finalState, nid, false);
      }
    }
  }

  // 8. Contextual Dawn Empires Mini-Events (paced out slightly less often, disabled in multiplayer to avoid cross-player force pauses)
  if (
    !finalState.multiplayerMode &&
    finalState.screen === 'PLAYING' &&
    !finalState.puppetOffer &&
    !finalState.subjugationOffer &&
    !finalState.diplomaticOffer &&
    !finalState.activeMiniEvent
  ) {
    const daysSinceLast = finalState.day - (finalState.lastMiniEventDay || 0);
    const readyForFirst = (finalState.triggeredMiniEventIds?.length || 0) === 0 && finalState.day >= 8;
    const readyForNext = daysSinceLast >= 18;
    if ((readyForFirst || readyForNext) && (daysSinceLast >= 27 || Math.random() < 0.14)) {
      const nextEvent = pickEligibleMiniEvent(finalState, () => nextId('evt'));
      if (nextEvent) {
        finalState = {
          ...finalState,
          paused: true,
          activeMiniEvent: nextEvent,
          lastMiniEventDay: finalState.day,
        };
      }
    }
  }

  return { state: finalState, events: { battleStarted, provinceCaptured } };
}
