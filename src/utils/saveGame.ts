import { INITIAL_NATIONS, INITIAL_PROVINCES } from '../data/gameData';
import { Difficulty, GameState, NationId } from '../types/game';

export type SaveSourceKind = 'autosave' | 'manual' | 'imported';

export interface DawnEmpiresSaveData {
  id: string;
  version: 1;
  savedAt: number;
  source: SaveSourceKind;
  playerId: string;
  playerName: string;
  nationId: NationId;
  day: number;
  difficulty: Difficulty;
  gameState: GameState;
}

const SAVE_STORAGE_KEY = 'dawn_empires_autosave_v1';
const SAVE_LIBRARY_KEY = 'dawn_empires_save_library_v1';
const MAX_LIBRARY_SAVES = 12;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function makeDefaultSaveId(
  nationId: NationId,
  playerId: string,
  day: number,
  source: SaveSourceKind,
  savedAt: number
): string {
  if (source === 'autosave') {
    return `autosave:${playerId}:${nationId}`;
  }
  if (source === 'manual') {
    return `manual:${playerId}:${nationId}:d${day}`;
  }
  return `import:${nationId}:d${day}:${savedAt}`;
}

export function normalizeLoadedGameState(rawState: unknown): GameState | null {
  if (!isRecord(rawState)) return null;

  const playerNationId = rawState.playerNationId as NationId | undefined;
  if (
    typeof playerNationId !== 'string' ||
    !isRecord(rawState.nations) ||
    !isRecord(rawState.provinces) ||
    !isRecord(rawState.diplomacy) ||
    !Array.isArray(rawState.divisions) ||
    !isRecord(rawState.nations[playerNationId])
  ) {
    return null;
  }

  const nations = { ...(rawState.nations as GameState['nations']) };
  for (const nid of Object.keys(nations) as NationId[]) {
    const n = nations[nid];
    if (!n || typeof n !== 'object') return null;
    nations[nid] = {
      ...n,
      stability: typeof n.stability === 'number' && Number.isFinite(n.stability) ? n.stability : 70,
      warSupport:
        typeof n.warSupport === 'number' && Number.isFinite(n.warSupport) ? n.warSupport : 55,
      conscriptionLaw: n.conscriptionLaw ?? 'limited',
      economyLaw: n.economyLaw ?? 'early_mob',
      battlePosture: n.battlePosture ?? 'balanced',
      puppetOf: n.puppetOf ?? null,
      lastStandRollDone: Boolean(n.lastStandRollDone),
      completedFocuses: Array.isArray(n.completedFocuses) ? n.completedFocuses : [],
      activeFocus: n.activeFocus ?? null,
      completedTechs: Array.isArray(n.completedTechs) ? n.completedTechs : [],
      activeTechs: Array.isArray(n.activeTechs) ? n.activeTechs : [],
      queuedTechs: Array.isArray(n.queuedTechs) ? n.queuedTechs : [],
      productionQueue: Array.isArray(n.productionQueue) ? n.productionQueue : [],
      fleetUpgrades: {
        hull: 0,
        firepower: 0,
        transport: 0,
        ...(isRecord(n.fleetUpgrades) ? n.fleetUpgrades : {}),
      },
      spirits: Array.isArray(n.spirits) ? n.spirits : [],
      modifiers: {
        marchSpeedMod: 0,
        crossingPenaltyReduction: 0,
        breakthroughBonus: 0,
        commandPointsDaily: 0,
        ...(n.modifiers || {}),
      },
    };
  }

  const provinces = { ...(rawState.provinces as GameState['provinces']) };
  for (const pid of Object.keys(provinces)) {
    const p = provinces[pid];
    if (!p || typeof p !== 'object') return null;
    provinces[pid] = {
      ...p,
      supplyHubLevel: p.supplyHubLevel ?? 0,
      radarLevel: p.radarLevel ?? 0,
      neighbors: Array.isArray(p.neighbors) ? p.neighbors : [],
      seaCrossings: Array.isArray(p.seaCrossings) ? p.seaCrossings : [],
    };
  }

  const backfilledProvIds = new Set<string>();
  for (const baseProv of INITIAL_PROVINCES) {
    if (!provinces[baseProv.id]) {
      provinces[baseProv.id] = {
        ...baseProv,
        neighbors: [...baseProv.neighbors],
        seaCrossings: [...baseProv.seaCrossings],
      };
      backfilledProvIds.add(baseProv.id);
    }
  }
  if (backfilledProvIds.size > 0) {
    for (const baseProv of INITIAL_PROVINCES) {
      const target = provinces[baseProv.id];
      if (!target) continue;
      for (const nId of baseProv.neighbors) {
        if (backfilledProvIds.has(nId) && !target.neighbors.includes(nId)) {
          target.neighbors.push(nId);
        }
      }
      for (const sId of baseProv.seaCrossings) {
        if (backfilledProvIds.has(sId) && !target.seaCrossings.includes(sId)) {
          target.seaCrossings.push(sId);
        }
      }
    }
  }

  for (const initId of Object.keys(INITIAL_NATIONS) as NationId[]) {
    if (!nations[initId]) {
      const base = INITIAL_NATIONS[initId];
      const hasAnyProvince = Object.values(provinces).some((p) => p.ownerId === initId);
      nations[initId] = {
        ...base,
        spirits: base.spirits.map((s) => ({ ...s, source: 'initial' as const })),
        modifiers: {
          marchSpeedMod: 0,
          crossingPenaltyReduction: 0,
          breakthroughBonus: 0,
          commandPointsDaily: 0,
          ...base.modifiers,
        },
        warSupport: 50,
        conscriptionLaw: 'limited',
        economyLaw: 'early_mob',
        battlePosture: 'balanced',
        puppetOf: null,
        lastStandRollDone: false,
        completedFocuses: [],
        activeFocus: null,
        completedTechs: [],
        activeTechs: [],
        queuedTechs: [],
        productionQueue: [],
        fleetUpgrades: { hull: 0, firepower: 0, transport: 0 },
        eliminated: !hasAnyProvince,
      };
    }
  }

  const normalized: GameState = {
    ...(rawState as unknown as GameState),
    nations,
    provinces,
    paused: true, // Always resume safely on pause so player can orient themselves
    worldTension:
      typeof rawState.worldTension === 'number' && Number.isFinite(rawState.worldTension)
        ? rawState.worldTension
        : 18,
    puppetOf: (rawState.puppetOf as NationId | null | undefined) ?? null,
    puppetOffer: (rawState.puppetOffer as GameState['puppetOffer']) ?? null,
    subjugationOffer: (rawState.subjugationOffer as GameState['subjugationOffer']) ?? null,
    diplomaticOffer: (rawState.diplomaticOffer as GameState['diplomaticOffer']) ?? null,
    diplomaticOffersByNation: isRecord(rawState.diplomaticOffersByNation)
      ? (rawState.diplomaticOffersByNation as GameState['diplomaticOffersByNation'])
      : {},
    subjugationOffersByNation: isRecord(rawState.subjugationOffersByNation)
      ? (rawState.subjugationOffersByNation as GameState['subjugationOffersByNation'])
      : {},
    puppetOffersByNation: isRecord(rawState.puppetOffersByNation)
      ? (rawState.puppetOffersByNation as GameState['puppetOffersByNation'])
      : {},
    miniEventsByNation: isRecord(rawState.miniEventsByNation)
      ? (rawState.miniEventsByNation as GameState['miniEventsByNation'])
      : {},
    lastPausedByName:
      typeof rawState.lastPausedByName === 'string' ? rawState.lastPausedByName : null,
    declinedOfferCooldowns: isRecord(rawState.declinedOfferCooldowns)
      ? (rawState.declinedOfferCooldowns as GameState['declinedOfferCooldowns'])
      : {},
    activeMiniEvent: (rawState.activeMiniEvent as GameState['activeMiniEvent']) ?? null,
    triggeredMiniEventIds: Array.isArray(rawState.triggeredMiniEventIds)
      ? (rawState.triggeredMiniEventIds as string[])
      : [],
    lastMiniEventDay: typeof rawState.lastMiniEventDay === 'number' ? rawState.lastMiniEventDay : 0,
    lastStandRollDone: Boolean(rawState.lastStandRollDone),
    defeatedByNationId: (rawState.defeatedByNationId as NationId | null | undefined) ?? null,
    campaignFlags: isRecord(rawState.campaignFlags)
      ? {
          wasPuppet: Boolean(rawState.campaignFlags.wasPuppet),
          rebelledFromOverlord: Boolean(rawState.campaignFlags.rebelledFromOverlord),
          hadAlliance: Boolean(rawState.campaignFlags.hadAlliance),
        }
      : {
          wasPuppet: Boolean(rawState.puppetOf),
          rebelledFromOverlord: false,
          hadAlliance: false,
        },
    ships: Array.isArray(rawState.ships) ? (rawState.ships as GameState['ships']) : [],
    navalMissions: Array.isArray(rawState.navalMissions)
      ? (rawState.navalMissions as GameState['navalMissions'])
      : [],
    battles: Array.isArray(rawState.battles) ? (rawState.battles as GameState['battles']) : [],
    battleHistory: Array.isArray(rawState.battleHistory)
      ? (rawState.battleHistory as GameState['battleHistory'])
      : [],
    commandDecisionCooldowns: isRecord(rawState.commandDecisionCooldowns)
      ? (rawState.commandDecisionCooldowns as GameState['commandDecisionCooldowns'])
      : {},
    logs: Array.isArray(rawState.logs) ? (rawState.logs as GameState['logs']) : [],
    newsFeed: Array.isArray(rawState.newsFeed) ? (rawState.newsFeed as GameState['newsFeed']) : [],
    attackAlerts: Array.isArray(rawState.attackAlerts)
      ? (rawState.attackAlerts as GameState['attackAlerts'])
      : [],
    notifiedWarAttackers: Array.isArray(rawState.notifiedWarAttackers)
      ? (rawState.notifiedWarAttackers as NationId[])
      : [],
    stats: {
      battlesWon: 0,
      battlesLost: 0,
      provincesCaptured: 0,
      provincesLost: 0,
      divisionsTrained: 0,
      ...(isRecord(rawState.stats) ? (rawState.stats as Partial<GameState['stats']>) : {}),
    },
    onboarding: {
      pickedFocus: false,
      startedResearch: false,
      trainedDivision: false,
      orderedMove: false,
      checkedFleet: false,
      checkedDiplomacy: false,
      dismissed: false,
      ...(isRecord(rawState.onboarding)
        ? (rawState.onboarding as Partial<GameState['onboarding']>)
        : {}),
    },
  };

  return normalized;
}

export function buildSavePayload(
  gameState: GameState,
  playerId: string,
  playerName: string,
  source: SaveSourceKind = 'manual'
): DawnEmpiresSaveData {
  const savedAt = Date.now();
  return {
    id: makeDefaultSaveId(gameState.playerNationId, playerId, gameState.day, source, savedAt),
    version: 1,
    savedAt,
    source,
    playerId,
    playerName,
    nationId: gameState.playerNationId,
    day: gameState.day,
    difficulty: gameState.difficulty,
    gameState,
  };
}

function normalizeSaveObject(parsed: unknown): DawnEmpiresSaveData | null {
  if (!isRecord(parsed)) return null;

  // Support both wrapped DawnEmpiresSaveData and direct GameState exports
  const rawState = isRecord(parsed.gameState) ? parsed.gameState : parsed;
  const gameState = normalizeLoadedGameState(rawState);
  if (!gameState) return null;

  const savedAt =
    typeof parsed.savedAt === 'number' && Number.isFinite(parsed.savedAt)
      ? parsed.savedAt
      : Date.now();
  const playerId =
    typeof parsed.playerId === 'string' && parsed.playerId ? parsed.playerId : 'player_1';
  const playerName =
    typeof parsed.playerName === 'string' && parsed.playerName ? parsed.playerName : 'Player 1';
  const source: SaveSourceKind =
    parsed.source === 'autosave' || parsed.source === 'manual' || parsed.source === 'imported'
      ? parsed.source
      : 'imported';
  const id =
    typeof parsed.id === 'string' && parsed.id
      ? parsed.id
      : makeDefaultSaveId(gameState.playerNationId, playerId, gameState.day, source, savedAt);

  return {
    id,
    version: 1,
    savedAt,
    source,
    playerId,
    playerName,
    nationId: gameState.playerNationId,
    day: gameState.day,
    difficulty: gameState.difficulty,
    gameState,
  };
}

export function parseSaveData(rawText: string): DawnEmpiresSaveData | null {
  try {
    const parsed = JSON.parse(rawText) as unknown;
    return normalizeSaveObject(parsed);
  } catch {
    return null;
  }
}

export function parseSaveFileOrBatch(rawText: string): DawnEmpiresSaveData[] {
  try {
    const parsed = JSON.parse(rawText) as unknown;
    const tagImported = (item: DawnEmpiresSaveData, idx: number): DawnEmpiresSaveData => ({
      ...item,
      id: `import:${item.nationId}:d${item.day}:${item.savedAt}:${idx}`,
      source: 'imported',
    });

    if (Array.isArray(parsed)) {
      return parsed
        .map((item) => normalizeSaveObject(item))
        .filter((item): item is DawnEmpiresSaveData => item !== null)
        .map(tagImported);
    }
    if (isRecord(parsed) && Array.isArray(parsed.saves)) {
      return parsed.saves
        .map((item) => normalizeSaveObject(item))
        .filter((item): item is DawnEmpiresSaveData => item !== null)
        .map(tagImported);
    }
    const single = normalizeSaveObject(parsed);
    return single ? [tagImported(single, 0)] : [];
  } catch {
    return [];
  }
}

function writeSaveLibrary(list: DawnEmpiresSaveData[]): DawnEmpiresSaveData[] {
  const sorted = [...list]
    .sort((a, b) => b.savedAt - a.savedAt)
    .slice(0, MAX_LIBRARY_SAVES);
  if (typeof window === 'undefined') return sorted;

  // Retry trimming oldest entries if localStorage quota is tight
  let candidate = [...sorted];
  while (candidate.length > 0) {
    try {
      window.localStorage.setItem(SAVE_LIBRARY_KEY, JSON.stringify(candidate));
      return candidate;
    } catch {
      candidate = candidate.slice(0, candidate.length - 1);
    }
  }
  return [];
}

export function loadSaveLibraryFromStorage(): DawnEmpiresSaveData[] {
  try {
    const raw = window.localStorage.getItem(SAVE_LIBRARY_KEY);
    let entries: DawnEmpiresSaveData[] = [];
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        entries = parsed
          .map((item) => normalizeSaveObject(item))
          .filter((item): item is DawnEmpiresSaveData => item !== null);
      }
    }
    const latest = loadSavedCampaignFromStorage();
    if (latest && !entries.some((e) => e.id === latest.id)) {
      entries = [latest, ...entries];
      writeSaveLibrary(entries);
    }
    return entries.sort((a, b) => b.savedAt - a.savedAt);
  } catch {
    const latest = loadSavedCampaignFromStorage();
    return latest ? [latest] : [];
  }
}

export function upsertSaveIntoLibrary(saveData: DawnEmpiresSaveData): DawnEmpiresSaveData[] {
  const existing = loadSaveLibraryFromStorage().filter((item) => item.id !== saveData.id);
  return writeSaveLibrary([saveData, ...existing]);
}

export function removeSaveFromLibrary(saveId: string): DawnEmpiresSaveData[] {
  const existing = loadSaveLibraryFromStorage().filter((item) => item.id !== saveId);
  const next = writeSaveLibrary(existing);
  try {
    const latest = loadSavedCampaignFromStorage();
    if (latest && latest.id === saveId) {
      if (next.length > 0) {
        window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(next[0]));
      } else {
        window.localStorage.removeItem(SAVE_STORAGE_KEY);
      }
    }
    if (next.length === 0) {
      window.localStorage.removeItem(SAVE_LIBRARY_KEY);
    }
  } catch {
    // ignore storage errors
  }
  return next;
}

export function saveCampaignToStorage(
  gameState: GameState,
  playerId: string,
  playerName: string,
  source: SaveSourceKind = 'manual'
): DawnEmpiresSaveData | null {
  try {
    const payload = buildSavePayload(gameState, playerId, playerName, source);
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
    upsertSaveIntoLibrary(payload);
    return payload;
  } catch {
    return null;
  }
}

export function loadSavedCampaignFromStorage(): DawnEmpiresSaveData | null {
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    return parseSaveData(raw);
  } catch {
    return null;
  }
}

export function persistSaveDataToStorage(saveData: DawnEmpiresSaveData): DawnEmpiresSaveData[] {
  try {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(saveData));
  } catch {
    // ignore storage errors
  }
  return upsertSaveIntoLibrary(saveData);
}

export function exportSaveDataToFile(saveData: DawnEmpiresSaveData): void {
  try {
    const json = JSON.stringify(saveData, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `dawn-empires-${saveData.nationId}-day${saveData.day}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    // ignore download errors
  }
}

export function exportBatchSavesToFile(saves: DawnEmpiresSaveData[]): void {
  if (saves.length === 0) return;
  try {
    const now = new Date();
    const dateSlug = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    const bundle = {
      version: 1,
      batch: true,
      exportedAt: Date.now(),
      count: saves.length,
      saves,
    };
    const json = JSON.stringify(bundle, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `dawn-empires-batch-saves-${dateSlug}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    // ignore download errors
  }
}

export function formatSaveTimestamp(timestamp: number, lang: 'en' | 'ru'): string {
  try {
    return new Intl.DateTimeFormat(lang === 'ru' ? 'ru-RU' : 'en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return '';
  }
}

export function formatSaveTimeOnly(timestamp: number, lang: 'en' | 'ru'): string {
  try {
    return new Intl.DateTimeFormat(lang === 'ru' ? 'ru-RU' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return '';
  }
}
