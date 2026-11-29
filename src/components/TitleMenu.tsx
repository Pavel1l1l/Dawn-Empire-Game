import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Anchor,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Factory,
  Languages,
  MapPin,
  Play,
  Settings,
  Shield,
  Ship,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  INITIAL_DIVISIONS_SETUP,
  INITIAL_FLEETS_SETUP,
  INITIAL_NATIONS,
  INITIAL_PROVINCES,
  VICTORY_VP_RATIO,
  isCoastalProvince,
} from '../data/gameData';
import {
  getProvinceName,
  Language,
  NATION_TEXT_RU,
  PLAYABLE_NATION_TIPS,
  SPIRIT_TEXT_RU,
  UI_TEXT,
} from '../i18n/translations';
import { Difficulty, NationId } from '../types/game';
import {
  getNationRecordStats,
  getPlayerTotalStats,
  PlayerRecordsStore,
} from '../utils/playerRecords';
import { NationFlagBadge } from './NationFlagBadge';
import { soundFx } from '../utils/soundFx';
import { SettingsModal } from './SettingsModal';

interface TitleMenuProps {
  lang: Language;
  muted: boolean;
  sfxVolume: number;
  musicVolume: number;
  learningEnabled: boolean;
  experimentalResearchTree: boolean;
  selectedNationId: NationId;
  onSelectNation: (id: NationId) => void;
  difficulty: Difficulty;
  onSelectDifficulty: (d: Difficulty) => void;
  recordsStore: PlayerRecordsStore;
  onSelectPlayer: (playerId: string) => void;
  onCreatePlayer: (name: string) => void;
  onDeletePlayer: (playerId: string) => void;
  onChangeLang: (lang: Language) => void;
  onToggleMute: () => void;
  onChangeSfxVolume: (val: number) => void;
  onChangeMusicVolume: (val: number) => void;
  onToggleLearning: () => void;
  onToggleExperimentalResearchTree: () => void;
  onStartCampaign: () => void;
  onBackToHome: () => void;
  onOpenDevMenu?: () => void;
  onSecretDevTrigger?: () => void;
}

const PLAYABLE_IDS: NationId[] = [
  'germany',
  'ussr',
  'france',
  'uk',
  'italy',
  'balkans',
  'nordic',
  'spain',
  'portugal',
  'poland',
  'benelux',
  'yugoslavia',
  'greece',
  'finland',
  'turkey',
  'algeria',
  'morocco',
  'african_union',
  'asian_pact',
];

const REGION_GROUPS: Record<'all' | 'major' | 'europe' | 'med_africa', NationId[]> = {
  all: PLAYABLE_IDS,
  major: ['germany', 'ussr', 'france', 'uk', 'italy'],
  europe: [
    'germany',
    'france',
    'uk',
    'italy',
    'poland',
    'benelux',
    'yugoslavia',
    'spain',
    'portugal',
    'nordic',
    'finland',
    'balkans',
    'greece',
  ],
  med_africa: [
    'italy',
    'spain',
    'portugal',
    'greece',
    'turkey',
    'algeria',
    'morocco',
    'african_union',
    'asian_pact',
  ],
};

export const TitleMenu: React.FC<TitleMenuProps> = ({
  lang,
  muted,
  sfxVolume,
  musicVolume,
  learningEnabled,
  experimentalResearchTree,
  selectedNationId,
  onSelectNation,
  difficulty,
  onSelectDifficulty,
  recordsStore,
  onSelectPlayer,
  onCreatePlayer,
  onDeletePlayer,
  onChangeLang,
  onToggleMute,
  onChangeSfxVolume,
  onChangeMusicVolume,
  onToggleLearning,
  onToggleExperimentalResearchTree,
  onStartCampaign,
  onBackToHome,
  onOpenDevMenu,
  onSecretDevTrigger,
}) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [guideExpanded, setGuideExpanded] = useState(false);
  const [guideTab, setGuideTab] = useState<'economy' | 'combat' | 'naval'>('economy');
  const [regionFilter, setRegionFilter] = useState<'all' | 'major' | 'europe' | 'med_africa'>('all');
  const [hoveredNationId, setHoveredNationId] = useState<NationId | null>(null);
  const [hoveredProvinceId, setHoveredProvinceId] = useState<string | null>(null);
  const [addingPlayer, setAddingPlayer] = useState(false);
  const [newPlayerName, setNewPlayerName] = useState('');
  const t = UI_TEXT[lang];

  const activePlayer =
    recordsStore.players.find((p) => p.id === recordsStore.activePlayerId) ||
    recordsStore.players[0];
  const totalRecord = getPlayerTotalStats(activePlayer);

  const nationStatsMap = useMemo(() => {
    const map = {} as Record<
      NationId,
      {
        provinces: number;
        factories: number;
        vp: number;
        divisions: number;
        ports: number;
        ships: number;
      }
    >;
    for (const id of PLAYABLE_IDS) {
      const provs = INITIAL_PROVINCES.filter((p) => p.ownerId === id);
      map[id] = {
        provinces: provs.length,
        factories: provs.reduce((s, p) => s + p.factories, 0),
        vp: provs.reduce((s, p) => s + p.victoryPoints, 0),
        divisions: INITIAL_DIVISIONS_SETUP.filter((d) => d.nationId === id).reduce(
          (s, d) => s + d.count,
          0
        ),
        ports: provs.filter((p) => isCoastalProvince(p.id)).length,
        ships: INITIAL_FLEETS_SETUP.filter((f) => f.nationId === id).reduce(
          (s, f) => s + f.count,
          0
        ),
      };
    }
    return map;
  }, []);

  const seaCrossings = useMemo(() => {
    const provById = new Map(INITIAL_PROVINCES.map((p) => [p.id, p]));
    const seen = new Set<string>();
    const links: Array<{ key: string; x1: number; y1: number; x2: number; y2: number }> = [];
    for (const prov of INITIAL_PROVINCES) {
      for (const adjId of prov.seaCrossings) {
        const key = prov.id < adjId ? `${prov.id}|${adjId}` : `${adjId}|${prov.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const other = provById.get(adjId);
        if (!other) continue;
        links.push({
          key,
          x1: prov.center[0],
          y1: prov.center[1],
          x2: other.center[0],
          y2: other.center[1],
        });
      }
    }
    return links;
  }, []);

  const totalMapVP = useMemo(
    () => INITIAL_PROVINCES.reduce((s, p) => s + p.victoryPoints, 0),
    []
  );
  const victoryTargetVP = Math.round(totalMapVP * VICTORY_VP_RATIO);

  const selectedNation = INITIAL_NATIONS[selectedNationId];
  const ruSelected = NATION_TEXT_RU[selectedNationId];
  const selectedNationName = lang === 'ru' ? ruSelected.name : selectedNation.name;
  const selectedDiffLabel =
    lang === 'ru' ? ruSelected.difficultyLabel : selectedNation.difficultyLabel;
  const selectedSummary = lang === 'ru' ? ruSelected.summary : selectedNation.summary;
  const selectedFocusOverview =
    lang === 'ru' ? ruSelected.focusOverview : selectedNation.focusOverview;
  const selectedTip = PLAYABLE_NATION_TIPS[selectedNationId];
  const selectedFirstMove = lang === 'ru' ? selectedTip.ruTip : selectedTip.enTip;
  const selectedStats = nationStatsMap[selectedNationId];
  const selectedRecord = getNationRecordStats(activePlayer, selectedNationId);

  const selectedCapital = useMemo(
    () => INITIAL_PROVINCES.find((p) => p.id === selectedNation.capitalProvinceId) || null,
    [selectedNation.capitalProvinceId]
  );

  const borderNeighbors = useMemo(() => {
    const provOwner = new Map(INITIAL_PROVINCES.map((p) => [p.id, p.ownerId]));
    const neighborOwners = new Set<NationId>();
    for (const p of INITIAL_PROVINCES) {
      if (p.ownerId !== selectedNationId) continue;
      for (const nid of p.neighbors) {
        const otherOwner = provOwner.get(nid);
        if (otherOwner && otherOwner !== selectedNationId) {
          neighborOwners.add(otherOwner);
        }
      }
    }
    return Array.from(neighborOwners).map((id) => {
      let posture: 'allied' | 'nap' | 'neutral' = 'neutral';
      if (
        (selectedNationId === 'france' && id === 'uk') ||
        (selectedNationId === 'uk' && id === 'france')
      ) {
        posture = 'allied';
      } else if (
        (selectedNationId === 'germany' && id === 'ussr') ||
        (selectedNationId === 'ussr' && id === 'germany')
      ) {
        posture = 'nap';
      }
      return { id, posture };
    });
  }, [selectedNationId]);

  const hoveredProvince = useMemo(
    () => (hoveredProvinceId ? INITIAL_PROVINCES.find((p) => p.id === hoveredProvinceId) : null),
    [hoveredProvinceId]
  );

  const mapReadout = useMemo(() => {
    if (hoveredProvince) {
      const ownerName =
        lang === 'ru'
          ? NATION_TEXT_RU[hoveredProvince.ownerId]?.name || INITIAL_NATIONS[hoveredProvince.ownerId]?.name
          : INITIAL_NATIONS[hoveredProvince.ownerId]?.name;
      return `${ownerName} · ${getProvinceName(hoveredProvince.id, hoveredProvince.name, lang)}`;
    }
    if (hoveredNationId) {
      return lang === 'ru'
        ? NATION_TEXT_RU[hoveredNationId]?.name || INITIAL_NATIONS[hoveredNationId]?.name
        : INITIAL_NATIONS[hoveredNationId]?.name;
    }
    if (selectedCapital) {
      return `${selectedNationName} · ${t.capitalPrefix}: ${getProvinceName(
        selectedCapital.id,
        selectedCapital.name,
        lang
      )}`;
    }
    return selectedNationName;
  }, [hoveredProvince, hoveredNationId, selectedCapital, selectedNationName, lang, t.capitalPrefix]);

  const difficultyDescription =
    difficulty === 'recruit'
      ? t.recruitDesc
      : difficulty === 'marshal'
        ? t.marshalDesc
        : t.commanderDesc;

  return (
    <div className="relative min-h-dvh w-full overflow-y-auto bg-[#0B121D] text-slate-100">
      {/* Atmospheric Backdrop */}
      <div className="pointer-events-none fixed inset-0 z-0">
        <img
          src="/src/assets/images/title_war_room_map_1795461068339.jpg"
          alt="Dawn Empires Strategic Map"
          decoding="async"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover opacity-15"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0B121D]/92 via-[#0B121D]/85 to-[#0B121D]" />
      </div>

      <div className="relative z-10 mx-auto flex max-w-7xl flex-col gap-5 px-4 pt-4 pb-24 sm:px-6 sm:py-6">
        {/* Top Command Header */}
        <header className="flex flex-col gap-4 border-b border-slate-800/90 pb-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-3 sm:justify-start sm:gap-4">
              <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.click();
                    onBackToHome();
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-slate-400 transition-colors hover:text-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>
                    {t.backToHome} · {t.gameTitle}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundFx.click();
                    setSettingsOpen(true);
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-slate-400 transition-colors hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Settings className="h-3.5 w-3.5" />
                  <span>{t.settingsBtn}</span>
                </button>

                {learningEnabled && (
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.click();
                      setGuideExpanded((prev) => !prev);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-amber-300 transition-colors hover:text-amber-200 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>{t.quickGuideToggle}</span>
                    {guideExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
              </div>

              {/* Noticeable Language Switcher */}
              <div
                role="group"
                aria-label={t.languageLabel}
                className="flex items-center rounded-lg border border-amber-500/45 bg-slate-900/95 p-0.5"
              >
                <span className="hidden sm:flex items-center pl-2 pr-1 text-amber-400">
                  <Languages className="h-3.5 w-3.5" />
                </span>
                {(['en', 'ru'] as Language[]).map((code) => {
                  const active = lang === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => {
                        soundFx.click();
                        onChangeLang(code);
                      }}
                      className={`min-h-[30px] rounded-md px-2.5 py-0.5 text-xs font-bold tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {code.toUpperCase()}
                    </button>
                  );
                })}
              </div>
            </div>

            <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl text-balance">
              {t.selectFactionHeading}
            </h1>
            <p className="mt-0.5 text-xs text-slate-400">{t.selectFactionSub}</p>
          </div>

          <div className="flex flex-col items-start gap-1.5 lg:items-end shrink-0">
            <div className="flex flex-wrap items-center gap-3">
              <div
                role="group"
                aria-label={t.difficultyLabel}
                className="flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900/90 p-1"
              >
                {(['recruit', 'commander', 'marshal'] as Difficulty[]).map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => {
                      soundFx.click();
                      onSelectDifficulty(level);
                    }}
                    className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      difficulty === level
                        ? 'bg-slate-700 text-amber-300'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {t[level]}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  soundFx.order();
                  onStartCampaign();
                }}
                className="flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-amber-500 px-5 py-2 text-sm font-bold text-slate-950 shadow-lg shadow-amber-950/40 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-slate-950" />
                <span>
                  {t.startAs} {selectedNationName}
                </span>
              </button>
            </div>
            <p className="text-xs text-slate-400">{difficultyDescription}</p>
          </div>
        </header>

        {/* Optional Collapsible 3-Tab Field Manual */}
        <AnimatePresence>
          {learningEnabled && guideExpanded && (
            <motion.section
              key="quick-guide-panel"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              aria-label={t.beginnerGuideTitle}
              className="rounded-xl border border-slate-800 bg-slate-900/92 p-4 shadow-xl"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
                <span className="font-display text-base font-bold text-white">
                  {t.beginnerGuideTitle}
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950/90 p-0.5">
                    {(
                      [
                        { id: 'economy', label: t.guideTabEconomy },
                        { id: 'combat', label: t.guideTabCombat },
                        { id: 'naval', label: t.guideTabNaval },
                      ] as const
                    ).map((gt) => {
                      const active = guideTab === gt.id;
                      return (
                        <button
                          key={gt.id}
                          type="button"
                          onClick={() => {
                            soundFx.click();
                            setGuideTab(gt.id);
                          }}
                          className={`relative rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            active ? 'text-slate-950' : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="guide-tab"
                              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                              className="absolute inset-0 rounded-md bg-amber-400"
                            />
                          )}
                          <span className="relative z-10">{gt.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      soundFx.click();
                      onToggleLearning();
                    }}
                    className="text-xs font-medium text-slate-400 underline-offset-4 hover:text-slate-200 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t.hideGuideBtn}
                  </button>
                </div>
              </div>

              <AnimatePresence mode="wait">
                {guideTab === 'economy' && (
                  <motion.div
                    key="guide-economy"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.14 }}
                    className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2"
                  >
                    <div>
                      <p className="text-xs font-semibold text-amber-300">{t.guideStep1Title}</p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">{t.guideStep1Desc}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-emerald-300">
                        {t.guideStep3Title.replace('{vp}', String(victoryTargetVP))}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">
                        {t.guideStep3Desc.replace('{vp}', String(victoryTargetVP))}
                      </p>
                    </div>
                  </motion.div>
                )}

                {guideTab === 'combat' && (
                  <motion.div
                    key="guide-combat"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.14 }}
                    className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2"
                  >
                    <div>
                      <p className="text-xs font-semibold text-sky-300">{t.guideStep2Title}</p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">{t.guideStep2Desc}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-rose-300">
                        {t.guideCombatFlankTitle}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">
                        {t.guideCombatFlankDesc}
                      </p>
                    </div>
                  </motion.div>
                )}

                {guideTab === 'naval' && (
                  <motion.div
                    key="guide-naval"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.14 }}
                    className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2"
                  >
                    <div>
                      <p className="text-xs font-semibold text-cyan-300">{t.guideNavalTitle}</p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">{t.guideNavalDesc}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-emerald-300">{t.guideDipTitle}</p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">{t.guideDipDesc}</p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.section>
          )}
        </AnimatePresence>

        {/* Player Profile & Overall Record Strip */}
        <section
          aria-label={t.playerProfilesTitle}
          className="flex flex-col gap-2.5 rounded-xl border border-slate-800 bg-slate-900/85 px-4 py-3 lg:flex-row lg:items-center lg:justify-between"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-semibold text-slate-400 whitespace-nowrap shrink-0">
              {t.playerProfilesTitle}:
            </span>
            {recordsStore.players.map((profile) => {
              const isCurrent = profile.id === activePlayer?.id;
              return (
                <div key={profile.id} className="inline-flex items-center">
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.click();
                      onSelectPlayer(profile.id);
                    }}
                    className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isCurrent
                        ? 'bg-amber-500 text-slate-950'
                        : 'border border-slate-700/80 bg-slate-950/60 text-slate-300 hover:border-slate-500 hover:text-white'
                    }`}
                  >
                    {profile.name}
                  </button>
                  {recordsStore.players.length > 1 && (
                    <button
                      type="button"
                      title={t.deletePlayerTitle}
                      aria-label={`${t.deletePlayerTitle}: ${profile.name}`}
                      onClick={() => {
                        soundFx.click();
                        onDeletePlayer(profile.id);
                      }}
                      className="ml-1 flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-800 hover:text-rose-400 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}

            {addingPlayer ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const trimmed = newPlayerName.trim();
                  if (!trimmed) return;
                  soundFx.order();
                  onCreatePlayer(trimmed);
                  setNewPlayerName('');
                  setAddingPlayer(false);
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={newPlayerName}
                  maxLength={28}
                  autoFocus
                  placeholder={t.playerNamePlaceholder}
                  onChange={(e) => setNewPlayerName(e.target.value)}
                  className="h-8 w-36 rounded-lg border border-slate-600 bg-slate-950 px-2.5 text-xs text-white placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="min-h-[34px] rounded-lg bg-amber-500 px-3 py-1 text-xs font-semibold text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.savePlayerBtn}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundFx.click();
                    setAddingPlayer(false);
                    setNewPlayerName('');
                  }}
                  className="min-h-[34px] rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-300 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.cancelBtn}
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  soundFx.click();
                  setAddingPlayer(true);
                }}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1 text-xs font-semibold text-slate-200 hover:border-amber-500/60 hover:text-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>{t.addPlayerBtn}</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-num text-xs text-slate-300 shrink-0">
            <span>
              {t.recordWinsLabel}:{' '}
              <strong className="font-bold text-emerald-400">{totalRecord.wins}</strong>
            </span>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span>
              {t.recordLossesLabel}:{' '}
              <strong className="font-bold text-rose-400">{totalRecord.losses}</strong>
            </span>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span>
              {t.recordPuppetsLabel}:{' '}
              <strong className="font-bold text-amber-300">{totalRecord.puppets}</strong>
            </span>
          </div>
        </section>

        {/* Main 2-Pane Split Command Selection: Left = Map & Roster, Right = Strategic Dossier */}
        <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
          {/* Left Pane: Interactive Europe Map + 12-Nation Compact Selector */}
          <section
            aria-label={t.theaterRosterTitle}
            className="flex flex-col gap-4 lg:col-span-6"
          >
            {/* Interactive Clickable Europe Map Preview */}
            <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0A1526] shadow-xl">
              <div className="flex items-center justify-between gap-3 border-b border-slate-800/80 px-4 py-2.5 text-xs">
                <span className="flex items-center gap-1.5 font-medium text-slate-300 truncate">
                  <MapPin className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  <span className="truncate">{t.interactiveMapHint}</span>
                </span>
                <span className="font-mono-num font-semibold text-amber-300 whitespace-nowrap shrink-0">
                  {mapReadout}
                </span>
              </div>

              <div className="relative aspect-[16/13] w-full bg-[#091525]">
                <svg
                  viewBox="130 20 1330 1235"
                  className="h-full w-full select-none"
                  role="img"
                  aria-label={t.selectFactionHeading}
                >
                  {/* Bathymetric ocean radial glow + subtle graticule */}
                  <defs>
                    <radialGradient id="titleOceanGrad" cx="48%" cy="46%" r="62%">
                      <stop offset="0%" stopColor="#122B4B" />
                      <stop offset="65%" stopColor="#0A192F" />
                      <stop offset="100%" stopColor="#06101E" />
                    </radialGradient>
                  </defs>
                  <rect x="130" y="20" width="1330" height="1235" fill="url(#titleOceanGrad)" />
                  <g stroke="#1E3A5F" strokeOpacity={0.35} strokeWidth={1} strokeDasharray="5 6">
                    <line x1="130" y1="240" x2="1460" y2="240" />
                    <line x1="130" y1="520" x2="1460" y2="520" />
                    <line x1="130" y1="800" x2="1460" y2="800" />
                    <line x1="130" y1="1080" x2="1460" y2="1080" />
                    <line x1="420" y1="20" x2="420" y2="1255" />
                    <line x1="760" y1="20" x2="760" y2="1255" />
                    <line x1="1100" y1="20" x2="1100" y2="1255" />
                  </g>

                  {/* Ambient Surrounding Continents & Mediterranean Islands */}
                  <g fill="#0E1B2D" stroke="#1C304A" strokeWidth={1.5} strokeLinejoin="round">
                    <polygon points="624,843 624,866 613,888 605,876 608,854" />
                    <polygon points="616,892 623,917 612,953 593,958 590,932 590,898" />
                    <polygon points="475,904 482,913 469,924 456,913" />
                    <polygon points="-53,899 183,989 168,1016 176,1046 158,1076 152,1112 196,1132 242,1136 274,1128 298,1135 342,1141 390,1146 434,1144 492,1152 542,1154 578,1146 598,1154 622,1156 614,1198 676,1224 740,1234 812,1238 882,1236 946,1228 1016,1234 1090,1236 1148,1234 1201,1380 -181,1123" />
                    <polygon points="1408,746 1442,768 1492,789 1480,810 1485,855 1589,863 1781,1056 1304,1320 1148,1234 1168,1222 1186,1216 1242,1220 1316,1218 1374,1196 1402,1158 1412,1108 1394,1062 1404,1018 1410,964 1406,918 1387,887 1406,868 1412,838 1418,790" />
                  </g>

                  {/* Quiet Sea Region Labels */}
                  <g
                    fill="#385B86"
                    fontSize="18"
                    fontWeight="700"
                    letterSpacing="4"
                    className="pointer-events-none select-none"
                  >
                    <text x="330" y="340">{t.northSea}</text>
                    <text x="720" y="290">{t.baltic}</text>
                    <text x="530" y="1010">{t.mediterranean}</text>
                    <text x="1150" y="845">{t.blackSea}</text>
                  </g>

                  {/* Dashed Maritime Strait Crossings */}
                  <g stroke="#38BDF8" strokeOpacity={0.32} strokeWidth={2} strokeDasharray="5 5">
                    {seaCrossings.map((sc) => (
                      <line key={sc.key} x1={sc.x1} y1={sc.y1} x2={sc.x2} y2={sc.y2} />
                    ))}
                  </g>

                  {/* 72 Playable Provinces */}
                  {INITIAL_PROVINCES.map((prov) => {
                    const owner = INITIAL_NATIONS[prov.ownerId];
                    const isSelected = prov.ownerId === selectedNationId;
                    const isHovered = prov.ownerId === hoveredNationId;
                    return (
                      <polygon
                        key={prov.id}
                        points={prov.polygon}
                        fill={owner.color}
                        fillOpacity={isSelected ? 0.96 : isHovered ? 0.78 : 0.44}
                        stroke={isSelected ? '#FBBF24' : '#0F172A'}
                        strokeWidth={isSelected ? 3.2 : 1.4}
                        strokeLinejoin="round"
                        className="cursor-pointer transition-opacity duration-150"
                        onMouseEnter={() => {
                          setHoveredNationId(prov.ownerId);
                          setHoveredProvinceId(prov.id);
                        }}
                        onMouseLeave={() => {
                          setHoveredNationId(null);
                          setHoveredProvinceId(null);
                        }}
                        onClick={() => {
                          soundFx.click();
                          onSelectNation(prov.ownerId);
                        }}
                      />
                    );
                  })}

                  {/* Capital markers + Selected Nation Capital Label */}
                  {INITIAL_PROVINCES.filter((p) => p.isCapital).map((cap) => {
                    const isSelected = cap.ownerId === selectedNationId;
                    const capLabel = getProvinceName(cap.id, cap.name, lang);
                    return (
                      <g
                        key={`cap-${cap.id}`}
                        className="pointer-events-none"
                        transform={`translate(${cap.center[0]}, ${cap.center[1]})`}
                      >
                        <circle
                          r={isSelected ? 11 : 5.5}
                          fill={isSelected ? '#FBBF24' : '#E2E8F0'}
                          fillOpacity={isSelected ? 1 : 0.65}
                          stroke="#091525"
                          strokeWidth={2}
                        />
                        {isSelected && (
                          <text
                            y={-18}
                            textAnchor="middle"
                            fill="#FDE68A"
                            stroke="#091525"
                            strokeWidth={4}
                            paintOrder="stroke"
                            fontSize="24"
                            fontWeight="700"
                          >
                            {capLabel}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>

            {/* Region Filter Tabs */}
            <div className="grid grid-cols-4 gap-1 rounded-xl border border-slate-800 bg-slate-900/90 p-1">
              {(
                [
                  { id: 'all', label: t.regionAll },
                  { id: 'major', label: t.regionMajor },
                  { id: 'europe', label: t.regionEurope },
                  { id: 'med_africa', label: t.regionMedAfrica },
                ] as const
              ).map((rf) => {
                const active = regionFilter === rf.id;
                return (
                  <button
                    key={rf.id}
                    type="button"
                    onClick={() => {
                      soundFx.click();
                      setRegionFilter(rf.id);
                    }}
                    className={`relative rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap truncate cursor-pointer ${
                      active ? 'text-slate-950' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="roster-region-tab"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-lg bg-amber-400"
                      />
                    )}
                    <span className="relative z-10">{rf.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Compact 16-Country Selector Grid */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {REGION_GROUPS[regionFilter].map((id, idx) => {
                const nation = INITIAL_NATIONS[id];
                const ruNation = NATION_TEXT_RU[id];
                const stats = nationStatsMap[id];
                const tip = PLAYABLE_NATION_TIPS[id];
                const isSelected = selectedNationId === id;
                const isHovered = hoveredNationId === id;
                const nationName = lang === 'ru' ? ruNation.name : nation.name;
                const diffLabel = lang === 'ru' ? ruNation.difficultyLabel : nation.difficultyLabel;

                return (
                  <motion.button
                    key={id}
                    type="button"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, delay: idx * 0.015, ease: [0.16, 1, 0.3, 1] }}
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    onMouseEnter={() => setHoveredNationId(id)}
                    onMouseLeave={() => setHoveredNationId(null)}
                    onClick={() => {
                      soundFx.click();
                      onSelectNation(id);
                    }}
                    className={`relative flex items-center gap-2.5 overflow-hidden rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-amber-400 bg-slate-900 ring-1 ring-amber-400/45 shadow-md shadow-amber-950/30'
                        : isHovered
                          ? 'border-slate-500 bg-slate-900'
                          : 'border-slate-800 bg-slate-900/75 hover:border-slate-600 hover:bg-slate-900'
                    }`}
                  >
                    <span
                      className="absolute inset-y-0 left-0 w-1"
                      style={{ backgroundColor: isSelected ? '#FBBF24' : nation.borderColor }}
                    />
                    <NationFlagBadge
                      nationId={nation.id}
                      flagCode={nation.flagCode}
                      name={nationName}
                      color={nation.color}
                      borderColor={nation.borderColor}
                      sizeClass="h-9 w-9"
                      roundedClass="rounded-lg"
                      textClass="text-[11px] font-bold"
                      className="ml-0.5"
                    />

                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-xs font-bold ${
                          isSelected ? 'text-amber-300' : 'text-white'
                        }`}
                      >
                        {nationName}
                      </p>
                      <p className="truncate font-mono-num text-[11px] text-slate-400">
                        {diffLabel} · {stats.factories}F · {stats.divisions}D
                        {stats.ships > 0 ? ` · ${stats.ships}S` : ''}
                        {learningEnabled && tip.recommended ? ' · ★' : ''}
                      </p>
                    </div>
                  </motion.button>
                );
              })}
            </div>

            {/* Border Neighbors Strategic Posture */}
            {borderNeighbors.length > 0 && (
              <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3.5">
                <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    {t.neighborPostureTitle}
                  </span>
                  <span className="font-mono-num text-[11px] text-slate-400">
                    {borderNeighbors.length}
                  </span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {borderNeighbors.map(({ id, posture }) => {
                    const nb = INITIAL_NATIONS[id];
                    const nbName = lang === 'ru' ? NATION_TEXT_RU[id]?.name || nb.name : nb.name;
                    const nbStats = nationStatsMap[id];
                    const postureLabel =
                      posture === 'allied'
                        ? t.neighborAllied
                        : posture === 'nap'
                          ? t.neighborNap
                          : t.neighborNeutral;
                    const postureClass =
                      posture === 'allied'
                        ? 'text-emerald-300'
                        : posture === 'nap'
                          ? 'text-sky-300'
                          : 'text-slate-400';

                    return (
                      <button
                        key={`nb_${id}`}
                        type="button"
                        onMouseEnter={() => setHoveredNationId(id)}
                        onMouseLeave={() => setHoveredNationId(null)}
                        onClick={() => {
                          soundFx.click();
                          onSelectNation(id);
                        }}
                        className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/75 px-2.5 py-1.5 text-left text-xs transition-colors hover:border-amber-400/60 hover:bg-slate-900 cursor-pointer"
                      >
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-sm border"
                          style={{ backgroundColor: nb.color, borderColor: nb.borderColor }}
                        />
                        <span className="font-semibold text-slate-100">{nbName}</span>
                        <span className="font-mono-num text-[10px] text-slate-400">
                          {nbStats?.divisions || 0}D
                        </span>
                        <span className={`text-[10px] font-semibold ${postureClass}`}>
                          {postureLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Right Pane: Selected Nation Strategic Dossier */}
          <section
            aria-label={selectedNationName}
            className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-2xl lg:col-span-6"
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={selectedNationId}
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-5"
              >
              {/* Nation Identity Header */}
              <div className="flex flex-col gap-4 border-b border-slate-800 pb-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-4 min-w-0">
                  <NationFlagBadge
                    nationId={selectedNation.id}
                    flagCode={selectedNation.flagCode}
                    name={selectedNationName}
                    color={selectedNation.color}
                    borderColor={selectedNation.borderColor}
                    sizeClass="h-14 w-14"
                    roundedClass="rounded-xl"
                    textClass="text-base font-bold tracking-wider"
                  />

                  <div className="min-w-0">
                    <h2 className="font-display text-4xl font-bold leading-none tracking-tight text-white">
                      {selectedNationName}
                    </h2>
                    <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-300">
                      <span>
                        {t.difficultyPrefix} <strong>{selectedDiffLabel}</strong>
                      </span>
                      <span className="text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono-num">
                        {selectedStats.provinces} {t.provincesLabel}
                      </span>
                      {learningEnabled && selectedTip.recommended && (
                        <>
                          <span className="text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-semibold text-emerald-300">
                            {t.recommendedBeginner}
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                {/* Per-Nation Career Record */}
                <div className="text-left sm:text-right shrink-0">
                  <p className="text-[11px] font-medium text-slate-400">
                    {t.careerRecordLabel.replace('{nation}', selectedNationName)}
                  </p>
                  <p className="mt-0.5 font-mono-num text-xs text-slate-200">
                    {t.recordShortW}{' '}
                    <strong className="text-emerald-400">{selectedRecord.wins}</strong>
                    <span className="mx-1.5 text-slate-600">·</span>
                    {t.recordShortL}{' '}
                    <strong className="text-rose-400">{selectedRecord.losses}</strong>
                    <span className="mx-1.5 text-slate-600">·</span>
                    {t.recordShortP}{' '}
                    <strong className="text-amber-300">{selectedRecord.puppets}</strong>
                  </p>
                </div>
              </div>

              {/* Nation Summary */}
              <p className="text-sm leading-relaxed text-slate-200">{selectedSummary}</p>

              {/* 6-Column Tabular Strategic & Naval Metrics Strip */}
              <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-800 bg-slate-800 sm:grid-cols-3 lg:grid-cols-6">
                <div className="bg-slate-950/85 px-3.5 py-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Factory className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                    <span className="truncate">{t.factoriesLabel}</span>
                  </div>
                  <p className="mt-1 font-mono-num text-lg font-bold text-white">
                    {selectedStats.factories}
                  </p>
                </div>

                <div className="bg-slate-950/85 px-3.5 py-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Users className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                    <span className="truncate">{t.manpowerLabel}</span>
                  </div>
                  <p className="mt-1 font-mono-num text-lg font-bold text-white">
                    {selectedNation.manpower.toLocaleString()}
                  </p>
                </div>

                <div className="bg-slate-950/85 px-3.5 py-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Shield className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    <span className="truncate">{t.divisionsLabel}</span>
                  </div>
                  <p className="mt-1 font-mono-num text-lg font-bold text-white">
                    {selectedStats.divisions}
                  </p>
                </div>

                <div className="bg-slate-950/85 px-3.5 py-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Anchor className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                    <span className="truncate">{t.coastalPortsLabel}</span>
                  </div>
                  <p className="mt-1 font-mono-num text-lg font-bold text-cyan-200">
                    {selectedStats.ports}
                  </p>
                </div>

                <div className="bg-slate-950/85 px-3.5 py-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Ship className="h-3.5 w-3.5 text-blue-400 shrink-0" />
                    <span className="truncate">{t.startingFleetLabel}</span>
                  </div>
                  <p className="mt-1 font-mono-num text-lg font-bold text-blue-200">
                    {selectedStats.ships}
                  </p>
                </div>

                <div className="bg-slate-950/85 px-3.5 py-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Trophy className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                    <span className="truncate">{t.vpLabel}</span>
                  </div>
                  <p className="mt-1 font-mono-num text-lg font-bold text-amber-300">
                    {selectedStats.vp}
                    <span className="text-xs font-normal text-slate-400">/{victoryTargetVP}</span>
                  </p>
                </div>
              </div>

              {/* Animated Strategic Readiness Profile */}
              {(() => {
                const industryScore = Math.min(100, Math.round((selectedStats.factories / 18) * 100));
                const armyScore = Math.min(
                  100,
                  Math.round(
                    ((selectedStats.divisions * 4 + selectedNation.manpower / 12000) / 72) * 100
                  )
                );
                const navalScore =
                  selectedStats.ports === 0
                    ? 0
                    : Math.min(
                        100,
                        Math.round(((selectedStats.ships * 10 + selectedStats.ports * 8) / 85) * 100)
                      );
                const readinessRows = [
                  {
                    id: 'ind',
                    label: t.industrialTempoLabel,
                    score: industryScore,
                    barClass: 'bg-gradient-to-r from-amber-500 to-amber-300',
                    textClass: 'text-amber-300',
                  },
                  {
                    id: 'army',
                    label: t.militaryReadinessLabel,
                    score: armyScore,
                    barClass: 'bg-gradient-to-r from-emerald-500 to-teal-300',
                    textClass: 'text-emerald-300',
                  },
                  {
                    id: 'navy',
                    label: t.navalReachLabel,
                    score: navalScore,
                    barClass: 'bg-gradient-to-r from-sky-500 to-cyan-300',
                    textClass: 'text-sky-300',
                  },
                ];
                return (
                  <div className="rounded-xl border border-slate-800/90 bg-slate-950/65 px-4 py-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      {t.strategicBalanceTitle}
                    </p>
                    <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      {readinessRows.map((row, idx) => (
                        <div key={row.id}>
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-medium text-slate-300">{row.label}</span>
                            <span className={`font-mono-num font-bold ${row.textClass}`}>
                              {row.score}
                            </span>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                            <motion.div
                              initial={{ scaleX: 0 }}
                              animate={{ scaleX: Math.max(0.04, row.score / 100) }}
                              transition={{
                                duration: 0.42,
                                delay: idx * 0.05,
                                ease: [0.16, 1, 0.3, 1],
                              }}
                              style={{ transformOrigin: 'left' }}
                              className={`h-full w-full rounded-full ${row.barClass}`}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* National Spirits */}
              <div>
                <h3 className="text-xs font-semibold tracking-wide text-slate-400 uppercase">
                  {t.nationalSpiritsTitle}
                </h3>
                <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {selectedNation.spirits.map((spirit) => {
                    const spText =
                      lang === 'ru' && SPIRIT_TEXT_RU[spirit.id]
                        ? SPIRIT_TEXT_RU[spirit.id]
                        : spirit;
                    const isPositive = spirit.polarity === 'positive';
                    return (
                      <div
                        key={spirit.id}
                        className="rounded-xl border border-slate-800 bg-slate-950/55 p-3.5"
                      >
                        <div className="flex items-start gap-2">
                          {isPositive ? (
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                          ) : (
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                          )}
                          <div className="min-w-0">
                            <p
                              className={`text-xs font-bold ${
                                isPositive ? 'text-emerald-300' : 'text-rose-300'
                              }`}
                            >
                              {spText.name}
                            </p>
                            <p className="mt-0.5 font-mono-num text-[11px] font-medium text-slate-200">
                              {spText.effectSummary}
                            </p>
                          </div>
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-slate-400">
                          {spText.description}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Strategic Focus Overview & First Move Hint */}
              <div className="space-y-2.5 border-t border-slate-800 pt-4 text-xs leading-relaxed">
                <p className="text-slate-300">
                  <strong className="font-semibold text-white">{t.focusPathLabel} </strong>
                  {selectedFocusOverview}
                </p>

                {learningEnabled && (
                  <p className="flex items-start gap-2 text-amber-200/95">
                    <Compass className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                    <span>
                      <strong className="font-semibold text-amber-300">
                        {t.firstMoveLabel}{' '}
                      </strong>
                      {selectedFirstMove}
                    </span>
                  </p>
                )}
              </div>
              </motion.div>
            </AnimatePresence>

            {/* Dossier Launch Bar */}
            <div className="mt-6 flex flex-col gap-3 border-t border-slate-800 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="font-mono-num text-xs text-slate-400">
                {t.goalPrefix.replace('{vp}', String(victoryTargetVP))} · {t[difficulty]}
              </div>

              <button
                type="button"
                onClick={() => {
                  soundFx.order();
                  onStartCampaign();
                }}
                className="flex min-h-[46px] items-center justify-center gap-2.5 rounded-xl bg-amber-500 px-6 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-amber-950/40 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-slate-950" />
                <span>
                  {t.startAs} {selectedNationName}
                </span>
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Compact Mobile Bottom Launch Bar (<=15% viewport height) */}
      <div className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-3 border-t border-slate-800 bg-[#0B121D] px-4 py-2.5 sm:hidden">
        <div className="flex items-center gap-2.5 min-w-0">
          <NationFlagBadge
            nationId={selectedNation.id}
            flagCode={selectedNation.flagCode}
            name={selectedNationName}
            color={selectedNation.color}
            borderColor={selectedNation.borderColor}
            sizeClass="h-9 w-9"
            roundedClass="rounded-md"
            textClass="text-[11px] font-bold"
          />
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-white">{selectedNationName}</p>
            <p className="truncate font-mono-num text-[11px] text-slate-400">
              {t[difficulty]} · {selectedStats.vp}/{victoryTargetVP} {t.vpShort}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            soundFx.order();
            onStartCampaign();
          }}
          className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Play className="h-3.5 w-3.5 fill-slate-950" />
          <span>{t.playBtn}</span>
        </button>
      </div>

      <SettingsModal
        open={settingsOpen}
        lang={lang}
        muted={muted}
        sfxVolume={sfxVolume}
        musicVolume={musicVolume}
        learningEnabled={learningEnabled}
        experimentalResearchTree={experimentalResearchTree}
        onChangeLang={onChangeLang}
        onToggleMute={onToggleMute}
        onChangeSfxVolume={onChangeSfxVolume}
        onChangeMusicVolume={onChangeMusicVolume}
        onToggleLearning={onToggleLearning}
        onToggleExperimentalResearchTree={onToggleExperimentalResearchTree}
        onOpenDevMenu={onOpenDevMenu}
        onSecretDevTrigger={onSecretDevTrigger}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
};
