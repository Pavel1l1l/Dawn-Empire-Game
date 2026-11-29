import { isCoastalProvince, TECH_ITEMS } from '../data/gameData';
import { GameState, NationId } from '../types/game';

export type AchievementId =
  | 'blitz_hegemon'
  | 'underdog_triumph'
  | 'lone_sovereign'
  | 'kingmaker'
  | 'sea_lord'
  | 'total_science'
  | 'phoenix_uprising';

export interface AchievementDefinition {
  id: AchievementId;
  icon: 'zap' | 'shield' | 'crown' | 'handshake' | 'anchor' | 'flask' | 'flame';
  tier: 'gold' | 'crimson' | 'emerald' | 'sky';
  en: {
    title: string;
    requirement: string;
    hint: string;
  };
  ru: {
    title: string;
    requirement: string;
    hint: string;
  };
}

export interface UnlockedAchievementRecord {
  id: AchievementId;
  unlockedAt: number;
  nationId: NationId;
  day: number;
  difficulty: GameState['difficulty'];
}

export type AchievementsStore = Partial<Record<AchievementId, UnlockedAchievementRecord>>;

const ACHIEVEMENTS_STORAGE_KEY = 'dawn_empires_achievements_v1';

const UNDERDOG_NATIONS = new Set<NationId>([
  'poland',
  'benelux',
  'yugoslavia',
  'algeria',
  'asian_pact',
  'morocco',
  'portugal',
  'greece',
  'finland',
]);

export const ACHIEVEMENT_DEFINITIONS: AchievementDefinition[] = [
  {
    id: 'blitz_hegemon',
    icon: 'zap',
    tier: 'gold',
    en: {
      title: 'Blitz Hegemon',
      requirement: 'Win a campaign on Commander or Marshal difficulty within 85 days.',
      hint: 'Push relentlessly toward high-VP capitals and chain armored breakthroughs.',
    },
    ru: {
      title: 'Гегемон блицкрига',
      requirement: 'Победите в кампании на сложности «Командир» или «Маршал» не позже 85-го дня.',
      hint: 'Сразу бейте по ключевым столицам и используйте прорывы танковых клиньев.',
    },
  },
  {
    id: 'underdog_triumph',
    icon: 'shield',
    tier: 'crimson',
    en: {
      title: 'David Against Empires',
      requirement:
        'Win on Commander or Marshal starting as Poland, Benelux, Yugoslavia, Portugal, Greece, Finland, Algeria, Morocco, or Asian Pact.',
      hint: 'Fortify early, pick key alliances or naval openings, and strike when majors bleed.',
    },
    ru: {
      title: 'Давид против империй',
      requirement:
        'Победите на сложности «Командир» или «Маршал» за Польшу, Бенилюкс, Югославию, Португалию, Грецию, Финляндию, Алжир, Марокко или Азиатский пакт.',
      hint: 'Укрепляйтесь на старте, ищите удачные союзы и бейте по ослабленным гигантам.',
    },
  },
  {
    id: 'lone_sovereign',
    icon: 'crown',
    tier: 'gold',
    en: {
      title: 'Lone Sovereign',
      requirement:
        'Win a campaign without ever entering or holding a Military Alliance (puppets do not count).',
      hint: 'Avoid France or UK (who begin allied) and refuse every Military Alliance pact.',
    },
    ru: {
      title: 'Одинокий суверен',
      requirement:
        'Выиграйте кампанию, ни разу не вступая в военный союз (марионетки не считаются).',
      hint: 'Не берите Францию или Британию (они уже в союзе) и отклоняйте все военные пакты.',
    },
  },
  {
    id: 'kingmaker',
    icon: 'handshake',
    tier: 'emerald',
    en: {
      title: 'Shadow Suzerain',
      requirement: 'Rule at least 3 active puppet states at the same time in a single campaign.',
      hint: 'When defeating collapsing rivals or receiving surrender offers, choose Keep as Puppet.',
    },
    ru: {
      title: 'Теневой сюзерен',
      requirement: 'Удерживайте одновременно не менее 3 активных марионеточных государств.',
      hint: 'При капитуляции противников выбирайте статус марионетки вместо полной аннексии.',
    },
  },
  {
    id: 'sea_lord',
    icon: 'anchor',
    tier: 'sky',
    en: {
      title: 'Admiral of Three Seas',
      requirement: 'Command at least 10 naval vessels and control 12 coastal provinces simultaneously.',
      hint: 'Expand your coastal dockyards early and queue Destroyers, Cruisers, or Transports.',
    },
    ru: {
      title: 'Адмирал трёх морей',
      requirement: 'Имейте во флоте от 10 кораблей и контролируйте 12 прибрежных провинций одновременно.',
      hint: 'Захватывайте порты и закладывайте корабли на верфях во вкладке «Флотилия».',
    },
  },
  {
    id: 'total_science',
    icon: 'flask',
    tier: 'sky',
    en: {
      title: 'Grand Academy',
      requirement: 'Complete all 22 technologies across Combat, Industry, and Doctrine in one campaign.',
      hint: 'Unlock the second research slot early via Economy Focus 4 and queue techs ahead.',
    },
    ru: {
      title: 'Великая академия',
      requirement: 'Завершите все 22 технологии во всех ветках науки за одну кампанию.',
      hint: 'Откройте 2-й слот науки через 4-й экономический фокус и ставьте технологии в очередь.',
    },
  },
  {
    id: 'phoenix_uprising',
    icon: 'flame',
    tier: 'crimson',
    en: {
      title: 'Ashes of Empire',
      requirement:
        'Accept puppet rule under an overlord, launch a Puppet Uprising to break free, and win the campaign.',
      hint: 'Save 25 Command Points after becoming a vassal, trigger Uprising in Diplomacy, and prevail.',
    },
    ru: {
      title: 'Восставший из пепла',
      requirement:
        'Станьте марионеткой другой державы, поднимите восстание за свободу и доведите кампанию до победы.',
      hint: 'Накопите 25 ОК в вассалитете, нажмите «Восстание» в дипломатии и вырвите победу.',
    },
  },
];

export function loadAchievementsFromStorage(): AchievementsStore {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(ACHIEVEMENTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const validIds = new Set<string>(ACHIEVEMENT_DEFINITIONS.map((a) => a.id));
    const store: AchievementsStore = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (!validIds.has(k) || !v || typeof v !== 'object') continue;
      const rec = v as Partial<UnlockedAchievementRecord>;
      if (typeof rec.unlockedAt === 'number' && typeof rec.nationId === 'string') {
        store[k as AchievementId] = {
          id: k as AchievementId,
          unlockedAt: rec.unlockedAt,
          nationId: rec.nationId as NationId,
          day: typeof rec.day === 'number' ? rec.day : 0,
          difficulty:
            rec.difficulty === 'recruit' ||
            rec.difficulty === 'commander' ||
            rec.difficulty === 'marshal'
              ? rec.difficulty
              : 'commander',
        };
      }
    }
    return store;
  } catch {
    return {};
  }
}

export function saveAchievementsToStorage(store: AchievementsStore): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore quota errors
  }
}

function getRelKey(a: NationId, b: NationId): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export function evaluateCampaignAchievements(
  state: GameState,
  existing: AchievementsStore
): {
  nextStore: AchievementsStore;
  newlyUnlocked: AchievementDefinition[];
} {
  if (state.screen !== 'PLAYING' && state.screen !== 'VICTORY') {
    return { nextStore: existing, newlyUnlocked: [] };
  }

  const playerId = state.playerNationId;
  const player = state.nations[playerId];
  if (!player) {
    return { nextStore: existing, newlyUnlocked: [] };
  }

  const isVictory = state.screen === 'VICTORY';
  const hardDifficulty = state.difficulty === 'commander' || state.difficulty === 'marshal';

  const activeNonPuppetAllies = (Object.keys(state.nations) as NationId[]).some((nid) => {
    if (nid === playerId) return false;
    const other = state.nations[nid];
    if (!other || other.eliminated) return false;
    if (other.puppetOf === playerId || player.puppetOf === nid) return false;
    return state.diplomacy[getRelKey(playerId, nid)]?.status === 'alliance';
  });

  const puppetCount = (Object.keys(state.nations) as NationId[]).filter((nid) => {
    const n = state.nations[nid];
    return Boolean(n && !n.eliminated && n.puppetOf === playerId);
  }).length;

  const ownedCoastalCount = Object.values(state.provinces).filter(
    (p) => p.ownerId === playerId && isCoastalProvince(p.id)
  ).length;
  const playerShipCount = (state.ships || []).filter((s) => s.ownerId === playerId).length;

  const satisfied: Record<AchievementId, boolean> = {
    blitz_hegemon: isVictory && hardDifficulty && state.day <= 85,
    underdog_triumph: isVictory && hardDifficulty && UNDERDOG_NATIONS.has(playerId),
    lone_sovereign: isVictory && !state.campaignFlags?.hadAlliance && !activeNonPuppetAllies,
    kingmaker: puppetCount >= 3,
    sea_lord: playerShipCount >= 10 && ownedCoastalCount >= 12,
    total_science: player.completedTechs.length >= TECH_ITEMS.length,
    phoenix_uprising:
      isVictory &&
      Boolean(state.campaignFlags?.wasPuppet) &&
      Boolean(state.campaignFlags?.rebelledFromOverlord) &&
      !player.puppetOf &&
      !state.puppetOf,
  };

  let changed = false;
  const nextStore: AchievementsStore = { ...existing };
  const newlyUnlocked: AchievementDefinition[] = [];
  const now = Date.now();

  for (const def of ACHIEVEMENT_DEFINITIONS) {
    if (!existing[def.id] && satisfied[def.id]) {
      nextStore[def.id] = {
        id: def.id,
        unlockedAt: now,
        nationId: playerId,
        day: state.day,
        difficulty: state.difficulty,
      };
      newlyUnlocked.push(def);
      changed = true;
    }
  }

  return {
    nextStore: changed ? nextStore : existing,
    newlyUnlocked,
  };
}
