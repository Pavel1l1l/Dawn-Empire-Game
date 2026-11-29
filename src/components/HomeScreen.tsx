import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Anchor,
  Archive,
  CheckCircle2,
  CheckSquare,
  Clock,
  Compass,
  Crown,
  Download,
  Flame,
  FlaskConical,
  FolderOpen,
  Globe,
  Handshake,
  Languages,
  Lock,
  Play,
  Settings,
  Shield,
  Sparkles,
  Square,
  Trash2,
  Trophy,
  Upload,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { INITIAL_NATIONS } from '../data/gameData';
import { Language, NATION_TEXT_RU, UI_TEXT } from '../i18n/translations';
import {
  ACHIEVEMENT_DEFINITIONS,
  AchievementDefinition,
  AchievementsStore,
} from '../utils/achievements';
import { DawnEmpiresSaveData, formatSaveTimestamp } from '../utils/saveGame';
import { soundFx } from '../utils/soundFx';
import { NationFlagBadge } from './NationFlagBadge';
import { PWAInstallButton } from './PWAInstallButton';
import { SettingsModal } from './SettingsModal';

export type HomeTab = 'campaign' | 'saves' | 'achievements';

interface HomeScreenProps {
  lang: Language;
  muted: boolean;
  sfxVolume: number;
  musicVolume: number;
  learningEnabled: boolean;
  experimentalResearchTree: boolean;
  achievements: AchievementsStore;
  saveLibrary: DawnEmpiresSaveData[];
  onChangeLang: (lang: Language) => void;
  onToggleMute: () => void;
  onChangeSfxVolume: (val: number) => void;
  onChangeMusicVolume: (val: number) => void;
  onToggleLearning: () => void;
  onToggleExperimentalResearchTree: () => void;
  onEnterCountrySelect: () => void;
  onOpenMultiplayer: () => void;
  onContinueSave: (saveData: DawnEmpiresSaveData) => void;
  onDownloadSave: (saveData: DawnEmpiresSaveData) => void;
  onDownloadBatchSaves: (saveIds?: string[]) => void;
  onImportSaveFiles: (rawTexts: string[]) => number;
  onDeleteSave: (saveId: string) => void;
  onOpenDevMenu?: () => void;
  onSecretDevTrigger?: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  lang,
  muted,
  sfxVolume,
  musicVolume,
  learningEnabled,
  experimentalResearchTree,
  achievements,
  saveLibrary,
  onChangeLang,
  onToggleMute,
  onChangeSfxVolume,
  onChangeMusicVolume,
  onToggleLearning,
  onToggleExperimentalResearchTree,
  onEnterCountrySelect,
  onOpenMultiplayer,
  onContinueSave,
  onDownloadSave,
  onDownloadBatchSaves,
  onImportSaveFiles,
  onDeleteSave,
  onOpenDevMenu,
  onSecretDevTrigger,
}) => {
  const [activeTab, setActiveTab] = useState<HomeTab>('campaign');
  const unlockedCount = useMemo(
    () => ACHIEVEMENT_DEFINITIONS.filter((a) => Boolean(achievements[a.id])).length,
    [achievements]
  );

  const renderAchievementIcon = (
    icon: AchievementDefinition['icon'],
    unlocked: boolean
  ) => {
    const cls = `h-5 w-5 shrink-0 ${unlocked ? 'text-amber-300' : 'text-slate-400'}`;
    if (icon === 'zap') return <Zap className={cls} />;
    if (icon === 'shield') return <Shield className={cls} />;
    if (icon === 'crown') return <Crown className={cls} />;
    if (icon === 'handshake') return <Handshake className={cls} />;
    if (icon === 'anchor') return <Anchor className={cls} />;
    if (icon === 'flask') return <FlaskConical className={cls} />;
    return <Flame className={cls} />;
  };
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [selectedSaveIds, setSelectedSaveIds] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const secretTapRef = useRef<{ count: number; lastAt: number }>({ count: 0, lastAt: 0 });
  const t = UI_TEXT[lang];

  const validSelectedIds = useMemo(() => {
    const existingSet = new Set(saveLibrary.map((s) => s.id));
    return selectedSaveIds.filter((id) => existingSet.has(id));
  }, [saveLibrary, selectedSaveIds]);

  const toggleSaveSelection = (id: string) => {
    setSelectedSaveIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleFilesProcess = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    try {
      const texts = await Promise.all(Array.from(files).map((f) => f.text()));
      const importedCount = onImportSaveFiles(texts);
      if (importedCount > 0) {
        soundFx.milestone();
        setFeedback({
          kind: 'success',
          text: t.saveUploadSuccess.replace('{count}', String(importedCount)),
        });
      } else {
        setFeedback({ kind: 'error', text: t.saveLoadError });
      }
    } catch {
      setFeedback({ kind: 'error', text: t.saveLoadError });
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    await handleFilesProcess(files);
    e.target.value = '';
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    await handleFilesProcess(e.dataTransfer.files);
  };

  const getSourceLabel = (source: DawnEmpiresSaveData['source']) => {
    if (source === 'autosave') return t.saveSourceAutosave;
    if (source === 'imported') return t.saveSourceImported;
    return t.saveSourceManual;
  };

  const getDifficultyLabel = (diff: DawnEmpiresSaveData['difficulty']) => {
    if (diff === 'recruit') return t.recruit;
    if (diff === 'marshal') return t.marshal;
    return t.commander;
  };

  const hasSelection = validSelectedIds.length > 0;
  const allSelected = saveLibrary.length > 0 && validSelectedIds.length === saveLibrary.length;

  return (
    <div className="relative flex min-h-dvh w-full flex-col overflow-x-hidden bg-[#0A111C] text-slate-100">
      {/* Lightweight Radial Atmospheric Backdrop (avoids duplicate heavy JPEG texture decode) */}
      <div
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          backgroundImage:
            'radial-gradient(ellipse at 25% 15%, rgba(245, 158, 11, 0.08), transparent 48%), radial-gradient(ellipse at 80% 35%, rgba(56, 189, 248, 0.08), transparent 52%)',
        }}
      />

      {/* Top Navigation Bar */}
      <header className="relative z-10 border-b border-slate-800/80 bg-[#0A111C]/96 md:bg-[#0A111C]/75 md:backdrop-blur-sm">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 md:gap-8 md:py-0">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              soundFx.click();
              setActiveTab('campaign');
              if (onSecretDevTrigger) {
                const now = Date.now();
                const nextCount = now - secretTapRef.current.lastAt <= 2500 ? secretTapRef.current.count + 1 : 1;
                secretTapRef.current = { count: nextCount, lastAt: now };
                if (nextCount >= 5) {
                  secretTapRef.current = { count: 0, lastAt: 0 };
                  onSecretDevTrigger();
                }
              }
            }}
            className="font-display text-2xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer md:py-4"
          >
            {t.gameTitle}
          </button>

          {/* Zone 2: Desktop Single-Line Navigation Tabs */}
          <nav
            aria-label="Main Menu"
            className="hidden md:flex items-stretch gap-7 self-stretch"
          >
            <button
              type="button"
              onClick={() => {
                soundFx.click();
                setActiveTab('campaign');
              }}
              className={`relative inline-flex items-center gap-2 px-1 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'campaign'
                  ? 'text-amber-300'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Compass className="h-4 w-4" />
              <span>{t.homeTabCampaign}</span>
              {activeTab === 'campaign' && (
                <motion.span
                  layoutId="home-desktop-tab-indicator"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-amber-400"
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                soundFx.click();
                setActiveTab('saves');
              }}
              className={`relative inline-flex items-center gap-2 px-1 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'saves'
                  ? 'text-amber-300'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <FolderOpen className="h-4 w-4" />
              <span>{t.homeTabSaves}</span>
              {saveLibrary.length > 0 && (
                <span className="font-mono-num text-xs text-slate-400">
                  ({saveLibrary.length})
                </span>
              )}
              {activeTab === 'saves' && (
                <motion.span
                  layoutId="home-desktop-tab-indicator"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-amber-400"
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                soundFx.click();
                setActiveTab('achievements');
              }}
              className={`relative inline-flex items-center gap-2 px-1 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'achievements'
                  ? 'text-amber-300'
                  : 'text-slate-200 hover:text-amber-200'
              }`}
            >
              <Trophy className="h-4 w-4 text-amber-400" />
              <span>{t.achievementsNav}</span>
              <span className="font-mono-num text-xs text-amber-300/90">
                ({unlockedCount}/{ACHIEVEMENT_DEFINITIONS.length})
              </span>
              {activeTab === 'achievements' && (
                <motion.span
                  layoutId="home-desktop-tab-indicator"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-amber-400"
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                soundFx.click();
                onOpenMultiplayer();
              }}
              className="inline-flex items-center gap-1.5 px-1 text-sm font-medium text-sky-300 transition-colors hover:text-sky-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe className="h-4 w-4 text-sky-400" />
              <span>{t.multiplayerBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundFx.click();
                setSettingsOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-1 text-sm font-medium text-slate-300 transition-colors hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Settings className="h-4 w-4 text-slate-400" />
              <span>{t.settingsBtn}</span>
            </button>
          </nav>

          {/* Zone 3: Noticeable Language Switch + Settings (Mobile) + Primary Play CTA */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0 md:py-3">
            {/* High-Contrast Segmented Language Switcher (always visible on phone & desktop) */}
            <div
              role="group"
              aria-label={t.languageLabel}
              className="flex items-center rounded-lg border border-amber-500/45 bg-slate-900/95 p-0.5 shadow-sm"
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
                    className={`min-h-[34px] rounded-md px-2.5 py-1 text-xs font-bold tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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

            <button
              type="button"
              aria-label={t.settingsBtn}
              title={t.settingsBtn}
              onClick={() => {
                soundFx.click();
                setSettingsOpen(true);
              }}
              className="flex md:hidden h-[38px] w-[38px] items-center justify-center rounded-lg border border-slate-700 bg-slate-900/90 text-slate-200 hover:border-slate-500 hover:text-white shrink-0 cursor-pointer"
            >
              <Settings className="h-4 w-4" />
            </button>

            <PWAInstallButton lang={lang} variant="header" />

            <button
              type="button"
              onClick={() => {
                soundFx.order();
                onEnterCountrySelect();
              }}
              className="hidden sm:flex min-h-[40px] items-center gap-2 rounded-lg bg-amber-500 px-5 py-2 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-slate-950" />
              <span>{t.playBtn}</span>
            </button>
          </div>
        </div>

        {/* Dedicated Touch-Friendly Mobile Tab Switcher (Campaign vs Saves vs Achievements) */}
        <div className="mx-auto w-full max-w-7xl px-4 pb-3 md:hidden">
          <div
            role="tablist"
            aria-label="Main Menu Sections"
            className="grid grid-cols-3 gap-1 rounded-xl border border-slate-800 bg-slate-900/95 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'campaign'}
              onClick={() => {
                soundFx.click();
                setActiveTab('campaign');
              }}
              className={`relative flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'campaign'
                  ? 'text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              {activeTab === 'campaign' && (
                <motion.span
                  layoutId="home-mobile-tab-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-lg bg-amber-500 shadow-sm"
                />
              )}
              <Compass className="relative z-10 h-3.5 w-3.5 shrink-0" />
              <span className="relative z-10 truncate">{t.homeTabCampaign}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'saves'}
              onClick={() => {
                soundFx.click();
                setActiveTab('saves');
              }}
              className={`relative flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'saves'
                  ? 'text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              {activeTab === 'saves' && (
                <motion.span
                  layoutId="home-mobile-tab-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-lg bg-amber-500 shadow-sm"
                />
              )}
              <FolderOpen className="relative z-10 h-3.5 w-3.5 shrink-0" />
              <span className="relative z-10 truncate">
                {t.homeTabSaves}
                {saveLibrary.length > 0 ? ` (${saveLibrary.length})` : ''}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'achievements'}
              onClick={() => {
                soundFx.click();
                setActiveTab('achievements');
              }}
              className={`relative flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'achievements'
                  ? 'text-slate-950'
                  : 'text-amber-200 hover:bg-slate-800 hover:text-white'
              }`}
            >
              {activeTab === 'achievements' && (
                <motion.span
                  layoutId="home-mobile-tab-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-lg bg-amber-500 shadow-sm"
                />
              )}
              <Trophy className="relative z-10 h-3.5 w-3.5 shrink-0" />
              <span className="relative z-10 truncate">
                {t.achievementsNav} ({unlockedCount}/7)
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center px-4 py-6 sm:px-6 sm:py-10">
        <AnimatePresence mode="wait">
        {activeTab === 'campaign' ? (
          <motion.div
            key="tab-campaign"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col gap-8 sm:gap-10"
          >
            <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12 lg:gap-8">
              {/* Left Hero Command Column */}
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col justify-center lg:col-span-7"
              >
                <p className="text-xs font-semibold tracking-[0.18em] text-amber-400">
                  {t.homeSubtitle}
                </p>
                <h1 className="font-display mt-2.5 text-5xl font-bold tracking-tight text-white sm:text-7xl lg:text-8xl text-balance">
                  {t.gameTitle}
                </h1>
                <p className="mt-3.5 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
                  {t.homeDescription}
                </p>

                <div className="mt-6 grid grid-cols-1 gap-3 sm:mt-8 sm:flex sm:flex-wrap sm:items-center sm:gap-3.5">
                  <motion.button
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      soundFx.order();
                      onEnterCountrySelect();
                    }}
                    className="flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-xl bg-amber-500 px-7 py-3 text-base font-bold text-slate-950 shadow-xl shadow-amber-950/45 transition-colors hover:bg-amber-400 sm:w-auto whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="h-5 w-5 fill-slate-950" />
                    <span>{t.playBtn}</span>
                  </motion.button>

                  <motion.button
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      soundFx.click();
                      onOpenMultiplayer();
                    }}
                    className="flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-xl border border-sky-500/55 bg-sky-950/45 px-6 py-3 text-sm font-semibold text-sky-100 transition-colors hover:border-sky-400 hover:bg-sky-900/55 sm:w-auto whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Globe className="h-4 w-4 text-sky-400" />
                    <span>{t.multiplayerBtn}</span>
                  </motion.button>

                  <motion.button
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      soundFx.click();
                      setActiveTab('saves');
                    }}
                    className="flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-xl border border-slate-700 bg-slate-900/90 px-6 py-3 text-sm font-semibold text-slate-100 transition-colors hover:border-amber-500/60 hover:bg-slate-800 sm:w-auto whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FolderOpen className="h-4 w-4 text-amber-400" />
                    <span>
                      {t.openSavesBtn}
                      {saveLibrary.length > 0 ? ` (${saveLibrary.length})` : ''}
                    </span>
                  </motion.button>
                  <motion.button
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      soundFx.click();
                      setActiveTab('achievements');
                    }}
                    className="flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-xl border border-amber-500/45 bg-amber-950/25 px-5 py-3 text-sm font-semibold text-amber-200 transition-colors hover:border-amber-400 hover:bg-amber-900/35 sm:w-auto whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Trophy className="h-4 w-4 text-amber-400" />
                    <span>
                      {t.viewAchievementsBtn.replace('{count}', String(unlockedCount))}
                    </span>
                  </motion.button>
                </div>
              </motion.div>

              {/* Right Visual Theater Frame */}
              <motion.div
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.35, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                className="lg:col-span-5"
              >
                <div className="relative h-52 w-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl sm:h-64 lg:h-full lg:min-h-[340px]">
                  <img
                    src="/src/assets/images/title_war_room_map_1795461068339.jpg"
                    alt="1939 European Theater Map"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0A111C]/95 via-[#0A111C]/35 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                    <p className="text-xs font-semibold text-amber-400">{t.selectFactionSub}</p>
                    <p className="font-display mt-1 text-2xl font-bold text-white">
                      {t.theaterRosterTitle}
                    </p>
                  </div>
                </div>
              </motion.div>
            </div>

            {/* 3-Column Feature Row separated cleanly by hairline divider */}
            <motion.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
              aria-label="Campaign Pillars"
              className="grid grid-cols-1 gap-5 border-t border-slate-800/80 pt-6 sm:pt-8 md:grid-cols-3 md:gap-6"
            >
              <div className="flex items-start gap-3.5">
                <Compass className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                <div>
                  <h2 className="text-sm font-semibold text-white">{t.homePillarMapTitle}</h2>
                  <p className="mt-1 text-sm leading-relaxed text-slate-400">
                    {t.homePillarMapDesc}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-sky-400" />
                <div>
                  <h2 className="text-sm font-semibold text-white">{t.homePillarFocusTitle}</h2>
                  <p className="mt-1 text-sm leading-relaxed text-slate-400">
                    {t.homePillarFocusDesc}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <Shield className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                <div>
                  <h2 className="text-sm font-semibold text-white">{t.homePillarDipTitle}</h2>
                  <p className="mt-1 text-sm leading-relaxed text-slate-400">
                    {t.homePillarDipDesc}
                  </p>
                </div>
              </div>
            </motion.section>

            {/* Quick-Resume Campaign & Commander Readiness / Desktop Install Strip */}
            <motion.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
              aria-label={t.homeContinueCardTitle}
              className="grid grid-cols-1 gap-4 lg:grid-cols-12"
            >
              <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-800/90 bg-slate-900/75 p-4 sm:p-5 lg:col-span-7">
                {saveLibrary.length > 0 ? (() => {
                  const latest = saveLibrary[0];
                  const latestNation = INITIAL_NATIONS[latest.nationId];
                  const latestName =
                    lang === 'ru'
                      ? NATION_TEXT_RU[latest.nationId]?.name || latestNation?.name || latest.nationId
                      : latestNation?.name || latest.nationId;
                  return (
                    <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <NationFlagBadge
                          nationId={latest.nationId}
                          flagCode={latestNation?.flagCode || latest.nationId.slice(0, 3).toUpperCase()}
                          name={latestName}
                          color={latestNation?.color || '#334155'}
                          borderColor={latestNation?.borderColor || '#64748B'}
                          sizeClass="h-12 w-12"
                          roundedClass="rounded-xl"
                          textClass="text-xs font-bold"
                        />
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                            {t.homeContinueCardTitle}
                          </p>
                          <p className="font-display text-xl font-bold text-white truncate">
                            {latestName} · {t.dayPrefix} {latest.day}
                          </p>
                          <p className="mt-0.5 font-mono-num text-xs text-slate-400 truncate">
                            {getDifficultyLabel(latest.difficulty)} ·{' '}
                            {formatSaveTimestamp(latest.savedAt, lang)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            soundFx.order();
                            onContinueSave(latest);
                          }}
                          className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-emerald-400 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Play className="h-3.5 w-3.5 fill-slate-950" />
                          <span>{t.continueLastMatchBtn}</span>
                        </button>
                      </div>
                    </div>
                  );
                })() : (
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                        {t.theaterRosterTitle}
                      </p>
                      <p className="mt-1 text-sm text-slate-300">
                        {t.selectFactionSub}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.order();
                        onEnterCountrySelect();
                      }}
                      className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-amber-500/50 bg-amber-950/35 px-4 py-2 text-xs font-bold text-amber-200 transition-colors hover:bg-amber-900/45 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Compass className="h-4 w-4 text-amber-400" />
                      <span>{t.playBtn}</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-800/90 bg-slate-900/75 p-4 sm:p-5 lg:col-span-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-400">
                      {t.homeProfileSummary}
                    </p>
                    <p className="mt-0.5 font-mono-num text-sm font-bold text-white">
                      {t.achievementsNav}: {unlockedCount} / {ACHIEVEMENT_DEFINITIONS.length}
                    </p>
                  </div>

                  <PWAInstallButton lang={lang} variant="card" />
                </div>

                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-300"
                    style={{
                      width: `${Math.round((unlockedCount / ACHIEVEMENT_DEFINITIONS.length) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </motion.section>
          </motion.div>
        ) : activeTab === 'saves' ? (
          /* Dedicated Saves Management Tab */
          <motion.section
            key="tab-saves"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            aria-label={t.savesTabTitle}
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            className={`mx-auto flex w-full max-w-5xl flex-col gap-5 rounded-2xl border p-4 sm:p-8 transition-colors ${
              dragActive
                ? 'border-amber-400 bg-slate-900/95'
                : 'border-slate-800 bg-slate-900/90'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />

            {/* Header & Primary Batch/Upload Controls */}
            <div className="flex flex-col gap-4 border-b border-slate-800 pb-5 md:flex-row md:items-end md:justify-between">
              <div>
                <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  {t.savesTabTitle}
                </h1>
                <p className="mt-1 text-sm text-slate-300">{t.savesTabSubtitle}</p>
                <p className="mt-1 text-xs text-slate-400">
                  {t.autosaveHint} · {t.dropSavesHint}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap sm:items-center shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.click();
                    fileInputRef.current?.click();
                  }}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-emerald-500/50 bg-emerald-950/40 px-4 py-2 text-xs font-semibold text-emerald-200 transition-colors hover:border-emerald-400 hover:bg-emerald-900/50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Upload className="h-4 w-4 text-emerald-400" />
                  <span>{t.uploadSavesBtn}</span>
                </button>

                <button
                  type="button"
                  disabled={saveLibrary.length === 0}
                  onClick={() => {
                    soundFx.click();
                    onDownloadBatchSaves(hasSelection ? validSelectedIds : undefined);
                  }}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-amber-500/50 bg-amber-950/35 px-4 py-2 text-xs font-semibold text-amber-200 transition-colors hover:border-amber-400 hover:bg-amber-900/45 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Archive className="h-4 w-4 text-amber-400" />
                  <span>
                    {hasSelection
                      ? t.downloadSelectedBatchBtn.replace('{count}', String(validSelectedIds.length))
                      : `${t.downloadBatchBtn} (${saveLibrary.length})`}
                  </span>
                </button>
              </div>
            </div>

            {feedback && (
              <div
                className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium ${
                  feedback.kind === 'success'
                    ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                    : 'border-rose-500/40 bg-rose-950/30 text-rose-200'
                }`}
              >
                {feedback.kind === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}

            {/* Selection Bar for Batch Actions */}
            {saveLibrary.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.click();
                      setSelectedSaveIds(allSelected ? [] : saveLibrary.map((s) => s.id));
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 font-medium text-slate-300 hover:text-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {allSelected ? (
                      <CheckSquare className="h-4 w-4 text-amber-400" />
                    ) : (
                      <Square className="h-4 w-4 text-slate-500" />
                    )}
                    <span>{allSelected ? t.clearSelectionBtn : t.selectAllBtn}</span>
                  </button>

                  {hasSelection && (
                    <span className="font-mono-num text-amber-300">
                      {t.selectedSavesLabel.replace('{count}', String(validSelectedIds.length))}
                    </span>
                  )}
                </div>

                {hasSelection && (
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.click();
                      setSelectedSaveIds([]);
                    }}
                    className="min-h-[36px] text-xs text-slate-400 hover:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t.clearSelectionBtn}
                  </button>
                )}
              </div>
            )}

            {/* Saved Matches List or Empty State */}
            {saveLibrary.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-700/80 bg-slate-950/50 px-5 py-12 text-center">
                <FolderOpen className="h-10 w-10 text-slate-500" />
                <h2 className="mt-3 font-display text-2xl font-bold text-white">
                  {t.savesEmptyTitle}
                </h2>
                <p className="mt-1.5 max-w-md text-sm text-slate-400">{t.savesEmptyDesc}</p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.click();
                      fileInputRef.current?.click();
                    }}
                    className="flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-600 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-100 hover:border-emerald-400 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Upload className="h-4 w-4 text-emerald-400" />
                    <span>{t.uploadSavesBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.order();
                      onEnterCountrySelect();
                    }}
                    className="flex min-h-[44px] items-center gap-2 rounded-lg bg-amber-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-slate-950" />
                    <span>{t.playBtn}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-slate-800/80 rounded-xl border border-slate-800 bg-slate-950/60">
                {saveLibrary.map((saveItem, index) => {
                  const nation = INITIAL_NATIONS[saveItem.nationId];
                  const nationName =
                    lang === 'ru'
                      ? NATION_TEXT_RU[saveItem.nationId]?.name || nation?.name || saveItem.nationId
                      : nation?.name || saveItem.nationId;
                  const isChecked = validSelectedIds.includes(saveItem.id);

                  return (
                    <div
                      key={saveItem.id}
                      className={`flex flex-col gap-3.5 p-4 transition-colors sm:flex-row sm:items-center sm:justify-between ${
                        isChecked ? 'bg-slate-900/80' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          type="button"
                          aria-label={`${nationName} ${t.dayPrefix} ${saveItem.day}`}
                          onClick={() => {
                            soundFx.click();
                            toggleSaveSelection(saveItem.id);
                          }}
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-amber-300 cursor-pointer"
                        >
                          {isChecked ? (
                            <CheckSquare className="h-4 w-4 text-amber-400" />
                          ) : (
                            <Square className="h-4 w-4" />
                          )}
                        </button>

                        <NationFlagBadge
                          nationId={saveItem.nationId}
                          flagCode={nation?.flagCode || saveItem.nationId.slice(0, 3).toUpperCase()}
                          name={nationName}
                          color={nation?.color || '#334155'}
                          borderColor={nation?.borderColor || '#64748B'}
                          sizeClass="h-11 w-11"
                          roundedClass="rounded-lg"
                          textClass="text-xs font-bold"
                        />

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="font-display text-xl font-bold text-white">
                              {nationName}
                            </span>
                            <span className="text-slate-600" aria-hidden="true">
                              ·
                            </span>
                            <span className="font-mono-num text-xs font-semibold text-amber-300">
                              {t.dayPrefix} {saveItem.day}
                            </span>
                            <span className="text-slate-600" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-xs text-slate-300">
                              {getDifficultyLabel(saveItem.difficulty)}
                            </span>
                            {index === 0 && (
                              <>
                                <span className="text-slate-600" aria-hidden="true">
                                  ·
                                </span>
                                <span className="text-xs font-semibold text-emerald-400">
                                  {t.continueLastMatchBtn}
                                </span>
                              </>
                            )}
                          </div>

                          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-num text-xs text-slate-400">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3 text-slate-400 shrink-0" />
                              {t.lastSaveLabel}: {formatSaveTimestamp(saveItem.savedAt, lang)}
                            </span>
                            <span className="text-slate-600" aria-hidden="true">
                              ·
                            </span>
                            <span>{saveItem.playerName}</span>
                            <span className="text-slate-600" aria-hidden="true">
                              ·
                            </span>
                            <span>{getSourceLabel(saveItem.source)}</span>
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-[1fr_auto_auto] gap-2 sm:flex sm:items-center shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            soundFx.order();
                            onContinueSave(saveItem);
                          }}
                          className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-emerald-400 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Play className="h-3.5 w-3.5 fill-slate-950" />
                          <span>{t.continueGameBtn}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            soundFx.click();
                            onDownloadSave(saveItem);
                          }}
                          className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-amber-400/70 hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5 text-amber-400" />
                          <span>{t.downloadSaveBtn}</span>
                        </button>

                        <button
                          type="button"
                          title={t.deleteSaveBtn}
                          aria-label={`${t.deleteSaveBtn}: ${nationName}`}
                          onClick={() => {
                            soundFx.click();
                            onDeleteSave(saveItem.id);
                          }}
                          className="flex h-[42px] w-[42px] items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-400 transition-colors hover:border-rose-500/50 hover:bg-rose-950/40 hover:text-rose-300 shrink-0 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </motion.section>
        ) : (
          /* Dedicated Achievements Tab */
          <motion.section
            key="tab-achievements"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            aria-label={t.achievementsTitle}
            className="mx-auto flex w-full max-w-5xl flex-col gap-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-4 sm:p-8"
          >
            <div className="flex flex-col gap-4 border-b border-slate-800 pb-5 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="flex items-center gap-2.5">
                  <Trophy className="h-6 w-6 text-amber-400 shrink-0" />
                  <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                    {t.achievementsTitle}
                  </h1>
                </div>
                <p className="mt-1.5 text-sm text-slate-300">{t.achievementsSubtitle}</p>
              </div>

              <div className="flex items-center gap-3 rounded-xl border border-amber-500/35 bg-amber-950/25 px-4 py-2.5 shrink-0">
                <span className="text-xs font-semibold uppercase tracking-wider text-amber-200">
                  {t.achievementsProgress}
                </span>
                <span className="font-mono-num text-xl font-bold text-amber-400">
                  {unlockedCount} / {ACHIEVEMENT_DEFINITIONS.length}
                </span>
              </div>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-300"
                style={{
                  width: `${Math.round((unlockedCount / ACHIEVEMENT_DEFINITIONS.length) * 100)}%`,
                }}
              />
            </div>

            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {ACHIEVEMENT_DEFINITIONS.map((def) => {
                const record = achievements[def.id];
                const unlocked = Boolean(record);
                const copy = lang === 'ru' ? def.ru : def.en;
                const nationMeta = record
                  ? lang === 'ru'
                    ? NATION_TEXT_RU[record.nationId]?.name ||
                      INITIAL_NATIONS[record.nationId]?.name ||
                      record.nationId
                    : INITIAL_NATIONS[record.nationId]?.name || record.nationId
                  : '';

                return (
                  <div
                    key={def.id}
                    className={`flex flex-col justify-between gap-3 rounded-xl border p-4 transition-colors ${
                      unlocked
                        ? 'border-amber-500/55 bg-gradient-to-br from-amber-950/30 via-slate-900 to-emerald-950/20 shadow-lg shadow-amber-950/20'
                        : 'border-slate-800 bg-slate-950/65'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
                          unlocked
                            ? 'border-amber-400/60 bg-amber-500/15'
                            : 'border-slate-700/80 bg-slate-900'
                        }`}
                      >
                        {renderAchievementIcon(def.icon, unlocked)}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h2
                            className={`text-sm font-bold ${
                              unlocked ? 'text-amber-100' : 'text-slate-100'
                            }`}
                          >
                            {copy.title}
                          </h2>
                          {unlocked ? (
                            <span className="inline-flex items-center gap-1 rounded border border-emerald-500/45 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300 whitespace-nowrap">
                              <CheckCircle2 className="h-3 w-3" />
                              {t.achievementUnlockedStatus}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-slate-400 whitespace-nowrap">
                              <Lock className="h-3 w-3" />
                              {t.achievementLockedStatus}
                            </span>
                          )}
                        </div>

                        <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                          {copy.requirement}
                        </p>
                      </div>
                    </div>

                    <div className="border-t border-slate-800/80 pt-2.5 text-[11px]">
                      {record ? (
                        <p className="font-medium text-emerald-300">
                          {t.achievementEarnedMeta
                            .replace('{nation}', nationMeta)
                            .replace('{day}', String(record.day))}{' '}
                          · {getDifficultyLabel(record.difficulty)} ·{' '}
                          {formatSaveTimestamp(record.unlockedAt, lang)}
                        </p>
                      ) : (
                        <p className="text-slate-400">
                          <span className="font-semibold text-slate-300">
                            {t.achievementHintLabel}:
                          </span>{' '}
                          {copy.hint}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.section>
        )}
        </AnimatePresence>
      </main>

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
