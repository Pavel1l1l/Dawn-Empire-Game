export type NationId =
  | 'germany'
  | 'france'
  | 'uk'
  | 'ussr'
  | 'italy'
  | 'poland'
  | 'benelux'
  | 'yugoslavia'
  | 'spain'
  | 'nordic'
  | 'balkans'
  | 'turkey'
  | 'algeria'
  | 'african_union'
  | 'asian_pact'
  | 'morocco'
  | 'portugal'
  | 'greece'
  | 'finland';

export type CombatPhase =
  | 'probe'
  | 'assault'
  | 'breakthrough'
  | 'hold'
  | 'counterattack'
  | 'encirclement';

export type CommandDirectiveId = 'emergency_conscription' | 'war_bonds' | 'training_surge';

export type TerrainType = 'plains' | 'forest' | 'mountains' | 'urban' | 'coastal';

export type UnitType = 'infantry' | 'armor' | 'artillery';

export type ShipType = 'destroyer' | 'cruiser' | 'battleship' | 'transport';

export type FleetUpgradeKind = 'hull' | 'firepower' | 'transport';

export interface FleetUpgrades {
  hull: number; // 0 - 3
  firepower: number; // 0 - 3
  transport: number; // 0 - 3
}

export interface ShipUnit {
  id: string;
  name: string;
  ownerId: NationId;
  provinceId: string;
  shipType: ShipType;
  hp: number;
}

export interface NavalMission {
  id: string;
  ownerId: NationId;
  fromProvinceId: string;
  toProvinceId: string;
  divisionIds: string[];
  escortPower: number;
  shoreSupport: number;
  shipCount: number;
  progress: number;
  totalDays: number;
}

export type Difficulty = 'recruit' | 'commander' | 'marshal';

export type GameScreen = 'TITLE_MENU' | 'PLAYING' | 'VICTORY' | 'DEFEAT';

export type DiplomaticStatus = 'peace' | 'war' | 'alliance' | 'nap';

export type DiplomacyAction =
  | 'improve'
  | 'nap'
  | 'alliance'
  | 'break_alliance'
  | 'propose_peace'
  | 'declare_war'
  | 'uprising'
  | 'send_aid';

export interface PeaceEvaluation {
  canOffer: boolean;
  willing: boolean;
  extremeCase: boolean;
  targetStrength: number;
  proposerStrength: number;
  powerRatio: number;
  reason: 'willing' | 'extreme_crisis' | 'enemy_stronger';
}

export type MapMode = 'political' | 'terrain' | 'supply';

export interface DivisionMoveOrder {
  targetProvinceId: string;
  originProvinceId: string;
  progress: number;
  totalDays: number;
}

export type ConscriptionLaw = 'volunteer' | 'limited' | 'extensive' | 'total_levy';
export type EconomyLaw = 'civilian' | 'early_mob' | 'war_economy' | 'total_war';
export type BattlePosture = 'cautious' | 'balanced' | 'spearhead';

export interface Division {
  id: string;
  name: string;
  ownerId: NationId;
  provinceId: string;
  type: UnitType;
  hp: number; // 0 - 100
  org: number; // 0 - 100
  entrenched: number; // 0 - 25 (%)
  planningBonus?: number; // 0 - 25 (%) frontline battleplan bonus
  moveOrder: DivisionMoveOrder | null;
  embarkedMissionId?: string | null;
}

export interface Province {
  id: string;
  name: string;
  ownerId: NationId;
  initialOwnerId: NationId;
  terrain: TerrainType;
  isCapital: boolean;
  victoryPoints: number;
  factories: number;
  fortLevel: number; // 0 - 3
  supplyHubLevel?: number; // 0 - 2
  radarLevel?: number; // 0 - 2
  neighbors: string[];
  seaCrossings: string[]; // subset of neighbors across water straits
  center: [number, number];
  polygon: string; // SVG points string
}

export interface ProductionOrder {
  id: string;
  kind: 'division' | 'factory' | 'fort' | 'supply_hub' | 'radar' | 'ship';
  unitType?: UnitType;
  shipType?: ShipType;
  provinceId: string;
  daysRemaining: number;
  totalDays: number;
  supplyCost?: number;
  manpowerCost?: number;
}

export interface NationModifiers {
  infantryAttack: number; // e.g. 0.2 = +20%
  armorAttack: number;
  artillerySupport: number;
  defenseBonus: number;
  factoryOutput: number;
  manpowerGrowthMod: number; // e.g. 0.4 = +40%, -0.15 = -15%
  trainingSpeedMod: number; // e.g. 0.2 = +20% slower, -0.15 = 15% faster
  casualtyReduction: number;
  combinedArmsBonus: number;
  extraResearchSlot: boolean;
  marchSpeedMod?: number;
  crossingPenaltyReduction?: number;
  breakthroughBonus?: number;
  commandPointsDaily?: number;
}

export type NationalSpiritModifierDeltas = Partial<
  Pick<
    NationModifiers,
    | 'infantryAttack'
    | 'armorAttack'
    | 'artillerySupport'
    | 'defenseBonus'
    | 'factoryOutput'
    | 'manpowerGrowthMod'
    | 'trainingSpeedMod'
    | 'casualtyReduction'
    | 'combinedArmsBonus'
    | 'marchSpeedMod'
    | 'crossingPenaltyReduction'
    | 'breakthroughBonus'
    | 'commandPointsDaily'
  >
>;

export interface NationalSpirit {
  id: string;
  name: string;
  polarity: 'positive' | 'negative' | 'mixed';
  effectSummary: string;
  description: string;
  removableByFocusId?: string;
  source?: 'initial' | 'focus' | 'event' | 'treaty';
  sourceLabel?: string;
  modifierDeltas?: NationalSpiritModifierDeltas;
  startedDay?: number;
  expiresDay?: number;
  ruName?: string;
  ruEffectSummary?: string;
  ruDescription?: string;
}

export interface NationState {
  id: NationId;
  name: string;
  shortName: string;
  adjective: string;
  color: string;
  borderColor: string;
  flagCode: string;
  playable: boolean;
  difficultyLabel: string;
  summary: string;
  focusOverview: string;
  spirits: NationalSpirit[];
  capitalProvinceId: string;
  manpower: number;
  supplies: number;
  commandPoints: number;
  stability: number; // 0 - 100
  warSupport?: number; // 0 - 100
  conscriptionLaw?: ConscriptionLaw;
  economyLaw?: EconomyLaw;
  battlePosture?: BattlePosture;
  puppetOf: NationId | null;
  lastStandRollDone: boolean;
  completedFocuses: string[];
  activeFocus: {
    id: string;
    daysRemaining: number;
    totalDays: number;
  } | null;
  completedTechs: string[];
  activeTechs: {
    id: string;
    daysRemaining: number;
    totalDays: number;
  }[];
  queuedTechs?: string[];
  productionQueue: ProductionOrder[];
  fleetUpgrades: FleetUpgrades;
  modifiers: NationModifiers;
  eliminated: boolean;
  aiPosture?: 'aggressive' | 'balanced' | 'diplomatic';
}

export interface Battle {
  id: string;
  provinceId: string;
  attackerNationId: NationId;
  defenderNationId: NationId;
  originProvinceIds: string[];
  attackerPower: number;
  defenderPower: number;
  progress: number; // 0 - 100 (50 = balanced, 100 = attacker wins, 0 = defender holds)
  daysActive: number;
  modifiersSummary: string[];
  attackerCasualties?: number;
  defenderCasualties?: number;
  momentum?: number; // -25..+25 recent tactical swing
  tacticalPhase?: CombatPhase;
  attackerDivCount?: number;
  defenderDivCount?: number;
  boostedByNationId?: NationId | null;
}

export interface BattleEngagementRecord {
  id: string;
  provinceId: string;
  attackerNationId: NationId;
  defenderNationId: NationId;
  winnerNationId: NationId;
  loserNationId: NationId;
  outcome: 'captured' | 'repulsed' | 'stalled' | 'amphibious_captured' | 'amphibious_repulsed';
  startedDay: number;
  endedDay: number;
  durationDays: number;
  attackerCasualties: number;
  defenderCasualties: number;
  shatteredDivisions?: number;
  attackerPower: number;
  defenderPower: number;
  attackerDivCount: number;
  defenderDivCount: number;
  originCount: number;
  finalPhase: CombatPhase;
  modifiersSummary: string[];
}

export interface DiplomaticRelation {
  status: DiplomaticStatus;
  opinion: number; // -100 to 100
  napDaysRemaining: number;
}

export type FocusBranch = 'economy' | 'military' | 'diplomacy' | 'special';

export interface FocusNode {
  id: string;
  branch: FocusBranch;
  tier: 1 | 2 | 3 | 4 | 5;
  title: string;
  description: string;
  rewardText: string;
  days: number;
  requires?: string;
  requiresAny?: string[];
  mutuallyExclusiveWith?: string[];
  strategicTag?: string;
}

export interface TechItem {
  id: string;
  title: string;
  category: 'combat' | 'industry' | 'doctrine';
  tier: 1 | 2 | 3;
  description: string;
  effectText: string;
  debuffText?: string;
  days: number;
  requires?: string;
}

export interface GameLogEvent {
  id: string;
  day: number;
  dateLabel: string;
  text: string;
  ruText?: string;
  tone: 'info' | 'warning' | 'victory' | 'danger';
}

export interface NewsBulletin {
  id: string;
  day: number;
  en: string;
  ru: string;
  tone: 'info' | 'warning' | 'victory' | 'danger';
}

export interface AttackAlert {
  id: string;
  day: number;
  attackerNationId: NationId;
  targetNationId?: NationId;
  provinceId?: string;
  overlordNationId?: NationId;
  kind: 'war_declared' | 'battle_started' | 'puppet_rebellion';
}

export interface SubjugationOffer {
  targetNationId: NationId;
  capturedProvinceId: string;
  source: 'last_province' | 'capitulation';
}

export interface DiplomaticOffer {
  id: string;
  fromNationId: NationId;
  kind: 'alliance' | 'nap';
}

export interface MiniEventOption {
  id: string;
  label: string;
  ruLabel: string;
  effectSummary: string;
  ruEffectSummary: string;
  tone: 'amber' | 'emerald' | 'sky' | 'rose';
  suppliesDelta?: number;
  manpowerDelta?: number;
  cpDelta?: number;
  stabilityDelta?: number;
  worldTensionDelta?: number;
  targetNationId?: NationId;
  opinionDelta?: number;
  modifierDeltas?: Partial<
    Pick<
      NationModifiers,
      | 'infantryAttack'
      | 'armorAttack'
      | 'artillerySupport'
      | 'defenseBonus'
      | 'factoryOutput'
      | 'manpowerGrowthMod'
      | 'trainingSpeedMod'
      | 'casualtyReduction'
      | 'marchSpeedMod'
    >
  >;
  grantSpirit?: Omit<NationalSpirit, 'startedDay' | 'expiresDay'> & {
    durationDays?: number;
  };
  removeSpiritIds?: string[];
  buildBonus?: {
    kind: 'factory' | 'fort' | 'supply_hub' | 'radar';
  };
  spawnInfantry?: boolean;
}

export interface ActiveMiniEvent {
  id: string;
  templateId: string;
  category: 'economy' | 'military' | 'diplomacy' | 'internal';
  title: string;
  ruTitle: string;
  description: string;
  ruDescription: string;
  highlightTag: string;
  ruHighlightTag: string;
  options: MiniEventOption[];
}

export interface BattlePreview {
  fromProvinceId: string;
  toProvinceId: string;
  canAttack: boolean;
  reasonIfBlocked?: string;
  attackerPower: number;
  defenderPower: number;
  winChance: number; // 5 - 95
  modifiers: string[];
}

export interface GameState {
  screen: GameScreen;
  playerNationId: NationId;
  difficulty: Difficulty;
  day: number;
  paused: boolean;
  speed: 1 | 2 | 4;
  worldTension: number; // 0 - 100
  autoFrontline: boolean;
  victoryTargetVP: number;
  puppetOf: NationId | null;
  puppetOffer: {
    overlordNationId: NationId;
  } | null;
  subjugationOffer: SubjugationOffer | null;
  subjugationOffersByNation?: Partial<Record<NationId, SubjugationOffer>>;
  puppetOffersByNation?: Partial<Record<NationId, { overlordNationId: NationId }>>;
  diplomaticOffer: DiplomaticOffer | null;
  diplomaticOffersByNation?: Partial<Record<NationId, DiplomaticOffer>>;
  declinedOfferCooldowns?: Partial<Record<NationId, number>>;
  humanNationIds?: NationId[];
  autoFrontlineByNation?: Partial<Record<NationId, boolean>>;
  multiplayerMode?: boolean;
  lastPausedByName?: string | null;
  winnerNationId?: NationId | null;
  activeMiniEvent: ActiveMiniEvent | null;
  miniEventsByNation?: Partial<Record<NationId, ActiveMiniEvent>>;
  triggeredMiniEventIds: string[];
  lastMiniEventDay: number;
  lastStandRollDone: boolean;
  defeatedByNationId: NationId | null;
  campaignFlags?: {
    wasPuppet?: boolean;
    rebelledFromOverlord?: boolean;
    hadAlliance?: boolean;
  };
  provinces: Record<string, Province>;
  nations: Record<NationId, NationState>;
  divisions: Division[];
  ships: ShipUnit[];
  navalMissions: NavalMission[];
  battles: Battle[];
  battleHistory?: BattleEngagementRecord[];
  commandDecisionCooldowns?: Partial<Record<NationId, Partial<Record<CommandDirectiveId, number>>>>;
  diplomacy: Record<string, DiplomaticRelation>; // key: sorted "nationA|nationB"
  logs: GameLogEvent[];
  newsFeed: NewsBulletin[];
  attackAlerts: AttackAlert[];
  notifiedWarAttackers: NationId[];
  stats: {
    battlesWon: number;
    battlesLost: number;
    provincesCaptured: number;
    provincesLost: number;
    divisionsTrained: number;
  };
  onboarding: {
    pickedFocus: boolean;
    startedResearch: boolean;
    trainedDivision: boolean;
    orderedMove: boolean;
    checkedFleet?: boolean;
    checkedDiplomacy?: boolean;
    dismissed: boolean;
  };
}
