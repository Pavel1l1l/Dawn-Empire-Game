import { NationId } from '../types/game';

export interface NationRecordStats {
  wins: number;
  losses: number;
  puppets: number;
}

export interface PlayerProfile {
  id: string;
  name: string;
  createdAt: number;
  byNation: Partial<Record<NationId, NationRecordStats>>;
}

export interface PlayerRecordsStore {
  activePlayerId: string;
  players: PlayerProfile[];
}

export type CampaignRecordEvent = 'win' | 'loss' | 'puppet';

const STORAGE_KEY = 'dawn_empires_player_records_v1';

const EMPTY_STATS: NationRecordStats = { wins: 0, losses: 0, puppets: 0 };

function sanitizeCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : 0;
}

function createDefaultProfile(name = 'Player 1'): PlayerProfile {
  return {
    id: 'player_1',
    name,
    createdAt: Date.now(),
    byNation: {},
  };
}

export function loadPlayerRecords(defaultName = 'Player 1'): PlayerRecordsStore {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const def = createDefaultProfile(defaultName);
      return { activePlayerId: def.id, players: [def] };
    }
    const parsed = JSON.parse(raw) as Partial<PlayerRecordsStore>;
    if (!parsed || !Array.isArray(parsed.players) || parsed.players.length === 0) {
      const def = createDefaultProfile(defaultName);
      return { activePlayerId: def.id, players: [def] };
    }

    const cleanedPlayers: PlayerProfile[] = parsed.players
      .filter((p): p is PlayerProfile => Boolean(p && typeof p.id === 'string' && typeof p.name === 'string'))
      .map((p) => {
        const cleanedByNation: Partial<Record<NationId, NationRecordStats>> = {};
        if (p.byNation && typeof p.byNation === 'object') {
          for (const [nid, stats] of Object.entries(p.byNation)) {
            if (!stats || typeof stats !== 'object') continue;
            cleanedByNation[nid as NationId] = {
              wins: sanitizeCount((stats as NationRecordStats).wins),
              losses: sanitizeCount((stats as NationRecordStats).losses),
              puppets: sanitizeCount((stats as NationRecordStats).puppets),
            };
          }
        }
        return {
          id: p.id,
          name: p.name.trim() || defaultName,
          createdAt: typeof p.createdAt === 'number' ? p.createdAt : Date.now(),
          byNation: cleanedByNation,
        };
      });

    if (cleanedPlayers.length === 0) {
      const def = createDefaultProfile(defaultName);
      return { activePlayerId: def.id, players: [def] };
    }

    const activeExists = cleanedPlayers.some((p) => p.id === parsed.activePlayerId);
    return {
      activePlayerId: activeExists ? (parsed.activePlayerId as string) : cleanedPlayers[0].id,
      players: cleanedPlayers,
    };
  } catch {
    const def = createDefaultProfile(defaultName);
    return { activePlayerId: def.id, players: [def] };
  }
}

export function savePlayerRecords(store: PlayerRecordsStore): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage restrictions
  }
}

export function createPlayerProfile(
  store: PlayerRecordsStore,
  rawName: string
): PlayerRecordsStore {
  const trimmed = rawName.trim().slice(0, 28);
  const fallback = `Player ${store.players.length + 1}`;
  const name = trimmed || fallback;
  const id = `player_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const created: PlayerProfile = {
    id,
    name,
    createdAt: Date.now(),
    byNation: {},
  };
  return {
    activePlayerId: id,
    players: [...store.players, created],
  };
}

export function selectPlayerProfile(
  store: PlayerRecordsStore,
  playerId: string
): PlayerRecordsStore {
  if (!store.players.some((p) => p.id === playerId)) return store;
  return {
    ...store,
    activePlayerId: playerId,
  };
}

export function deletePlayerProfile(
  store: PlayerRecordsStore,
  playerId: string
): PlayerRecordsStore {
  if (store.players.length <= 1) return store;
  const remaining = store.players.filter((p) => p.id !== playerId);
  if (remaining.length === store.players.length || remaining.length === 0) return store;
  const activePlayerId =
    store.activePlayerId === playerId ? remaining[0].id : store.activePlayerId;
  return {
    activePlayerId,
    players: remaining,
  };
}

export function recordPlayerCampaignEvent(
  store: PlayerRecordsStore,
  playerId: string,
  nationId: NationId,
  event: CampaignRecordEvent
): PlayerRecordsStore {
  const targetExists = store.players.some((p) => p.id === playerId);
  const effectivePlayerId = targetExists ? playerId : store.activePlayerId;

  return {
    ...store,
    players: store.players.map((profile) => {
      if (profile.id !== effectivePlayerId) return profile;
      const cur = profile.byNation[nationId] || EMPTY_STATS;
      const updated: NationRecordStats = {
        wins: cur.wins + (event === 'win' ? 1 : 0),
        losses: cur.losses + (event === 'loss' ? 1 : 0),
        puppets: cur.puppets + (event === 'puppet' ? 1 : 0),
      };
      return {
        ...profile,
        byNation: {
          ...profile.byNation,
          [nationId]: updated,
        },
      };
    }),
  };
}

export function getNationRecordStats(
  profile: PlayerProfile | undefined,
  nationId: NationId
): NationRecordStats {
  if (!profile) return EMPTY_STATS;
  return profile.byNation[nationId] || EMPTY_STATS;
}

export function getPlayerTotalStats(profile: PlayerProfile | undefined): NationRecordStats {
  if (!profile) return EMPTY_STATS;
  let wins = 0;
  let losses = 0;
  let puppets = 0;
  for (const stats of Object.values(profile.byNation)) {
    if (!stats) continue;
    wins += stats.wins;
    losses += stats.losses;
    puppets += stats.puppets;
  }
  return { wins, losses, puppets };
}
