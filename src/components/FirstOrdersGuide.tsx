import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Compass,
  ListChecks,
  ScrollText,
  ShieldCheck,
  Swords,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  formatLocalizedDate,
  Language,
  NATION_TEXT_RU,
  NATION_TRAINING_HINTS,
  UI_TEXT,
} from '../i18n/translations';
import { GameState } from '../types/game';
import { soundFx } from '../utils/soundFx';

interface FirstOrdersGuideProps {
  lang: Language;
  learningEnabled: boolean;
  gameState: GameState;
  onDismiss: () => void;
  onQuickOpenTab: (
    tab: 'cabinet' | 'production' | 'fleet' | 'focus' | 'research' | 'diplomacy'
  ) => void;
}

type AcademyTab = 'orders' | 'doctrine' | 'dispatches';

export const FirstOrdersGuide: React.FC<FirstOrdersGuideProps> = ({
  lang,
  learningEnabled,
  gameState,
  onDismiss,
  onQuickOpenTab,
}) => {
  const t = UI_TEXT[lang];
  const { onboarding, logs, playerNationId } = gameState;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<AcademyTab>('orders');

  const steps = [
    { done: onboarding.pickedFocus, label: t.stepFocus, tab: 'focus' as const },
    { done: onboarding.startedResearch, label: t.stepResearch, tab: 'research' as const },
    { done: onboarding.trainedDivision, label: t.stepTrain, tab: 'production' as const },
    { done: onboarding.orderedMove, label: t.stepMove, tab: null },
    { done: Boolean(onboarding.checkedFleet), label: t.stepFleet, tab: 'fleet' as const },
    { done: Boolean(onboarding.checkedDiplomacy), label: t.stepDiplomacy, tab: 'diplomacy' as const },
  ];

  const completedCount = steps.filter((s) => s.done).length;
  const allDone = completedCount === steps.length;
  const progressPct = Math.round((completedCount / steps.length) * 100);

  const playerNation = gameState.nations[playerNationId];
  const nationName =
    lang === 'ru' ? NATION_TEXT_RU[playerNationId]?.name || playerNation.name : playerNation.name;
  const nationHint = NATION_TRAINING_HINTS[playerNationId]?.[lang];
  const nationBriefingTitle = t.nationTrainingTitle.replace('{nation}', nationName);

  const tabs: Array<{
    id: AcademyTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'orders', label: t.academyOrdersTab, icon: ListChecks },
    { id: 'doctrine', label: t.academyDoctrineTab, icon: BookOpen },
    { id: 'dispatches', label: t.academyDispatchesTab, icon: ScrollText },
  ];

  const renderTabBody = (compact: boolean) => (
    <AnimatePresence mode="wait">
      {activeTab === 'orders' && (
        <motion.div
          key="academy-orders"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.14 }}
          className="space-y-2"
        >
          <div>
            <div className="mb-1 flex items-center justify-between text-[10.5px] font-mono-num">
              <span className="text-slate-400">
                {allDone ? t.ordersCompleteSummary : `${completedCount}/${steps.length}`}
              </span>
              <span className="font-bold text-amber-300">{progressPct}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="space-y-1">
            {steps.map((step) => (
              <button
                key={step.label}
                type="button"
                onClick={() => {
                  if (step.tab) {
                    soundFx.click();
                    if (compact) setMobileOpen(false);
                    onQuickOpenTab(step.tab);
                  }
                }}
                className={`flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-[11px] transition-colors ${
                  step.done
                    ? 'text-slate-500 line-through'
                    : step.tab
                      ? 'text-slate-200 hover:bg-slate-800/80 cursor-pointer'
                      : 'text-slate-200'
                }`}
              >
                {step.done ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                ) : (
                  <Circle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                )}
                <span className="truncate">{step.label}</span>
              </button>
            ))}
          </div>
        </motion.div>
      )}

      {activeTab === 'doctrine' && (
        <motion.div
          key="academy-doctrine"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.14 }}
          className="space-y-2.5 text-[11px] leading-snug"
        >
          {nationHint && (
            <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2 space-y-1.5">
              <p className="font-semibold text-sky-300">{nationBriefingTitle}</p>
              <div>
                <span className="font-semibold text-amber-300">{t.hintFocusLabel}: </span>
                <span className="text-slate-300">{nationHint.focus}</span>
              </div>
              <div>
                <span className="font-semibold text-sky-300">{t.hintFrontLabel}: </span>
                <span className="text-slate-300">{nationHint.frontline}</span>
              </div>
              <div>
                <span className="font-semibold text-emerald-300">{t.hintDiplomacyLabel}: </span>
                <span className="text-slate-300">{nationHint.diplomacy}</span>
              </div>
            </div>
          )}

          <div className="rounded-lg border border-rose-800/40 bg-rose-950/15 p-2 space-y-1">
            <p className="flex items-center gap-1.5 font-semibold text-rose-300">
              <Swords className="h-3.5 w-3.5 shrink-0" />
              <span>{t.combatPrimerTitle}</span>
            </p>
            <p className="text-slate-300">• {t.combatPrimerFlank}</p>
            <p className="text-slate-300">• {t.combatPrimerPhase}</p>
            <p className="text-slate-300">• {t.combatPrimerOps}</p>
          </div>

          <button
            type="button"
            onClick={() => {
              soundFx.click();
              if (compact) setMobileOpen(false);
              onQuickOpenTab('cabinet');
            }}
            className="flex w-full items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-950/20 p-2 text-left transition-colors hover:border-amber-400 hover:bg-amber-950/35 cursor-pointer"
          >
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span className="text-slate-200">{t.doctrineCabinetTip}</span>
          </button>
        </motion.div>
      )}

      {activeTab === 'dispatches' && (
        <motion.div
          key="academy-dispatches"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.14 }}
          className="max-h-44 overflow-y-auto space-y-1.5 pr-1"
        >
          {logs.length === 0 ? (
            <p className="text-[11px] text-slate-500">{t.noQueue}</p>
          ) : (
            logs.slice(0, 6).map((entry) => (
              <div
                key={entry.id}
                className="rounded-md border border-slate-800/80 bg-slate-950/55 px-2 py-1.5 text-[10.5px] leading-snug"
              >
                <span className="font-mono-num text-slate-500">
                  {formatLocalizedDate(entry.day, lang)}:{' '}
                </span>
                <span
                  className={
                    entry.tone === 'victory'
                      ? 'text-emerald-300'
                      : entry.tone === 'danger'
                        ? 'text-rose-300'
                        : entry.tone === 'warning'
                          ? 'text-amber-300'
                          : 'text-slate-200'
                  }
                >
                  {lang === 'ru' && entry.ruText ? entry.ruText : entry.text}
                </span>
              </div>
            ))
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <>
      {/* Mobile Compact Command Academy Trigger & Popover */}
      {learningEnabled && !onboarding.dismissed && (
        <div className="pointer-events-auto absolute top-13 right-2 z-10 md:hidden">
          <AnimatePresence mode="wait">
            {!mobileOpen ? (
              <motion.button
                key="academy-mobile-trigger"
                type="button"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                onClick={() => {
                  soundFx.click();
                  setMobileOpen(true);
                }}
                className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-amber-500/50 bg-[#0F172A]/96 px-3 py-1.5 text-xs font-semibold text-amber-300 shadow-lg cursor-pointer"
              >
                <Compass className="h-3.5 w-3.5 shrink-0" />
                <span className="font-mono-num whitespace-nowrap shrink-0">
                  {allDone ? nationName : `${t.ordersShort} ${completedCount}/${steps.length}`}
                </span>
              </motion.button>
            ) : (
              <motion.div
                key="academy-mobile-popover"
                initial={{ opacity: 0, scale: 0.92, y: -10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: -8 }}
                transition={{ type: 'spring', stiffness: 400, damping: 28, mass: 0.85 }}
                className="w-76 rounded-xl border border-slate-700/90 bg-[#0F172A]/98 p-3 shadow-2xl"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold tracking-wide text-amber-300 truncate">
                    {t.firstOrdersTitle}
                  </h3>
                <button
                  type="button"
                  onClick={() => {
                    soundFx.click();
                    setMobileOpen(false);
                  }}
                  aria-label={t.close}
                  className="flex h-8 w-8 items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-2 grid grid-cols-3 gap-1 rounded-lg border border-slate-800 bg-slate-950/90 p-1">
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        soundFx.click();
                        setActiveTab(tab.id);
                      }}
                      className={`relative flex items-center justify-center gap-1 rounded-md py-1 px-1 text-[10.5px] font-semibold whitespace-nowrap cursor-pointer ${
                        active ? 'text-slate-950' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="academy-tab-mobile"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-md bg-amber-400"
                        />
                      )}
                      <Icon className="relative z-10 h-3 w-3 shrink-0" />
                      <span className="relative z-10 truncate">{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-2.5">{renderTabBody(true)}</div>

              <div className="mt-2.5 flex justify-end border-t border-slate-800/80 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.click();
                    setMobileOpen(false);
                    onDismiss();
                  }}
                  className="text-[11px] font-medium text-slate-400 hover:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.hideTrainingBtn}
                </button>
              </div>
            </motion.div>
          )}
          </AnimatePresence>
        </div>
      )}

      {/* Desktop Modern 3-Tab Command Academy & Dispatch Widget */}
      <div className="pointer-events-none hidden md:flex absolute bottom-15 right-3 z-20 w-72 flex-col gap-1.5">
        {learningEnabled && !onboarding.dismissed && (
          <div className="pointer-events-auto rounded-xl border border-slate-700/85 bg-[#0F172A]/94 p-2.5 shadow-xl backdrop-blur-sm">
            <div className="flex items-center justify-between gap-1.5">
              <button
                type="button"
                onClick={() => {
                  soundFx.click();
                  setCollapsed((prev) => !prev);
                }}
                aria-label={collapsed ? t.expandPanel : t.collapsePanel}
                className="flex min-w-0 flex-1 items-center gap-1.5 text-left cursor-pointer"
              >
                <Compass className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <h3 className="font-display truncate text-sm font-bold tracking-wide text-amber-300">
                  {allDone
                    ? nationBriefingTitle
                    : `${t.firstOrdersTitle} (${completedCount}/${steps.length})`}
                </h3>
                <span className="shrink-0 text-slate-400">
                  {collapsed ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundFx.click();
                  onDismiss();
                }}
                aria-label={t.close}
                className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer shrink-0"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {!collapsed && (
              <>
                <div className="mt-2 grid grid-cols-3 gap-1 rounded-lg border border-slate-800 bg-slate-950/85 p-1">
                  {tabs.map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          soundFx.click();
                          setActiveTab(tab.id);
                        }}
                        className={`relative flex items-center justify-center gap-1 rounded-md py-1 px-1 text-[10.5px] font-semibold whitespace-nowrap cursor-pointer ${
                          active ? 'text-slate-950' : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="academy-tab-desktop"
                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                            className="absolute inset-0 rounded-md bg-amber-400"
                          />
                        )}
                        <Icon className="relative z-10 h-3 w-3 shrink-0" />
                        <span className="relative z-10 truncate">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-2.5">{renderTabBody(false)}</div>
              </>
            )}
          </div>
        )}

        <AnimatePresence>
          {logs.length > 0 &&
            (onboarding.dismissed || !learningEnabled || activeTab !== 'dispatches') && (
              <motion.div
                key="academy-dispatch-bar"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                className="pointer-events-auto rounded-lg border border-slate-800/90 bg-[#0F172A]/92 px-2.5 py-1.5 shadow-lg"
              >
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {t.dispatchesTitle}
                </p>
                <p className="truncate text-[11px] text-slate-200">
                  <span className="font-mono-num text-slate-500">
                    {formatLocalizedDate(logs[0].day, lang)}:{' '}
                  </span>
                  {lang === 'ru' && logs[0].ruText ? logs[0].ruText : logs[0].text}
                </p>
              </motion.div>
            )}
        </AnimatePresence>
      </div>
    </>
  );
};
