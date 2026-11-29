import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Crown, Flag, Handshake, Shield, Swords, X } from 'lucide-react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { AchievementToast } from './components/AchievementToast';
import { AttackAlertBanner } from './components/AttackAlertBanner';
import { CommandDrawer, DrawerTab } from './components/CommandDrawer';
import { DeveloperModal } from './components/DeveloperModal';
import { EndGameModal } from './components/EndGameModal';
import { EngagementLogModal } from './components/EngagementLogModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FirstOrdersGuide } from './components/FirstOrdersGuide';
import { FocusTreeModal } from './components/FocusTreeModal';
import { HomeScreen } from './components/HomeScreen';
import { InGameMenuModal } from './components/InGameMenuModal';
import { LiveBattleModal } from './components/LiveBattleModal';
import { MiniEventModal } from './components/MiniEventModal';
import { MultiplayerLobbyModal } from './components/MultiplayerLobbyModal';
import { NationFlagBadge } from './components/NationFlagBadge';
import { NewsTicker } from './components/NewsTicker';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProvinceInspector } from './components/ProvinceInspector';
import { ResearchTreeModal } from './components/ResearchTreeModal';
import { SettingsModal } from './components/SettingsModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { StrategicMap } from './components/StrategicMap';
import { TitleMenu } from './components/TitleMenu';
import { TopCommandBar } from './components/TopCommandBar';
import {
  acceptDiplomaticOffer,
  acceptPuppetOffer,
  advanceDay,
  boostResearch,
  buildProvinceStructure,
  cancelProductionOrder,
  createInitialGameState,
  declineDiplomaticOffer,
  dismissAttackAlert,
  dismissPuppetOffer,
  executeCommandDirective,
  haltAttackingDivisions,
  haltProvinceDivisions,
  launchNavalTransport,
  markOnboardingStep,
  orderDivisionsMove,
  performDiplomacyAction,
  queueResearch,
  queueShipProduction,
  queueUnitProduction,
  rallyProvinceDivisions,
  redeployFleetShips,
  resolveMiniEvent,
  resolveSubjugationOffer,
  rushFocus,
  setBattlePosture,
  setConscriptionLaw,
  setEconomyLaw,
  startFocus,
  startResearch,
  supportActiveBattle,
  unqueueResearch,
  upgradeNationFleet,
} from './engine/gameLogic';
import { getProvinceName, Language, NATION_TEXT_RU, UI_TEXT } from './i18n/translations';
import { multiplayerClient } from './multiplayer/client';
import { MultiplayerRoomSnapshot } from './multiplayer/types';
import {
  BattlePosture,
  CommandDirectiveId,
  ConscriptionLaw,
  Difficulty,
  DiplomacyAction,
  EconomyLaw,
  FleetUpgradeKind,
  GameState,
  MapMode,
  NationId,
  ShipType,
  UnitType,
} from './types/game';
import {
  createPlayerProfile,
  deletePlayerProfile,
  loadPlayerRecords,
  PlayerRecordsStore,
  recordPlayerCampaignEvent,
  savePlayerRecords,
  selectPlayerProfile,
} from './utils/playerRecords';
import {
  DawnEmpiresSaveData,
  exportBatchSavesToFile,
  exportSaveDataToFile,
  loadSavedCampaignFromStorage,
  loadSaveLibraryFromStorage,
  parseSaveFileOrBatch,
  removeSaveFromLibrary,
  saveCampaignToStorage,
  SaveSourceKind,
  upsertSaveIntoLibrary,
} from './utils/saveGame';
import {
  ACHIEVEMENT_DEFINITIONS,
  AchievementDefinition,
  AchievementsStore,
  evaluateCampaignAchievements,
  loadAchievementsFromStorage,
  saveAchievementsToStorage,
} from './utils/achievements';
import { soundFx } from './utils/soundFx';

type FrontEndView = 'HOME' | 'NATION_SELECT';
const AUTOSAVE_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

export default function App() {
  const [lang, setLang] = useState<Language>('en');
  const [frontView, setFrontView] = useState<FrontEndView>('HOME');
  const [menuNationId, setMenuNationId] = useState<NationId>('germany');
  const [menuDifficulty, setMenuDifficulty] = useState<Difficulty>('commander');
  const [gameState, setGameState] = useState<GameState | null>(null);

  const [activeDrawerTab, setActiveDrawerTab] = useState<DrawerTab>(null);
  const [mapMode, setMapMode] = useState<MapMode>('political');
  const [selectedProvinceId, setSelectedProvinceId] = useState<string | null>(null);
  const [selectedDivisionIds, setSelectedDivisionIds] = useState<string[]>([]);
  const [navalPickState, setNavalPickState] = useState<{
    fromProvinceId: string;
    divisionIds: string[];
  } | null>(null);
  const [focusProvinceRequest, setFocusProvinceRequest] = useState<{
    provinceId: string;
    nonce: number;
  } | null>(null);
  const [zoomCommandRequest, setZoomCommandRequest] = useState<{
    action: 'in' | 'out' | 'reset';
    nonce: number;
  } | null>(null);
  const [muted, setMuted] = useState<boolean>(() => soundFx.muted);
  const [sfxVolume, setSfxVolume] = useState<number>(() => soundFx.sfxVolume);
  const [musicVolume, setMusicVolume] = useState<number>(() => soundFx.musicVolume);
  const [learningEnabled, setLearningEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('dawn_empires_learning');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [experimentalResearchTree, setExperimentalResearchTree] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('dawn_empires_exp_tech_tree');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [achievements, setAchievements] = useState<AchievementsStore>(() =>
    loadAchievementsFromStorage()
  );
  const [achievementBanner, setAchievementBanner] = useState<AchievementDefinition | null>(null);
  const [recordsStore, setRecordsStore] = useState<PlayerRecordsStore>(() =>
    loadPlayerRecords('Player 1')
  );
  const [savedCampaign, setSavedCampaign] = useState<DawnEmpiresSaveData | null>(() =>
    loadSavedCampaignFromStorage()
  );
  const [saveLibrary, setSaveLibrary] = useState<DawnEmpiresSaveData[]>(() =>
    loadSaveLibraryFromStorage()
  );
  const [inGameMenuOpen, setInGameMenuOpen] = useState(false);
  const [inGameSettingsOpen, setInGameSettingsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [researchTreeOpen, setResearchTreeOpen] = useState(false);
  const [focusTreeOpen, setFocusTreeOpen] = useState(false);
  const [battleLogOpen, setBattleLogOpen] = useState(false);
  const [liveBattleProvinceId, setLiveBattleProvinceId] = useState<string | null>(null);
  const [devModalOpen, setDevModalOpen] = useState(() => {
    try {
      if (typeof window === 'undefined') return false;
      const params = new URLSearchParams(window.location.search);
      return params.get('dev') === '1' || window.location.hash === '#dev-telemetry';
    } catch {
      return false;
    }
  });
  const [isDevAuthed, setIsDevAuthed] = useState(false);

  const [initialRoomCode] = useState<string>(() => {
    try {
      if (typeof window === 'undefined') return '';
      const raw = new URLSearchParams(window.location.search).get('room') || '';
      return raw.trim().toUpperCase().slice(0, 8);
    } catch {
      return '';
    }
  });
  const [mpLobbyOpen, setMpLobbyOpen] = useState<boolean>(() => Boolean(initialRoomCode));
  const [mpStatus, setMpStatus] = useState<
    'disconnected' | 'connecting' | 'reconnecting' | 'connected'
  >('disconnected');
  const [mpClientId, setMpClientId] = useState<string | null>(null);
  const [mpRoom, setMpRoom] = useState<MultiplayerRoomSnapshot | null>(null);
  const [mpError, setMpError] = useState<string | null>(null);

  useEffect(() => {
    savePlayerRecords(recordsStore);
  }, [recordsStore]);

  const gameStateRef = useRef<GameState | null>(gameState);
  gameStateRef.current = gameState;

  const recordsStoreRef = useRef<PlayerRecordsStore>(recordsStore);
  recordsStoreRef.current = recordsStore;

  const campaignRecordRef = useRef<{
    playerId: string;
    nationId: NationId;
    outcomeRecorded: boolean;
    prevPuppetOf: NationId | null;
  } | null>(null);

  const handleSelectPlayer = useCallback((playerId: string) => {
    setRecordsStore((prev) => selectPlayerProfile(prev, playerId));
  }, []);

  const handleCreatePlayer = useCallback((name: string) => {
    setRecordsStore((prev) => createPlayerProfile(prev, name));
  }, []);

  const handleDeletePlayer = useCallback((playerId: string) => {
    setRecordsStore((prev) => deletePlayerProfile(prev, playerId));
  }, []);

  const handleSaveCurrentCampaign = useCallback((source: SaveSourceKind = 'manual') => {
    const current = gameStateRef.current;
    if (!current || current.screen !== 'PLAYING') return;
    const store = recordsStoreRef.current;
    const activePlayer =
      store.players.find((p) => p.id === store.activePlayerId) || store.players[0];
    const saved = saveCampaignToStorage(
      current,
      activePlayer?.id || store.activePlayerId,
      activePlayer?.name || 'Player 1',
      source
    );
    if (saved) {
      setSavedCampaign(saved);
      setSaveLibrary(loadSaveLibraryFromStorage());
    }
  }, []);

  const loadCampaignIntoSession = useCallback((saveData: DawnEmpiresSaveData) => {
    const loadedState = saveData.gameState;
    const store = recordsStoreRef.current;
    const targetPlayerExists = store.players.some((p) => p.id === saveData.playerId);
    const effectivePlayerId = targetPlayerExists ? saveData.playerId : store.activePlayerId;

    if (targetPlayerExists && store.activePlayerId !== saveData.playerId) {
      setRecordsStore((prev) => selectPlayerProfile(prev, saveData.playerId));
    }

    prevSoundRef.current = null;
    campaignRecordRef.current = {
      playerId: effectivePlayerId,
      nationId: loadedState.playerNationId,
      outcomeRecorded: loadedState.screen !== 'PLAYING',
      prevPuppetOf: loadedState.puppetOf ?? null,
    };

    setInGameMenuOpen(false);
    setLiveBattleProvinceId(null);
    setNavalPickState(null);
    setGameState(loadedState);
    const loadedCapId = loadedState.nations[loadedState.playerNationId]?.capitalProvinceId;
    const safeCapId =
      loadedCapId && loadedState.provinces[loadedCapId]?.ownerId === loadedState.playerNationId
        ? loadedCapId
        : Object.values(loadedState.provinces).find((p) => p.ownerId === loadedState.playerNationId)
            ?.id || null;
    setSelectedProvinceId(safeCapId);
    setSelectedDivisionIds([]);
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    setActiveDrawerTab(isMobile ? null : 'focus');
  }, []);

  const handleContinueSave = useCallback(
    (saveData: DawnEmpiresSaveData) => {
      setSavedCampaign(saveData);
      loadCampaignIntoSession(saveData);
    },
    [loadCampaignIntoSession]
  );

  const handleDownloadSave = useCallback((saveData: DawnEmpiresSaveData) => {
    exportSaveDataToFile(saveData);
  }, []);

  const handleDownloadBatchSaves = useCallback((saveIds?: string[]) => {
    const latestList = loadSaveLibraryFromStorage();
    const target =
      saveIds && saveIds.length > 0
        ? latestList.filter((item) => saveIds.includes(item.id))
        : latestList;
    exportBatchSavesToFile(target);
  }, []);

  const handleImportSaveFiles = useCallback((rawTexts: string[]): number => {
    let importedCount = 0;
    let nextLibrary = loadSaveLibraryFromStorage();
    for (const rawText of rawTexts) {
      const parsedItems = parseSaveFileOrBatch(rawText);
      for (const item of parsedItems) {
        nextLibrary = upsertSaveIntoLibrary(item);
        importedCount += 1;
      }
    }
    if (importedCount > 0) {
      setSaveLibrary(nextLibrary);
      setSavedCampaign(loadSavedCampaignFromStorage() || nextLibrary[0] || null);
    }
    return importedCount;
  }, []);

  const handleDeleteSave = useCallback((saveId: string) => {
    const nextLibrary = removeSaveFromLibrary(saveId);
    setSaveLibrary(nextLibrary);
    setSavedCampaign(loadSavedCampaignFromStorage() || nextLibrary[0] || null);
  }, []);

  const handleStartCampaign = useCallback(() => {
    const fresh = createInitialGameState(menuNationId, menuDifficulty, learningEnabled);
    prevSoundRef.current = null;
    campaignRecordRef.current = {
      playerId: recordsStore.activePlayerId,
      nationId: menuNationId,
      outcomeRecorded: false,
      prevPuppetOf: null,
    };
    setInGameMenuOpen(false);
    setBattleLogOpen(false);
    setLiveBattleProvinceId(null);
    setNavalPickState(null);
    setGameState(fresh);
    setSelectedProvinceId(fresh.nations[menuNationId].capitalProvinceId);
    setSelectedDivisionIds([]);
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    setActiveDrawerTab(isMobile ? null : 'focus');
  }, [menuNationId, menuDifficulty, learningEnabled, recordsStore.activePlayerId]);

  const handleReturnToCountrySelect = useCallback(() => {
    if (gameStateRef.current?.multiplayerMode) {
      multiplayerClient.leaveRoom();
      setMpRoom(null);
      setMpLobbyOpen(false);
    }
    setInGameMenuOpen(false);
    setInGameSettingsOpen(false);
    setResearchTreeOpen(false);
    setFocusTreeOpen(false);
    setBattleLogOpen(false);
    setLiveBattleProvinceId(null);
    setNavalPickState(null);
    campaignRecordRef.current = null;
    setGameState(null);
    setActiveDrawerTab(null);
    setSelectedProvinceId(null);
    setSelectedDivisionIds([]);
    setFrontView('NATION_SELECT');
  }, []);

  const handleExitToMainMenu = useCallback(() => {
    if (gameStateRef.current?.multiplayerMode) {
      multiplayerClient.leaveRoom();
      setMpRoom(null);
      setMpLobbyOpen(false);
    }
    setInGameMenuOpen(false);
    setInGameSettingsOpen(false);
    setResearchTreeOpen(false);
    setFocusTreeOpen(false);
    setBattleLogOpen(false);
    setLiveBattleProvinceId(null);
    setAchievementBanner(null);
    setNavalPickState(null);
    campaignRecordRef.current = null;
    setGameState(null);
    setActiveDrawerTab(null);
    setSelectedProvinceId(null);
    setSelectedDivisionIds([]);
    setFrontView('HOME');
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundFx.muted = next;
      if (!next) {
        soundFx.warmUp();
        soundFx.click();
      }
      return next;
    });
  }, []);

  const handleChangeSfxVolume = useCallback((val: number) => {
    setSfxVolume(val);
    soundFx.setSfxVolume(val);
    soundFx.warmUp();
  }, []);

  const handleChangeMusicVolume = useCallback((val: number) => {
    setMusicVolume(val);
    soundFx.setMusicVolume(val);
    soundFx.warmUp();
  }, []);

  const handleToggleLearning = useCallback(() => {
    setLearningEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('dawn_empires_learning', String(next));
      } catch {
        // ignore storage restrictions
      }
      return next;
    });
  }, []);

  const handleToggleExperimentalResearchTree = useCallback(() => {
    setExperimentalResearchTree((prev) => {
      const next = !prev;
      if (!next) {
        setResearchTreeOpen(false);
      }
      try {
        window.localStorage.setItem('dawn_empires_exp_tech_tree', String(next));
      } catch {
        // ignore storage restrictions
      }
      return next;
    });
  }, []);

  const achievementsRef = useRef<AchievementsStore>(achievements);
  achievementsRef.current = achievements;

  const playerTechCount = gameState
    ? gameState.nations[gameState.playerNationId]?.completedTechs.length ?? 0
    : 0;
  const totalShipCount = gameState ? (gameState.ships || []).length : 0;
  const statsCapturedCount = gameState?.stats.provincesCaptured ?? 0;

  useEffect(() => {
    const current = gameStateRef.current;
    if (!current) return;
    const { nextStore, newlyUnlocked } = evaluateCampaignAchievements(
      current,
      achievementsRef.current
    );
    if (newlyUnlocked.length > 0) {
      achievementsRef.current = nextStore;
      setAchievements(nextStore);
      saveAchievementsToStorage(nextStore);
      soundFx.milestone();
      setAchievementBanner(newlyUnlocked[0]);
    }
  }, [
    gameState?.screen,
    gameState?.day,
    gameState?.playerNationId,
    gameState?.puppetOf,
    gameState?.campaignFlags,
    gameState?.diplomacy,
    gameState?.nations,
    playerTechCount,
    totalShipCount,
    statsCapturedCount,
  ]);

  useEffect(() => {
    if (!achievementBanner) return;
    const timer = window.setTimeout(() => {
      setAchievementBanner(null);
    }, 7000);
    return () => window.clearTimeout(timer);
  }, [achievementBanner]);

  useEffect(() => {
    const unlockAudio = () => {
      soundFx.warmUp();
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, []);

  // WebSocket Multiplayer Client Subscription
  useEffect(() => {
    multiplayerClient.setHandlers({
      onStatusChange: (status) => {
        setMpStatus(status);
      },
      onWelcome: (clientId) => {
        setMpClientId(clientId);
      },
      onRoomUpdate: (room) => {
        setMpRoom(room);
        setMpError(null);
      },
      onStateSync: ({ room, gameState: syncedState }) => {
        const wasPlayingMp = Boolean(gameStateRef.current?.multiplayerMode);
        setMpRoom(room);
        setMpLobbyOpen(false);
        setMpError(null);
        setGameState(syncedState);
        if (!wasPlayingMp) {
          prevSoundRef.current = null;
          campaignRecordRef.current = null;
          setInGameMenuOpen(false);
          setInGameSettingsOpen(false);
          setLiveBattleProvinceId(null);
          setNavalPickState(null);
          setSelectedProvinceId(
            syncedState.nations[syncedState.playerNationId]?.capitalProvinceId || null
          );
          setSelectedDivisionIds([]);
          const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
          setActiveDrawerTab(isMobile ? null : 'focus');
        }
      },
      onRoomLeft: () => {
        setMpRoom(null);
        if (gameStateRef.current?.multiplayerMode) {
          setInGameMenuOpen(false);
          setInGameSettingsOpen(false);
          setResearchTreeOpen(false);
          setFocusTreeOpen(false);
          setBattleLogOpen(false);
          setLiveBattleProvinceId(null);
          setNavalPickState(null);
          setGameState(null);
          setActiveDrawerTab(null);
          setSelectedProvinceId(null);
          setSelectedDivisionIds([]);
          setFrontView('HOME');
        }
      },
      onKicked: (message) => {
        setMpRoom(null);
        setMpError(message);
        if (gameStateRef.current?.multiplayerMode) {
          setInGameMenuOpen(false);
          setInGameSettingsOpen(false);
          setResearchTreeOpen(false);
          setFocusTreeOpen(false);
          setBattleLogOpen(false);
          setLiveBattleProvinceId(null);
          setNavalPickState(null);
          setGameState(null);
          setActiveDrawerTab(null);
          setSelectedProvinceId(null);
          setSelectedDivisionIds([]);
          setFrontView('HOME');
          setMpLobbyOpen(true);
        }
      },
      onError: (_code, message) => {
        setMpError(message);
      },
    });
    return () => {
      multiplayerClient.setHandlers({});
    };
  }, []);

  // Silent real-time server presence reporting for live player count telemetry
  useEffect(() => {
    const device: 'mobile' | 'desktop' =
      typeof window !== 'undefined' &&
      (window.innerWidth < 768 || Boolean(window.matchMedia?.('(pointer: coarse)').matches))
        ? 'mobile'
        : 'desktop';

    let mode:
      | 'home'
      | 'nation_select'
      | 'multiplayer_lobby'
      | 'singleplayer'
      | 'multiplayer_match' = 'home';
    let nationId: NationId | null = null;

    if (gameState) {
      mode = gameState.multiplayerMode ? 'multiplayer_match' : 'singleplayer';
      nationId = gameState.playerNationId;
    } else if (mpLobbyOpen || mpRoom) {
      mode = 'multiplayer_lobby';
      const me = mpRoom?.players.find((p) => p.id === mpClientId);
      nationId = me?.nationId || null;
    } else if (frontView === 'NATION_SELECT') {
      mode = 'nation_select';
      nationId = menuNationId;
    }

    multiplayerClient.reportPresence(mode, nationId, device);
  }, [
    frontView,
    mpLobbyOpen,
    mpRoom,
    mpClientId,
    menuNationId,
    gameState?.multiplayerMode,
    gameState?.playerNationId,
  ]);

  const prevSoundRef = useRef<{
    day: number;
    captured: number;
    lost: number;
    completedFocuses: number;
    completedTechs: number;
    playerBattleIds: Set<string>;
    screen: GameState['screen'];
    hasPuppetOffer: boolean;
    hasSubjugationOffer: boolean;
    hasDiplomaticOffer: boolean;
    hasMiniEvent: boolean;
    topAlertId: string | null;
  } | null>(null);

  // Record per-player wins, losses, and puppet treaties
  useEffect(() => {
    if (!gameState || !campaignRecordRef.current) return;
    const tracker = campaignRecordRef.current;

    if (tracker.prevPuppetOf === null && gameState.puppetOf !== null) {
      tracker.prevPuppetOf = gameState.puppetOf;
      setRecordsStore((prev) =>
        recordPlayerCampaignEvent(prev, tracker.playerId, tracker.nationId, 'puppet')
      );
    } else if (tracker.prevPuppetOf !== null && gameState.puppetOf === null) {
      tracker.prevPuppetOf = null;
    }

    if (!tracker.outcomeRecorded && (gameState.screen === 'VICTORY' || gameState.screen === 'DEFEAT')) {
      tracker.outcomeRecorded = true;
      const eventType = gameState.screen === 'VICTORY' ? 'win' : 'loss';
      setRecordsStore((prev) =>
        recordPlayerCampaignEvent(prev, tracker.playerId, tracker.nationId, eventType)
      );
    }
  }, [gameState?.screen, gameState?.puppetOf]);

  // Automatic 5-Minute Campaign Auto-Save while a single-player campaign is active
  const isPlayingSinglePlayer = Boolean(
    gameState && gameState.screen === 'PLAYING' && !gameState.multiplayerMode
  );
  useEffect(() => {
    if (!isPlayingSinglePlayer) return;
    const timer = window.setInterval(() => {
      handleSaveCurrentCampaign('autosave');
    }, AUTOSAVE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [isPlayingSinglePlayer, handleSaveCurrentCampaign]);

  // Main Simulation Ticker (single-player only; server drives multiplayer ticks)
  useEffect(() => {
    if (
      !gameState ||
      gameState.multiplayerMode ||
      gameState.paused ||
      gameState.screen !== 'PLAYING' ||
      inGameMenuOpen ||
      inGameSettingsOpen
    ) {
      return;
    }

    const tickMs = gameState.speed === 4 ? 260 : gameState.speed === 2 ? 580 : 1150;
    const timer = window.setInterval(() => {
      setGameState((prev) => {
        if (!prev || prev.multiplayerMode || prev.paused || prev.screen !== 'PLAYING') return prev;
        return advanceDay(prev).state;
      });
    }, tickMs);

    return () => window.clearInterval(timer);
  }, [
    gameState?.multiplayerMode,
    gameState?.paused,
    gameState?.speed,
    gameState?.screen,
    inGameMenuOpen,
    inGameSettingsOpen,
  ]);

  // Trigger tactical sound FX outside state updaters
  useEffect(() => {
    if (!gameState) {
      prevSoundRef.current = null;
      return;
    }

    const pId = gameState.playerNationId;
    const playerNation = gameState.nations[pId];
    const currentPlayerBattleIds = new Set(
      gameState.battles
        .filter((b) => b.attackerNationId === pId || b.defenderNationId === pId)
        .map((b) => b.id)
    );
    const relevantAlerts = gameState.attackAlerts.filter((a) => {
      if (a.kind === 'puppet_rebellion') {
        return a.overlordNationId === pId;
      }
      return !a.targetNationId || a.targetNationId === pId;
    });
    const currentTopAlert = relevantAlerts[0] || null;
    const currentTopAlertId = currentTopAlert?.id || null;
    const prev = prevSoundRef.current;

    if (prev && gameState.day >= prev.day) {
      if (prev.screen === 'PLAYING' && gameState.screen === 'DEFEAT') {
        soundFx.defeatToll();
      } else if (prev.screen === 'PLAYING' && gameState.screen === 'VICTORY') {
        soundFx.victoryFanfare();
      } else if (!prev.hasPuppetOffer && gameState.puppetOffer !== null) {
        soundFx.warDeclared();
      } else if (!prev.hasSubjugationOffer && gameState.subjugationOffer !== null) {
        soundFx.milestone();
      } else if (!prev.hasDiplomaticOffer && gameState.diplomaticOffer !== null) {
        soundFx.milestone();
      } else if (!prev.hasMiniEvent && gameState.activeMiniEvent !== null) {
        soundFx.milestone();
      } else if (currentTopAlertId && currentTopAlertId !== prev.topAlertId) {
        if (currentTopAlert?.kind === 'war_declared' || currentTopAlert?.kind === 'puppet_rebellion') {
          soundFx.warDeclared();
        } else {
          soundFx.alertSiren();
        }
      } else if (gameState.stats.provincesLost > prev.lost) {
        soundFx.provinceLost();
      } else if (gameState.stats.provincesCaptured > prev.captured) {
        soundFx.capture();
      } else if (
        playerNation.completedFocuses.length > prev.completedFocuses ||
        playerNation.completedTechs.length > prev.completedTechs
      ) {
        soundFx.milestone();
      } else {
        const hasNewPlayerBattle = Array.from(currentPlayerBattleIds).some(
          (id) => !prev.playerBattleIds.has(id)
        );
        if (hasNewPlayerBattle) {
          soundFx.battleStart();
        }
      }
    }

    prevSoundRef.current = {
      day: gameState.day,
      captured: gameState.stats.provincesCaptured,
      lost: gameState.stats.provincesLost,
      completedFocuses: playerNation.completedFocuses.length,
      completedTechs: playerNation.completedTechs.length,
      playerBattleIds: currentPlayerBattleIds,
      screen: gameState.screen,
      hasPuppetOffer: gameState.puppetOffer !== null,
      hasSubjugationOffer: Boolean(gameState.subjugationOffer),
      hasDiplomaticOffer: gameState.diplomaticOffer !== null,
      hasMiniEvent: gameState.activeMiniEvent !== null,
      topAlertId: currentTopAlertId,
    };
  }, [
    gameState?.day,
    gameState?.screen,
    gameState?.puppetOffer,
    gameState?.subjugationOffer,
    gameState?.diplomaticOffer,
    gameState?.activeMiniEvent,
    gameState?.attackAlerts,
    gameState?.stats.provincesCaptured,
    gameState?.stats.provincesLost,
    gameState?.battles,
    gameState?.nations,
    gameState?.playerNationId,
  ]);

  const selectedDivisionIdsRef = useRef(selectedDivisionIds);
  selectedDivisionIdsRef.current = selectedDivisionIds;

  useEffect(() => {
    if (!gameState || !selectedProvinceId || selectedDivisionIds.length === 0) return;
    const liveIds = new Set(
      gameState.divisions
        .filter(
          (d) => d.provinceId === selectedProvinceId && d.ownerId === gameState.playerNationId
        )
        .map((d) => d.id)
    );
    const filtered = selectedDivisionIds.filter((id) => liveIds.has(id));
    if (filtered.length !== selectedDivisionIds.length) {
      setSelectedDivisionIds(filtered);
    }
  }, [gameState, selectedProvinceId, selectedDivisionIds]);

  const handleChangeTab = useCallback((tab: DrawerTab) => {
    setActiveDrawerTab(tab);
    if (tab !== 'fleet') {
      setNavalPickState(null);
    }
    if ((tab === 'fleet' || tab === 'diplomacy') && !gameStateRef.current?.multiplayerMode) {
      const step = tab === 'fleet' ? 'checkedFleet' : 'checkedDiplomacy';
      setGameState((prev) => (prev ? markOnboardingStep(prev, step) : prev));
    }
    if (tab && typeof window !== 'undefined' && window.innerWidth < 768) {
      setSelectedProvinceId(null);
      setSelectedDivisionIds([]);
    }
  }, []);

  const handleSelectProvince = useCallback((provinceId: string) => {
    setSelectedProvinceId(provinceId);
    setSelectedDivisionIds([]);
    const hasActiveBattle = Boolean(
      gameStateRef.current?.battles.some((b) => b.provinceId === provinceId)
    );
    setLiveBattleProvinceId(hasActiveBattle ? provinceId : null);
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setActiveDrawerTab(null);
    }
  }, []);

  const handleOrderMove = useCallback((fromProvinceId: string, toProvinceId: string) => {
    const chosen = selectedDivisionIdsRef.current;
    if (gameStateRef.current?.multiplayerMode) {
      multiplayerClient.sendAction({
        kind: 'order_move',
        fromProvinceId,
        toProvinceId,
        divisionIds: chosen,
      });
      return;
    }
    setGameState((prev) =>
      prev ? orderDivisionsMove(prev, fromProvinceId, toProvinceId, chosen, prev.playerNationId) : prev
    );
  }, []);

  const handleReinforceBattle = useCallback((fromProvinceId: string, toProvinceId: string) => {
    if (gameStateRef.current?.multiplayerMode) {
      multiplayerClient.sendAction({
        kind: 'order_move',
        fromProvinceId,
        toProvinceId,
        divisionIds: [],
      });
      return;
    }
    setGameState((prev) =>
      prev ? orderDivisionsMove(prev, fromProvinceId, toProvinceId, [], prev.playerNationId) : prev
    );
  }, []);

  const handleTogglePause = useCallback(() => {
    if (
      devModalOpen ||
      inGameMenuOpen ||
      inGameSettingsOpen ||
      shortcutsOpen ||
      battleLogOpen ||
      liveBattleProvinceId
    ) {
      return;
    }
    const current = gameStateRef.current;
    if (
      !current ||
      current.screen !== 'PLAYING' ||
      current.puppetOffer ||
      current.subjugationOffer ||
      current.diplomaticOffer ||
      current.activeMiniEvent
    ) {
      return;
    }
    if (current.multiplayerMode) {
      multiplayerClient.sendAction({ kind: 'toggle_pause' });
      return;
    }
    setGameState((prev) =>
      prev &&
      prev.screen === 'PLAYING' &&
      !prev.puppetOffer &&
      !prev.subjugationOffer &&
      !prev.diplomaticOffer &&
      !prev.activeMiniEvent
        ? { ...prev, paused: !prev.paused }
        : prev
    );
  }, [
    devModalOpen,
    inGameMenuOpen,
    inGameSettingsOpen,
    shortcutsOpen,
    battleLogOpen,
    liveBattleProvinceId,
  ]);

  const handleSetSpeed = useCallback((speed: 1 | 2 | 4) => {
    if (gameStateRef.current?.multiplayerMode) {
      multiplayerClient.sendAction({ kind: 'set_speed', speed });
      return;
    }
    setGameState((prev) => (prev && prev.screen === 'PLAYING' ? { ...prev, speed } : prev));
  }, []);

  const handleToggleAutoFrontline = useCallback(() => {
    if (gameStateRef.current?.multiplayerMode) {
      multiplayerClient.sendAction({ kind: 'toggle_auto_frontline' });
      return;
    }
    setGameState((prev) => (prev ? { ...prev, autoFrontline: !prev.autoFrontline } : prev));
  }, []);

  // Keyboard Shortcuts (front-end Escape + hidden dev shortcut + in-game command bindings)
  useEffect(() => {
    if (!gameState) {
      const onFrontKeyDown = (e: KeyboardEvent) => {
        if ((e.ctrlKey || e.altKey) && e.shiftKey && e.code === 'KeyD') {
          e.preventDefault();
          soundFx.click();
          setDevModalOpen((cur) => !cur);
          return;
        }
        if (e.key !== 'Escape') return;
        if (devModalOpen) {
          soundFx.click();
          setDevModalOpen(false);
        } else if (mpLobbyOpen && !mpRoom) {
          soundFx.click();
          setMpLobbyOpen(false);
          setMpError(null);
        }
      };
      window.addEventListener('keydown', onFrontKeyDown);
      return () => window.removeEventListener('keydown', onFrontKeyDown);
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.altKey) && e.shiftKey && e.code === 'KeyD') {
        e.preventDefault();
        soundFx.click();
        setDevModalOpen((cur) => !cur);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }

      if (e.key === 'Escape') {
        soundFx.click();
        if (devModalOpen) {
          setDevModalOpen(false);
        } else if (liveBattleProvinceId) {
          setLiveBattleProvinceId(null);
        } else if (focusTreeOpen) {
          setFocusTreeOpen(false);
        } else if (researchTreeOpen) {
          setResearchTreeOpen(false);
        } else if (battleLogOpen) {
          setBattleLogOpen(false);
        } else if (shortcutsOpen) {
          setShortcutsOpen(false);
        } else if (inGameSettingsOpen) {
          setInGameSettingsOpen(false);
        } else if (inGameMenuOpen) {
          setInGameMenuOpen(false);
        } else if (navalPickState) {
          setNavalPickState(null);
        } else if (activeDrawerTab) {
          setActiveDrawerTab(null);
        } else if (selectedProvinceId) {
          setSelectedProvinceId(null);
          setSelectedDivisionIds([]);
        } else if (
          gameState.screen === 'PLAYING' &&
          !gameState.puppetOffer &&
          !gameState.subjugationOffer &&
          !gameState.diplomaticOffer &&
          !gameState.activeMiniEvent
        ) {
          setInGameMenuOpen(true);
        }
        return;
      }

      if (e.code === 'KeyK' || e.key === '?') {
        e.preventDefault();
        soundFx.click();
        setShortcutsOpen((cur) => !cur);
        return;
      }

      if (e.code === 'KeyL') {
        e.preventDefault();
        soundFx.click();
        setBattleLogOpen((cur) => !cur);
        return;
      }

      // Skip gameplay shortcuts when a modal or blocking dialog is open
      if (
        devModalOpen ||
        liveBattleProvinceId ||
        focusTreeOpen ||
        researchTreeOpen ||
        battleLogOpen ||
        shortcutsOpen ||
        inGameMenuOpen ||
        inGameSettingsOpen ||
        gameState.screen !== 'PLAYING' ||
        gameState.puppetOffer ||
        gameState.subjugationOffer ||
        gameState.diplomaticOffer ||
        gameState.activeMiniEvent
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        soundFx.click();
        handleTogglePause();
      } else if (e.code === 'Digit1' || e.key === '1') {
        soundFx.click();
        handleSetSpeed(1);
      } else if (e.code === 'Digit2' || e.key === '2') {
        soundFx.click();
        handleSetSpeed(2);
      } else if (e.code === 'Digit3' || e.key === '3') {
        soundFx.click();
        handleSetSpeed(4);
      } else if (e.code === 'KeyQ') {
        soundFx.click();
        handleChangeTab(activeDrawerTab === 'cabinet' ? null : 'cabinet');
      } else if (e.code === 'KeyB') {
        soundFx.click();
        handleChangeTab(activeDrawerTab === 'production' ? null : 'production');
      } else if (e.code === 'KeyN') {
        soundFx.click();
        handleChangeTab(activeDrawerTab === 'fleet' ? null : 'fleet');
      } else if (e.code === 'KeyF') {
        soundFx.click();
        handleChangeTab(activeDrawerTab === 'focus' ? null : 'focus');
      } else if (e.code === 'KeyT') {
        soundFx.click();
        handleChangeTab(activeDrawerTab === 'research' ? null : 'research');
      } else if (e.code === 'KeyP') {
        soundFx.click();
        handleChangeTab(activeDrawerTab === 'diplomacy' ? null : 'diplomacy');
      } else if (e.code === 'KeyM') {
        soundFx.click();
        setMapMode((cur) =>
          cur === 'political' ? 'terrain' : cur === 'terrain' ? 'supply' : 'political'
        );
      } else if (e.code === 'KeyC') {
        const capId = gameState.nations[gameState.playerNationId]?.capitalProvinceId;
        if (capId) {
          soundFx.click();
          setFocusProvinceRequest({ provinceId: capId, nonce: Date.now() });
        }
      } else if (e.code === 'KeyG') {
        soundFx.click();
        handleToggleAutoFrontline();
      } else if (e.code === 'KeyH') {
        if (selectedProvinceId) {
          const hasMoving = gameState.divisions.some(
            (d) =>
              d.provinceId === selectedProvinceId &&
              d.ownerId === gameState.playerNationId &&
              Boolean(d.moveOrder)
          );
          if (hasMoving) {
            soundFx.click();
            if (gameState.multiplayerMode) {
              multiplayerClient.sendAction({
                kind: 'halt_divisions',
                provinceId: selectedProvinceId,
              });
            } else {
              setGameState((prev) =>
                prev ? haltProvinceDivisions(prev, selectedProvinceId, prev.playerNationId) : prev
              );
            }
          }
        }
      } else if (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd') {
        setZoomCommandRequest({ action: 'in', nonce: Date.now() });
      } else if (e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract') {
        setZoomCommandRequest({ action: 'out', nonce: Date.now() });
      } else if (e.code === 'Digit0' || e.code === 'Numpad0' || e.key === '0') {
        setZoomCommandRequest({ action: 'reset', nonce: Date.now() });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    gameState,
    devModalOpen,
    mpLobbyOpen,
    mpRoom,
    navalPickState,
    activeDrawerTab,
    selectedProvinceId,
    inGameMenuOpen,
    inGameSettingsOpen,
    shortcutsOpen,
    battleLogOpen,
    liveBattleProvinceId,
    researchTreeOpen,
    focusTreeOpen,
    handleTogglePause,
    handleSetSpeed,
    handleChangeTab,
    handleToggleAutoFrontline,
  ]);

  const handleJumpToFront = useCallback((provinceId: string | null, shouldPause: boolean) => {
    setActiveDrawerTab(null);
    if (shouldPause && !gameStateRef.current?.multiplayerMode) {
      setGameState((prev) =>
        prev && prev.screen === 'PLAYING' ? { ...prev, paused: true } : prev
      );
    }
    if (provinceId) {
      setSelectedProvinceId(provinceId);
      setSelectedDivisionIds([]);
      setFocusProvinceRequest({ provinceId, nonce: Date.now() });
      const hasActiveBattle = Boolean(
        gameStateRef.current?.battles.some((b) => b.provinceId === provinceId)
      );
      if (hasActiveBattle) {
        setLiveBattleProvinceId(provinceId);
      }
    }
  }, []);

  const handleJumpToDefense = useCallback(
    (provinceId: string) => {
      handleJumpToFront(provinceId, false);
    },
    [handleJumpToFront]
  );

  const handleDismissAttackAlert = useCallback((alertId: string) => {
    if (gameStateRef.current?.multiplayerMode) {
      multiplayerClient.sendAction({ kind: 'dismiss_alert', alertId });
    }
    setGameState((prev) => (prev ? dismissAttackAlert(prev, alertId) : prev));
  }, []);

  const activePlayerName =
    recordsStore.players.find((p) => p.id === recordsStore.activePlayerId)?.name || 'Commander';

  if (!gameState) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="min-h-screen w-full bg-[#0A111C]">
          <AnimatePresence mode="wait">
            {frontView === 'HOME' ? (
              <motion.div
                key="home"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              >
                <HomeScreen
                  lang={lang}
                  muted={muted}
                  sfxVolume={sfxVolume}
                  musicVolume={musicVolume}
                  learningEnabled={learningEnabled}
                  experimentalResearchTree={experimentalResearchTree}
                  achievements={achievements}
                  saveLibrary={saveLibrary}
                  onChangeLang={setLang}
                  onToggleMute={handleToggleMute}
                  onChangeSfxVolume={handleChangeSfxVolume}
                  onChangeMusicVolume={handleChangeMusicVolume}
                  onToggleLearning={handleToggleLearning}
                  onToggleExperimentalResearchTree={handleToggleExperimentalResearchTree}
                  onEnterCountrySelect={() => setFrontView('NATION_SELECT')}
                  onOpenMultiplayer={() => {
                    setMpError(null);
                    setMpLobbyOpen(true);
                  }}
                  onContinueSave={handleContinueSave}
                  onDownloadSave={handleDownloadSave}
                  onDownloadBatchSaves={handleDownloadBatchSaves}
                  onImportSaveFiles={handleImportSaveFiles}
                  onDeleteSave={handleDeleteSave}
                  onOpenDevMenu={isDevAuthed ? () => setDevModalOpen(true) : undefined}
                  onSecretDevTrigger={() => setDevModalOpen(true)}
                />
              </motion.div>
            ) : (
              <motion.div
                key="nation_select"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 12 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              >
                <TitleMenu
                  lang={lang}
                  muted={muted}
                  sfxVolume={sfxVolume}
                  musicVolume={musicVolume}
                  learningEnabled={learningEnabled}
                  experimentalResearchTree={experimentalResearchTree}
                  selectedNationId={menuNationId}
                  onSelectNation={setMenuNationId}
                  difficulty={menuDifficulty}
                  onSelectDifficulty={setMenuDifficulty}
                  recordsStore={recordsStore}
                  onSelectPlayer={handleSelectPlayer}
                  onCreatePlayer={handleCreatePlayer}
                  onDeletePlayer={handleDeletePlayer}
                  onChangeLang={setLang}
                  onToggleMute={handleToggleMute}
                  onChangeSfxVolume={handleChangeSfxVolume}
                  onChangeMusicVolume={handleChangeMusicVolume}
                  onToggleLearning={handleToggleLearning}
                  onToggleExperimentalResearchTree={handleToggleExperimentalResearchTree}
                  onStartCampaign={handleStartCampaign}
                  onBackToHome={() => setFrontView('HOME')}
                  onOpenDevMenu={isDevAuthed ? () => setDevModalOpen(true) : undefined}
                  onSecretDevTrigger={() => setDevModalOpen(true)}
                />
              </motion.div>
            )}
          </AnimatePresence>

          <MultiplayerLobbyModal
            open={mpLobbyOpen}
            lang={lang}
            defaultPlayerName={activePlayerName}
            initialRoomCode={initialRoomCode}
            connectionStatus={mpStatus}
            clientId={mpClientId}
            room={mpRoom}
            errorMsg={mpError}
            onCreateRoom={(name) => {
              setMpError(null);
              void multiplayerClient.createRoom(name).catch(() => {
                setMpError(UI_TEXT[lang].connectionErrorLabel);
              });
            }}
            onJoinRoom={(code, name) => {
              setMpError(null);
              void multiplayerClient.joinRoom(code, name).catch(() => {
                setMpError(UI_TEXT[lang].connectionErrorLabel);
              });
            }}
            onClaimNation={(nid) => {
              void multiplayerClient.claimNation(nid).catch(() => {
                setMpError(UI_TEXT[lang].connectionErrorLabel);
              });
            }}
            onSetDifficulty={(diff) => {
              void multiplayerClient.setDifficulty(diff).catch(() => {
                setMpError(UI_TEXT[lang].connectionErrorLabel);
              });
            }}
            onKickPlayer={(targetId) => {
              void multiplayerClient.kickPlayer(targetId).catch(() => {
                setMpError(UI_TEXT[lang].connectionErrorLabel);
              });
            }}
            onStartMatch={() => {
              void multiplayerClient.startGame().catch(() => {
                setMpError(UI_TEXT[lang].connectionErrorLabel);
              });
            }}
            onLeaveRoom={() => {
              multiplayerClient.leaveRoom();
              setMpRoom(null);
              setMpError(null);
            }}
            onClose={() => {
              setMpLobbyOpen(false);
              setMpError(null);
            }}
          />

          <DeveloperModal
            open={devModalOpen}
            lang={lang}
            onAuthChange={setIsDevAuthed}
            onClose={() => setDevModalOpen(false)}
          />

          <OfflineIndicator lang={lang} />
        </div>
      </MotionConfig>
    );
  }

  const isMultiplayerSession = Boolean(gameState.multiplayerMode && mpRoom);

  const handleToggleDivision = (divisionId: string) => {
    if (!selectedProvinceId) return;
    const provDivs = gameState.divisions
      .filter((d) => d.provinceId === selectedProvinceId && d.ownerId === gameState.playerNationId)
      .map((d) => d.id);

    setSelectedDivisionIds((prev) => {
      const current = prev.length === 0 ? provDivs : prev;
      if (current.includes(divisionId)) {
        const next = current.filter((id) => id !== divisionId);
        return next.length === 0 ? prev : next;
      }
      return [...current, divisionId];
    });
  };

  const handleQueueUnit = (unitType: UnitType, provinceId: string) => {
    if (gameState.multiplayerMode) {
      multiplayerClient.sendAction({ kind: 'queue_unit', unitType, provinceId });
      return;
    }
    setGameState((prev) =>
      prev ? queueUnitProduction(prev, prev.playerNationId, unitType, provinceId) : prev
    );
  };

  const handleQueueShip = (shipType: ShipType, provinceId: string) => {
    if (gameState.multiplayerMode) {
      multiplayerClient.sendAction({ kind: 'queue_ship', shipType, provinceId });
      return;
    }
    setGameState((prev) =>
      prev ? queueShipProduction(prev, prev.playerNationId, shipType, provinceId) : prev
    );
  };

  const handleUpgradeFleet = (upgradeKind: FleetUpgradeKind) => {
    if (gameState.multiplayerMode) {
      multiplayerClient.sendAction({ kind: 'upgrade_fleet', upgradeKind });
      return;
    }
    setGameState((prev) =>
      prev ? upgradeNationFleet(prev, prev.playerNationId, upgradeKind) : prev
    );
  };

  const handleRedeployFleet = (
    fromProvinceId: string,
    toProvinceId: string,
    shipIds?: string[]
  ) => {
    if (gameState.multiplayerMode) {
      multiplayerClient.sendAction({
        kind: 'redeploy_fleet',
        fromProvinceId,
        toProvinceId,
        shipIds,
      });
      return;
    }
    setGameState((prev) =>
      prev ? redeployFleetShips(prev, prev.playerNationId, fromProvinceId, toProvinceId, shipIds) : prev
    );
  };

  const handleLaunchNavalTransport = (
    fromProvinceId: string,
    toProvinceId: string,
    divisionIds?: string[]
  ) => {
    setNavalPickState(null);
    if (gameState.multiplayerMode) {
      multiplayerClient.sendAction({
        kind: 'naval_transport',
        fromProvinceId,
        toProvinceId,
        divisionIds,
      });
      return;
    }
    setGameState((prev) =>
      prev
        ? launchNavalTransport(prev, prev.playerNationId, fromProvinceId, toProvinceId, divisionIds)
        : prev
    );
  };

  const handleBuildStructure = (
    kind: 'factory' | 'fort' | 'supply_hub' | 'radar',
    provinceId: string
  ) => {
    if (gameState.multiplayerMode) {
      multiplayerClient.sendAction({
        kind: 'build_structure',
        structureKind: kind,
        provinceId,
      });
      return;
    }
    setGameState((prev) =>
      prev ? buildProvinceStructure(prev, prev.playerNationId, kind, provinceId) : prev
    );
  };

  const handleCancelOrder = (orderId: string) => {
    if (gameState.multiplayerMode) {
      multiplayerClient.sendAction({ kind: 'cancel_order', orderId });
      return;
    }
    setGameState((prev) =>
      prev ? cancelProductionOrder(prev, prev.playerNationId, orderId) : prev
    );
  };

  const handleStartFocus = (focusId: string) => {
    if (gameState.multiplayerMode) {
      multiplayerClient.sendAction({ kind: 'start_focus', focusId });
      return;
    }
    setGameState((prev) => (prev ? startFocus(prev, prev.playerNationId, focusId) : prev));
  };

  const handleRushFocus = () => {
    if (gameState.multiplayerMode) {
      multiplayerClient.sendAction({ kind: 'rush_focus' });
      return;
    }
    setGameState((prev) => (prev ? rushFocus(prev, prev.playerNationId) : prev));
  };

  const handleStartResearch = (techId: string) => {
    if (gameState.multiplayerMode) {
      multiplayerClient.sendAction({ kind: 'start_research', techId });
      return;
    }
    setGameState((prev) => (prev ? startResearch(prev, prev.playerNationId, techId) : prev));
  };

  const handleQueueResearch = (techId: string) => {
    if (gameState.multiplayerMode) {
      multiplayerClient.sendAction({ kind: 'queue_research', techId });
      return;
    }
    setGameState((prev) => (prev ? queueResearch(prev, prev.playerNationId, techId) : prev));
  };

  const handleUnqueueResearch = (techId: string) => {
    if (gameState.multiplayerMode) {
      multiplayerClient.sendAction({ kind: 'unqueue_research', techId });
      return;
    }
    setGameState((prev) => (prev ? unqueueResearch(prev, prev.playerNationId, techId) : prev));
  };

  const handleBoostResearch = (techId: string) => {
    if (gameState.multiplayerMode) {
      multiplayerClient.sendAction({ kind: 'boost_research', techId });
      return;
    }
    setGameState((prev) => (prev ? boostResearch(prev, prev.playerNationId, techId) : prev));
  };

  const handleDiplomacy = (targetId: NationId, action: DiplomacyAction) => {
    if (gameState.multiplayerMode) {
      multiplayerClient.sendAction({ kind: 'diplomacy', targetId, action });
      return;
    }
    setGameState((prev) =>
      prev ? performDiplomacyAction(prev, prev.playerNationId, targetId, action) : prev
    );
  };

  const handleHaltDivisions = (pid: string) => {
    if (gameState.multiplayerMode) {
      multiplayerClient.sendAction({ kind: 'halt_divisions', provinceId: pid });
      return;
    }
    setGameState((prev) =>
      prev ? haltProvinceDivisions(prev, pid, prev.playerNationId) : prev
    );
  };

  const handleHaltAttack = (targetProvinceId: string) => {
    if (gameState.multiplayerMode) {
      multiplayerClient.sendAction({ kind: 'halt_attacking', targetProvinceId });
      return;
    }
    setGameState((prev) =>
      prev ? haltAttackingDivisions(prev, targetProvinceId, prev.playerNationId) : prev
    );
  };

  const handleAcceptDiplomaticOffer = () => {
    if (gameState.multiplayerMode) {
      multiplayerClient.sendAction({ kind: 'accept_offer' });
      return;
    }
    setGameState((prev) => (prev ? acceptDiplomaticOffer(prev) : prev));
  };

  const handleDeclineDiplomaticOffer = () => {
    if (gameState.multiplayerMode) {
      multiplayerClient.sendAction({ kind: 'decline_offer' });
      return;
    }
    setGameState((prev) => (prev ? declineDiplomaticOffer(prev) : prev));
  };

  const handleRallyProvince = (pid: string) => {
    if (gameState.multiplayerMode) {
      multiplayerClient.sendAction({ kind: 'rally_province', provinceId: pid });
      return;
    }
    setGameState((prev) =>
      prev ? rallyProvinceDivisions(prev, pid, prev.playerNationId) : prev
    );
  };

  const handleSupportBattle = (pid: string) => {
    if (gameState.multiplayerMode) {
      multiplayerClient.sendAction({ kind: 'support_battle', provinceId: pid });
      return;
    }
    setGameState((prev) =>
      prev ? supportActiveBattle(prev, pid, prev.playerNationId) : prev
    );
  };

  const handleExecuteDirective = (directiveId: CommandDirectiveId) => {
    if (gameState.multiplayerMode) {
      multiplayerClient.sendAction({ kind: 'command_decision', directiveId });
      return;
    }
    setGameState((prev) =>
      prev ? executeCommandDirective(prev, prev.playerNationId, directiveId) : prev
    );
  };

  const handleSetConscriptionLaw = (law: ConscriptionLaw) => {
    if (gameState.multiplayerMode) {
      multiplayerClient.sendAction({ kind: 'set_conscription_law', law });
      return;
    }
    setGameState((prev) =>
      prev ? setConscriptionLaw(prev, prev.playerNationId, law) : prev
    );
  };

  const handleSetEconomyLaw = (law: EconomyLaw) => {
    if (gameState.multiplayerMode) {
      multiplayerClient.sendAction({ kind: 'set_economy_law', law });
      return;
    }
    setGameState((prev) =>
      prev ? setEconomyLaw(prev, prev.playerNationId, law) : prev
    );
  };

  const handleSetBattlePosture = (posture: BattlePosture) => {
    if (gameState.multiplayerMode) {
      multiplayerClient.sendAction({ kind: 'set_battle_posture', posture });
      return;
    }
    setGameState((prev) =>
      prev ? setBattlePosture(prev, prev.playerNationId, posture) : prev
    );
  };

  return (
    <ErrorBoundary lang={lang} onReturnHome={handleExitToMainMenu}>
    <MotionConfig reducedMotion="user">
    <div className="flex h-dvh w-screen flex-col overflow-hidden bg-[#0B121D] text-slate-100">
      <TopCommandBar
        lang={lang}
        gameState={gameState}
        muted={muted}
        lastSavedAt={savedCampaign?.savedAt ?? null}
        multiplayerRoom={isMultiplayerSession ? mpRoom : null}
        mpStatus={mpStatus}
        onChangeLang={setLang}
        onToggleMute={handleToggleMute}
        onTogglePause={handleTogglePause}
        onSetSpeed={handleSetSpeed}
        onToggleAutoFrontline={handleToggleAutoFrontline}
        onJumpToDefense={handleJumpToDefense}
        onOpenCabinet={() => handleChangeTab(activeDrawerTab === 'cabinet' ? null : 'cabinet')}
        onOpenBattleLog={() => setBattleLogOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onOpenMenu={() => setInGameMenuOpen(true)}
      />

      <main className="relative flex-1 overflow-hidden">
        <StrategicMap
          lang={lang}
          learningEnabled={learningEnabled}
          gameState={gameState}
          mapMode={mapMode}
          onChangeMapMode={setMapMode}
          selectedProvinceId={selectedProvinceId}
          selectedDivisionIds={selectedDivisionIds}
          navalPickSourceId={navalPickState?.fromProvinceId || null}
          focusProvinceRequest={focusProvinceRequest}
          zoomCommandRequest={zoomCommandRequest}
          onSelectProvince={handleSelectProvince}
          onOrderMove={handleOrderMove}
          onPickNavalTarget={(toProvinceId) => {
            if (!navalPickState) return;
            handleLaunchNavalTransport(
              navalPickState.fromProvinceId,
              toProvinceId,
              navalPickState.divisionIds
            );
          }}
          onCancelNavalPick={() => setNavalPickState(null)}
        />

        <NewsTicker lang={lang} newsFeed={gameState.newsFeed} />

        <AttackAlertBanner
          lang={lang}
          gameState={gameState}
          onJumpToFront={handleJumpToFront}
          onDismiss={handleDismissAttackAlert}
        />

        <CommandDrawer
          lang={lang}
          gameState={gameState}
          activeTab={activeDrawerTab}
          selectedProvinceId={selectedProvinceId}
          navalPickSourceId={navalPickState?.fromProvinceId || null}
          onChangeTab={handleChangeTab}
          onSelectTargetProvince={(pid) => {
            setSelectedProvinceId(pid);
            setSelectedDivisionIds([]);
          }}
          onQueueUnit={handleQueueUnit}
          onQueueShip={handleQueueShip}
          onUpgradeFleet={handleUpgradeFleet}
          onRedeployFleet={handleRedeployFleet}
          onLaunchNavalTransport={handleLaunchNavalTransport}
          onStartPickNavalTarget={(fromProvinceId, divisionIds) => {
            setNavalPickState({ fromProvinceId, divisionIds });
            if (typeof window !== 'undefined' && window.innerWidth < 768) {
              setActiveDrawerTab(null);
            }
          }}
          onCancelPickNavalTarget={() => setNavalPickState(null)}
          onBuildStructure={handleBuildStructure}
          onExecuteDirective={handleExecuteDirective}
          onCancelOrder={handleCancelOrder}
          onStartFocus={handleStartFocus}
          onRushFocus={handleRushFocus}
          onOpenFocusTree={() => setFocusTreeOpen(true)}
          experimentalResearchTree={experimentalResearchTree}
          onOpenResearchTree={() => setResearchTreeOpen(true)}
          onStartResearch={handleStartResearch}
          onQueueResearch={handleQueueResearch}
          onUnqueueResearch={handleUnqueueResearch}
          onBoostResearch={handleBoostResearch}
          onDiplomacy={handleDiplomacy}
          onSetConscriptionLaw={handleSetConscriptionLaw}
          onSetEconomyLaw={handleSetEconomyLaw}
          onSetBattlePosture={handleSetBattlePosture}
        />

        <AnimatePresence>
          {selectedProvinceId && (
            <ProvinceInspector
              key={selectedProvinceId}
              lang={lang}
              gameState={gameState}
              provinceId={selectedProvinceId}
              selectedDivisionIds={selectedDivisionIds}
              drawerOpen={activeDrawerTab !== null}
              onToggleDivision={handleToggleDivision}
              onSelectAllDivisions={() => setSelectedDivisionIds([])}
              onHaltDivisions={handleHaltDivisions}
              onOpenFlotilla={(pid) => {
                setNavalPickState(null);
                setSelectedProvinceId(pid);
                setSelectedDivisionIds([]);
                handleChangeTab('fleet');
              }}
              onRallyProvince={handleRallyProvince}
              onSupportBattle={handleSupportBattle}
              onOpenBattleVisualizer={(pid) => setLiveBattleProvinceId(pid)}
              onClose={() => {
                setSelectedProvinceId(null);
                setSelectedDivisionIds([]);
              }}
            />
          )}
        </AnimatePresence>

        <FirstOrdersGuide
          lang={lang}
          learningEnabled={learningEnabled}
          gameState={gameState}
          onDismiss={() =>
            setGameState((prev) =>
              prev ? { ...prev, onboarding: { ...prev.onboarding, dismissed: true } } : prev
            )
          }
          onQuickOpenTab={handleChangeTab}
        />

        <MiniEventModal
          lang={lang}
          event={
            gameState.screen === 'PLAYING' &&
            !gameState.puppetOffer &&
            !gameState.subjugationOffer &&
            !gameState.diplomaticOffer
              ? gameState.activeMiniEvent
              : null
          }
          playerNation={gameState.nations[gameState.playerNationId]}
          onChoose={(optionId) => {
            if (gameState.multiplayerMode) {
              multiplayerClient.sendAction({ kind: 'resolve_mini_event', optionId });
              return;
            }
            setGameState((prev) => (prev ? resolveMiniEvent(prev, optionId) : prev));
          }}
        />

        <AnimatePresence>
          {gameState.screen === 'PLAYING' &&
            !gameState.puppetOffer &&
            gameState.subjugationOffer &&
            (() => {
              const t = UI_TEXT[lang];
              const offer = gameState.subjugationOffer;
              const target = gameState.nations[offer.targetNationId];
              const targetName =
                lang === 'ru' ? NATION_TEXT_RU[target.id]?.name || target.name : target.name;
              const prov = gameState.provinces[offer.capturedProvinceId];
              const provName = prov ? getProvinceName(prov.id, prov.name, lang) : '';
              const descTemplate =
                offer.source === 'last_province'
                  ? t.subjugationDescLastProv
                  : t.subjugationDescCapitulated;

              return (
                <motion.div
                  key={`subjugation-offer-${offer.targetNationId}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.16 }}
                  onPointerDown={(e) => e.stopPropagation()}
                  className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/88 md:bg-slate-950/70 p-4 md:backdrop-blur-[2px]"
                >
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9, y: 18 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.94, y: 10 }}
                    transition={{ type: 'spring', stiffness: 390, damping: 25, mass: 0.85 }}
                    className="w-full max-w-md overflow-hidden rounded-2xl border border-amber-500/50 bg-[#0F172A]/98 shadow-2xl"
                  >
                    <div className="h-1.5 w-full bg-gradient-to-r from-amber-500 via-emerald-400 to-sky-400" />
                    <div className="p-5">
                      <div className="flex items-start gap-3">
                        <motion.div
                          initial={{ scale: 0.65, rotate: -10 }}
                          animate={{ scale: 1, rotate: 0 }}
                          transition={{ type: 'spring', stiffness: 450, damping: 20, delay: 0.05 }}
                          className="shrink-0"
                        >
                          <NationFlagBadge
                            nationId={target.id}
                            flagCode={target.flagCode}
                            name={targetName}
                            color={target.color}
                            borderColor={target.borderColor}
                            sizeClass="h-11 w-11"
                            roundedClass="rounded-xl"
                            textClass="text-xs font-bold"
                          />
                        </motion.div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                            <Crown className="h-3.5 w-3.5 shrink-0" />
                            <span>{targetName}</span>
                          </div>
                          <h2 className="mt-0.5 font-display text-xl font-bold tracking-wide text-white">
                            {t.subjugationTitle.replace('{nation}', targetName)}
                          </h2>
                          <p className="mt-1 text-xs leading-relaxed text-slate-200">
                            {descTemplate
                              .replace('{nation}', targetName)
                              .replace('{province}', provName)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 space-y-2.5">
                        <motion.button
                          type="button"
                          whileHover={{ x: 2 }}
                          whileTap={{ scale: 0.985 }}
                          onClick={() => {
                            soundFx.order();
                            if (gameState.multiplayerMode) {
                              multiplayerClient.sendAction({
                                kind: 'resolve_subjugation',
                                choice: 'puppet',
                              });
                              return;
                            }
                            setGameState((prev) =>
                              prev ? resolveSubjugationOffer(prev, 'puppet') : prev
                            );
                          }}
                          className="flex w-full items-start gap-3 rounded-xl border border-amber-500/45 bg-amber-950/25 p-3.5 text-left transition-colors hover:border-amber-400 hover:bg-amber-950/40 cursor-pointer"
                        >
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/20 text-amber-300">
                            <Shield className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-amber-200">
                              {t.keepAsPuppetTitle}
                            </p>
                            <p className="mt-0.5 text-[11px] leading-snug text-slate-300">
                              {t.keepAsPuppetDesc
                                .replace('{nation}', targetName)
                                .replace('{province}', provName)}
                            </p>
                          </div>
                        </motion.button>

                        <motion.button
                          type="button"
                          whileHover={{ x: 2 }}
                          whileTap={{ scale: 0.985 }}
                          onClick={() => {
                            soundFx.capture();
                            if (gameState.multiplayerMode) {
                              multiplayerClient.sendAction({
                                kind: 'resolve_subjugation',
                                choice: 'annex',
                              });
                              return;
                            }
                            setGameState((prev) =>
                              prev ? resolveSubjugationOffer(prev, 'annex') : prev
                            );
                          }}
                          className="flex w-full items-start gap-3 rounded-xl border border-emerald-500/45 bg-emerald-950/25 p-3.5 text-left transition-colors hover:border-emerald-400 hover:bg-emerald-950/40 cursor-pointer"
                        >
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-300">
                            <Flag className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-emerald-200">
                              {t.annexCountryTitle}
                            </p>
                            <p className="mt-0.5 text-[11px] leading-snug text-slate-300">
                              {t.annexCountryDesc.replace('{nation}', targetName)}
                            </p>
                          </div>
                        </motion.button>
                      </div>
                    </div>
                  </motion.div>
                </motion.div>
              );
            })()}
        </AnimatePresence>

        <AnimatePresence>
          {gameState.screen === 'PLAYING' &&
            !gameState.puppetOffer &&
            !gameState.subjugationOffer &&
            gameState.diplomaticOffer &&
            (() => {
              const t = UI_TEXT[lang];
              const offer = gameState.diplomaticOffer;
              const proposer = gameState.nations[offer.fromNationId];
              const proposerName =
                lang === 'ru' ? NATION_TEXT_RU[proposer.id]?.name || proposer.name : proposer.name;
              const isAlliance = offer.kind === 'alliance';
              const relKey =
                proposer.id < gameState.playerNationId
                  ? `${proposer.id}|${gameState.playerNationId}`
                  : `${gameState.playerNationId}|${proposer.id}`;
              const opinion = gameState.diplomacy[relKey]?.opinion ?? 0;
              return (
                <motion.div
                  key={`diplomatic-offer-${offer.fromNationId}-${offer.kind}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.16 }}
                  onPointerDown={(e) => e.stopPropagation()}
                  className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/88 md:bg-slate-950/65 p-4 md:backdrop-blur-[2px]"
                >
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9, y: 18 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.94, y: 10 }}
                    transition={{ type: 'spring', stiffness: 390, damping: 25, mass: 0.85 }}
                    className="w-full max-w-md overflow-hidden rounded-2xl border border-sky-500/45 bg-[#0F172A]/95 shadow-2xl"
                  >
                    <div className="h-1.5 w-full bg-gradient-to-r from-sky-500 via-cyan-300 to-emerald-400" />
                    <div className="p-5">
                      <div className="flex items-start gap-3">
                        <motion.div
                          initial={{ scale: 0.65, rotate: -10 }}
                          animate={{ scale: 1, rotate: 0 }}
                          transition={{ type: 'spring', stiffness: 450, damping: 20, delay: 0.05 }}
                          className="shrink-0"
                        >
                          <NationFlagBadge
                            nationId={proposer.id}
                            flagCode={proposer.flagCode}
                            name={proposerName}
                            color={proposer.color}
                            borderColor={proposer.borderColor}
                            sizeClass="h-11 w-11"
                            roundedClass="rounded-xl"
                            textClass="text-xs font-bold"
                          />
                        </motion.div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                            <Handshake className="h-3.5 w-3.5 shrink-0" />
                            <span>{proposerName}</span>
                          </div>
                          <h2 className="mt-0.5 font-display text-xl font-bold tracking-wide text-slate-100">
                            {isAlliance ? t.diplomaticOfferAllianceTitle : t.diplomaticOfferNapTitle}
                          </h2>
                          <p className="mt-1 text-xs leading-relaxed text-slate-200">
                            {(isAlliance
                              ? t.diplomaticOfferAllianceDesc
                              : t.diplomaticOfferNapDesc
                            ).replace('{nation}', proposerName)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3.5 flex items-center justify-between rounded-lg border border-slate-700/80 bg-slate-900/80 px-3 py-2 text-xs text-slate-300">
                        <span>{t.opinion}</span>
                        <span
                          className={`font-mono-num font-semibold ${
                            opinion >= 20
                              ? 'text-emerald-300'
                              : opinion <= -20
                                ? 'text-rose-300'
                                : 'text-slate-200'
                          }`}
                        >
                          {opinion > 0 ? `+${opinion}` : opinion}
                        </span>
                      </div>

                      <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.97 }}
                          onClick={() => {
                            soundFx.click();
                            handleDeclineDiplomaticOffer();
                          }}
                          className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5 text-rose-400" />
                          {t.declineOfferBtn}
                        </motion.button>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.97 }}
                          onClick={() => {
                            soundFx.milestone();
                            handleAcceptDiplomaticOffer();
                          }}
                          className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-sky-500 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-sky-400 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                          {t.acceptOfferBtn}
                        </motion.button>
                      </div>
                    </div>
                  </motion.div>
                </motion.div>
              );
            })()}
        </AnimatePresence>

        <AnimatePresence>
          {gameState.screen === 'PLAYING' &&
            gameState.puppetOffer &&
            (() => {
              const t = UI_TEXT[lang];
              const overlord = gameState.nations[gameState.puppetOffer.overlordNationId];
              const overlordName =
                lang === 'ru' ? NATION_TEXT_RU[overlord.id]?.name || overlord.name : overlord.name;
              return (
                <motion.div
                  key={`puppet-offer-${overlord.id}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.16 }}
                  onPointerDown={(e) => e.stopPropagation()}
                  className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/88 md:bg-slate-950/65 p-4 md:backdrop-blur-[2px]"
                >
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9, y: 18 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.94, y: 10 }}
                    transition={{ type: 'spring', stiffness: 390, damping: 25, mass: 0.85 }}
                    className="w-full max-w-md overflow-hidden rounded-2xl border border-amber-500/45 bg-[#0F172A]/95 shadow-2xl"
                  >
                    <div className="h-1.5 w-full bg-gradient-to-r from-amber-500 via-orange-400 to-rose-500" />
                    <div className="p-5">
                      <div className="flex items-start gap-3">
                        <motion.div
                          initial={{ scale: 0.65, rotate: -10 }}
                          animate={{ scale: 1, rotate: 0 }}
                          transition={{ type: 'spring', stiffness: 450, damping: 20, delay: 0.05 }}
                          className="shrink-0"
                        >
                          <NationFlagBadge
                            nationId={overlord.id}
                            flagCode={overlord.flagCode}
                            name={overlordName}
                            color={overlord.color}
                            borderColor={overlord.borderColor}
                            sizeClass="h-11 w-11"
                            roundedClass="rounded-xl"
                            textClass="text-xs font-bold"
                          />
                        </motion.div>
                        <div className="min-w-0">
                          <h2 className="font-display text-xl font-bold tracking-wide text-amber-300">
                            {t.puppetOfferTitle}
                          </h2>
                          <p className="mt-1 text-xs leading-relaxed text-slate-200">
                            {t.puppetOfferDesc.replace('{nation}', overlordName)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3.5 rounded-lg border border-slate-700/80 bg-slate-900/80 px-3 py-2 text-xs text-slate-300">
                        <span className="font-semibold text-amber-200">
                          {t.puppetSpiritName.replace('{nation}', overlordName)}
                        </span>
                        <span className="mx-1.5 text-slate-600">·</span>
                        <span>{t.puppetSpiritSummary}</span>
                      </div>

                      <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.97 }}
                          onClick={() => {
                            soundFx.click();
                            if (gameState.multiplayerMode) {
                              multiplayerClient.sendAction({
                                kind: 'resolve_puppet_offer',
                                accept: false,
                              });
                              return;
                            }
                            setGameState((prev) => (prev ? dismissPuppetOffer(prev) : prev));
                          }}
                          className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Swords className="h-3.5 w-3.5 text-rose-400" />
                          {t.fightOnBtn}
                        </motion.button>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.97 }}
                          onClick={() => {
                            soundFx.order();
                            if (gameState.multiplayerMode) {
                              multiplayerClient.sendAction({
                                kind: 'resolve_puppet_offer',
                                accept: true,
                              });
                              return;
                            }
                            setGameState((prev) => (prev ? acceptPuppetOffer(prev) : prev));
                          }}
                          className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Shield className="h-3.5 w-3.5" />
                          {t.becomePuppetBtn.replace('{nation}', overlordName)}
                        </motion.button>
                      </div>
                    </div>
                  </motion.div>
                </motion.div>
              );
            })()}
        </AnimatePresence>

        <AchievementToast
          lang={lang}
          achievement={achievementBanner}
          unlockedCount={Object.keys(achievements).length}
          totalCount={ACHIEVEMENT_DEFINITIONS.length}
          onDismiss={() => setAchievementBanner(null)}
        />
      </main>

      <InGameMenuModal
        open={inGameMenuOpen}
        lang={lang}
        gameState={gameState}
        lastSavedAt={savedCampaign?.savedAt ?? null}
        isMultiplayer={isMultiplayerSession}
        onContinue={() => setInGameMenuOpen(false)}
        onSaveGame={() => handleSaveCurrentCampaign('manual')}
        onOpenSettings={() => {
          setInGameMenuOpen(false);
          setInGameSettingsOpen(true);
        }}
        onOpenShortcuts={() => {
          setInGameMenuOpen(false);
          setShortcutsOpen(true);
        }}
        onExitToMainMenu={handleExitToMainMenu}
      />

      <SettingsModal
        open={inGameSettingsOpen}
        lang={lang}
        muted={muted}
        sfxVolume={sfxVolume}
        musicVolume={musicVolume}
        learningEnabled={learningEnabled}
        experimentalResearchTree={experimentalResearchTree}
        onChangeLang={setLang}
        onToggleMute={handleToggleMute}
        onChangeSfxVolume={handleChangeSfxVolume}
        onChangeMusicVolume={handleChangeMusicVolume}
        onToggleLearning={handleToggleLearning}
        onToggleExperimentalResearchTree={handleToggleExperimentalResearchTree}
        onOpenDevMenu={isDevAuthed ? () => setDevModalOpen(true) : undefined}
        onSecretDevTrigger={() => setDevModalOpen(true)}
        onClose={() => setInGameSettingsOpen(false)}
      />

      <FocusTreeModal
        open={focusTreeOpen}
        gameState={gameState}
        lang={lang}
        onStartFocus={handleStartFocus}
        onRushFocus={handleRushFocus}
        onClose={() => setFocusTreeOpen(false)}
      />

      <ResearchTreeModal
        open={experimentalResearchTree && researchTreeOpen}
        gameState={gameState}
        lang={lang}
        onStartResearch={handleStartResearch}
        onQueueResearch={handleQueueResearch}
        onUnqueueResearch={handleUnqueueResearch}
        onBoostResearch={handleBoostResearch}
        onClose={() => setResearchTreeOpen(false)}
      />

      <ShortcutsModal
        open={shortcutsOpen}
        lang={lang}
        onClose={() => setShortcutsOpen(false)}
      />

      <EngagementLogModal
        open={battleLogOpen}
        lang={lang}
        gameState={gameState}
        onJumpToProvince={(pid) => handleJumpToFront(pid, false)}
        onClose={() => setBattleLogOpen(false)}
      />

      <LiveBattleModal
        open={liveBattleProvinceId !== null}
        lang={lang}
        gameState={gameState}
        provinceId={liveBattleProvinceId}
        onSelectBattleProvince={(pid) => {
          setSelectedProvinceId(pid);
          setSelectedDivisionIds([]);
          setLiveBattleProvinceId(pid);
          setFocusProvinceRequest({ provinceId: pid, nonce: Date.now() });
        }}
        onSupportBattle={handleSupportBattle}
        onRallyProvince={handleRallyProvince}
        onHaltAttack={handleHaltAttack}
        onReinforceBattle={handleReinforceBattle}
        onClose={() => setLiveBattleProvinceId(null)}
      />

      <EndGameModal
        lang={lang}
        gameState={gameState}
        isMultiplayer={isMultiplayerSession}
        onPlayAgain={handleStartCampaign}
        onReturnToMenu={handleReturnToCountrySelect}
      />

      <DeveloperModal
        open={devModalOpen}
        lang={lang}
        onAuthChange={setIsDevAuthed}
        onClose={() => setDevModalOpen(false)}
      />

      <OfflineIndicator lang={lang} />
    </div>
    </MotionConfig>
    </ErrorBoundary>
  );
}
