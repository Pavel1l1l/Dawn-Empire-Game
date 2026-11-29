import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FlaskConical,
  ListPlus,
  Lock,
  Sparkles,
  Swords,
  Wrench,
  BookOpen,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { TECH_ITEMS } from '../data/gameData';
import { Language, TECH_TEXT_RU, UI_TEXT } from '../i18n/translations';
import { GameState, TechItem } from '../types/game';
import { soundFx } from '../utils/soundFx';

interface ResearchTreeModalProps {
  open: boolean;
  gameState: GameState;
  lang: Language;
  onStartResearch: (techId: string) => void;
  onQueueResearch: (techId: string) => void;
  onUnqueueResearch: (techId: string) => void;
  onBoostResearch: (techId: string) => void;
  onClose: () => void;
}

interface TreeNodePos {
  tech: TechItem;
  row: number;
  col: number;
}

// Crisp fixed grid layout across 3 columns (Tiers 1-3) and 8 rows grouped by Combat / Industry / Doctrine
const NODE_LAYOUT: Record<string, { row: number; col: number }> = {
  // Combat (rows 0..2)
  tech_rifles: { row: 0, col: 0 },
  tech_anti_tank: { row: 0, col: 1 },
  tech_mechanized: { row: 0, col: 2 },

  tech_tanks: { row: 1, col: 0 },
  tech_heavy_armor: { row: 1, col: 1 },
  tech_super_heavy_armor: { row: 1, col: 2 },

  tech_arty: { row: 2, col: 0 },
  tech_rocket_arty: { row: 2, col: 1 },
  tech_precision_arty: { row: 2, col: 2 },

  // Industry (rows 3..5)
  tech_industry: { row: 3, col: 0 },
  tech_assembly: { row: 3, col: 1 },
  tech_dispersed_industry: { row: 3, col: 2 },

  tech_medicine: { row: 4, col: 0 },
  tech_conscription_law: { row: 4, col: 1 },
  tech_synthetic_fuel: { row: 4, col: 2 },

  tech_engineering: { row: 5, col: 0 },

  // Doctrine (rows 6..7)
  tech_amphibious_corps: { row: 5, col: 1 },
  tech_combined: { row: 6, col: 0 },
  tech_blitz_doctrine: { row: 6, col: 1 },

  tech_encryption: { row: 7, col: 0 },
  tech_shock_waves: { row: 7, col: 1 },
  tech_grand_battleplan: { row: 7, col: 2 },
};

const NODE_W = 216;
const NODE_H = 82;
const COL_STEP = 276;
const ROW_STEP = 104;
const PAD_X = 28;
const PAD_Y = 24;

export const ResearchTreeModal: React.FC<ResearchTreeModalProps> = ({
  open,
  gameState,
  lang,
  onStartResearch,
  onQueueResearch,
  onUnqueueResearch,
  onBoostResearch,
  onClose,
}) => {
  const t = UI_TEXT[lang];
  const player = gameState.nations[gameState.playerNationId];
  const maxSlots = player?.modifiers.extraResearchSlot ? 2 : 1;
  const queuedTechs = player?.queuedTechs || [];

  const [selectedTechId, setSelectedTechId] = useState<string>(
    () => player?.activeTechs[0]?.id || TECH_ITEMS[0].id
  );
  const [hoveredTechId, setHoveredTechId] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(1);

  const positionedNodes = useMemo<TreeNodePos[]>(() => {
    return TECH_ITEMS.map((tech) => {
      const pos = NODE_LAYOUT[tech.id] || { row: 0, col: tech.tier - 1 };
      return { tech, row: pos.row, col: pos.col };
    });
  }, []);

  const focusNodeId = hoveredTechId || selectedTechId;
  const lineageIds = useMemo(() => {
    const set = new Set<string>();
    if (!focusNodeId) return set;
    set.add(focusNodeId);
    let cursor = TECH_ITEMS.find((x) => x.id === focusNodeId);
    while (cursor?.requires) {
      set.add(cursor.requires);
      cursor = TECH_ITEMS.find((x) => x.id === cursor!.requires);
    }
    const walkChildren = (id: string) => {
      for (const item of TECH_ITEMS) {
        if (item.requires === id && !set.has(item.id)) {
          set.add(item.id);
          walkChildren(item.id);
        }
      }
    };
    walkChildren(focusNodeId);
    return set;
  }, [focusNodeId]);

  if (!player) return null;

  const canvasW = PAD_X * 2 + 2 * COL_STEP + NODE_W;
  const canvasH = PAD_Y * 2 + 7 * ROW_STEP + NODE_H;

  const getNodeCoords = (row: number, col: number) => ({
    x: PAD_X + col * COL_STEP,
    y: PAD_Y + row * ROW_STEP,
  });

  const selectedTech = TECH_ITEMS.find((x) => x.id === selectedTechId) || TECH_ITEMS[0];

  const getStatus = (tech: TechItem) => {
    const isCompleted = player.completedTechs.includes(tech.id);
    const activeEntry = player.activeTechs.find((a) => a.id === tech.id) || null;
    const queueIdx = queuedTechs.indexOf(tech.id);
    const isQueued = queueIdx !== -1;
    const reqCompleted = !tech.requires || player.completedTechs.includes(tech.requires);
    const slotOpen = player.activeTechs.length < maxSlots;
    return {
      isCompleted,
      activeEntry,
      isQueued,
      queuePosition: queueIdx + 1,
      reqCompleted,
      canStartNow: !isCompleted && !activeEntry && reqCompleted && slotOpen,
      canQueue: !isCompleted && !activeEntry && !isQueued && queuedTechs.length < 10,
    };
  };

  const selectedStatus = getStatus(selectedTech);
  const selectedRu = TECH_TEXT_RU[selectedTech.id];
  const reqTech = selectedTech.requires
    ? TECH_ITEMS.find((item) => item.id === selectedTech.requires) || null
    : null;

  const branchLabel = (cat: TechItem['category']) => {
    if (cat === 'combat') return t.techCatCombat;
    if (cat === 'industry') return t.techCatIndustry;
    return t.techCatDoctrine;
  };

  const BranchIcon = (cat: TechItem['category']) => {
    if (cat === 'combat') return <Swords className="h-3.5 w-3.5 text-rose-400 shrink-0" />;
    if (cat === 'industry') return <Wrench className="h-3.5 w-3.5 text-amber-400 shrink-0" />;
    return <BookOpen className="h-3.5 w-3.5 text-sky-400 shrink-0" />;
  };

  const categoryCounts = (['combat', 'industry', 'doctrine'] as TechItem['category'][]).map((cat) => {
    const items = TECH_ITEMS.filter((x) => x.category === cat);
    const done = items.filter((x) => player.completedTechs.includes(x.id)).length;
    return { cat, done, total: items.length };
  });

  // Compute remaining chain duration in days for selected tech + missing prerequisites
  let chainDays = 0;
  let chainCursor: TechItem | undefined = selectedTech;
  const chainSeen = new Set<string>();
  while (chainCursor && !chainSeen.has(chainCursor.id)) {
    chainSeen.add(chainCursor.id);
    const activeMatch = player.activeTechs.find((a) => a.id === chainCursor!.id);
    if (activeMatch) {
      chainDays += activeMatch.daysRemaining;
    } else if (!player.completedTechs.includes(chainCursor.id)) {
      chainDays += chainCursor.days;
    }
    chainCursor = chainCursor.requires
      ? TECH_ITEMS.find((item) => item.id === chainCursor!.requires)
      : undefined;
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="research-tree-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/92 md:bg-slate-950/85 p-2 sm:p-4 md:backdrop-blur-sm"
        >
          <motion.div
            key="research-tree-dialog"
            role="dialog"
            aria-modal="true"
            aria-label={t.techTreeTitle}
            initial={{ opacity: 0, scale: 0.92, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28, mass: 0.85 }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-[94dvh] sm:h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-sky-500/30 bg-[#08101E] shadow-2xl"
          >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#0C172B] px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-sky-500/40 bg-sky-500/15 text-sky-300">
              <FlaskConical className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-lg sm:text-xl font-bold text-white truncate">
                  {t.techTreeTitle}
                </h2>
                <span className="rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  {t.experimentalBadge}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                {t.techTreeSubtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden lg:flex items-center gap-2.5 text-[11px] font-mono-num text-slate-300">
              {categoryCounts.map(({ cat, done, total }) => (
                <span key={cat} className="flex items-center gap-1">
                  {BranchIcon(cat)}
                  <span>
                    {done}/{total}
                  </span>
                </span>
              ))}
              <span className="text-slate-700">|</span>
            </div>
            <div className="hidden sm:flex items-center gap-2.5 text-xs text-slate-300 font-mono-num">
              <span>
                {t.researchSlotsLabel}:{' '}
                <strong className="text-sky-300">
                  {player.activeTechs.length}/{maxSlots}
                </strong>
              </span>
              <span className="text-slate-600">·</span>
              <span>
                {t.completedCountLabel}:{' '}
                <strong className="text-emerald-300">
                  {player.completedTechs.length}/{TECH_ITEMS.length}
                </strong>
              </span>
            </div>
            <div className="hidden sm:flex items-center gap-0.5 rounded-lg border border-slate-800 bg-slate-900/90 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  soundFx.click();
                  setZoom((z) => Math.max(0.8, Number((z - 0.15).toFixed(2))));
                }}
                aria-label="Zoom out"
                className="flex h-7 w-7 items-center justify-center rounded text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(1)}
                className="px-1.5 font-mono-num font-semibold text-slate-200 hover:text-amber-300 cursor-pointer"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFx.click();
                  setZoom((z) => Math.min(1.15, Number((z + 0.15).toFixed(2))));
                }}
                aria-label="Zoom in"
                className="flex h-7 w-7 items-center justify-center rounded text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                soundFx.click();
                onClose();
              }}
              aria-label={t.close}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Active & Queued Strip */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800/80 bg-[#0A1324] px-4 py-2 text-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 shrink-0">
            {t.researchQueueLabel}:
          </span>
          {player.activeTechs.map((active) => {
            const tech = TECH_ITEMS.find((x) => x.id === active.id);
            if (!tech) return null;
            const title = lang === 'ru' ? TECH_TEXT_RU[tech.id]?.title || tech.title : tech.title;
            return (
              <button
                key={`act-${active.id}`}
                type="button"
                onClick={() => setSelectedTechId(active.id)}
                className="flex items-center gap-1.5 rounded-md border border-sky-500/45 bg-sky-950/50 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-900/50 whitespace-nowrap cursor-pointer"
              >
                <Clock className="h-3 w-3 text-sky-400 shrink-0" />
                <span>{title}</span>
                <span className="font-mono-num text-sky-300">
                  ({active.daysRemaining}
                  {t.daysSuffix})
                </span>
              </button>
            );
          })}
          {queuedTechs.length === 0 ? (
            <span className="text-[11px] text-slate-500">{t.queueEmptyHint}</span>
          ) : (
            queuedTechs.map((qid, idx) => {
              const tech = TECH_ITEMS.find((x) => x.id === qid);
              if (!tech) return null;
              const title = lang === 'ru' ? TECH_TEXT_RU[tech.id]?.title || tech.title : tech.title;
              return (
                <div
                  key={`q-${qid}`}
                  className="flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-950/35 pl-2 pr-1 py-0.5 text-[11px] text-amber-200 whitespace-nowrap"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedTechId(qid)}
                    className="flex items-center gap-1 font-medium hover:text-white cursor-pointer"
                  >
                    <span className="font-mono-num font-bold text-amber-400">#{idx + 1}</span>
                    <span>{title}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.click();
                      onUnqueueResearch(qid);
                    }}
                    title={t.removeFromQueueBtn}
                    className="flex h-5 w-5 items-center justify-center rounded text-amber-300/80 hover:bg-rose-500/20 hover:text-rose-200 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Scrollable Dependency Graph */}
        <div className="relative flex-1 overflow-auto bg-[#070E1A] p-2 sm:p-4">
          <div
            style={{
              width: `${canvasW * zoom}px`,
              height: `${(canvasH + 34) * zoom}px`,
            }}
          >
            <div
              style={{
                width: `${canvasW}px`,
                transform: `scale(${zoom})`,
                transformOrigin: 'top left',
              }}
            >
              {/* Tier Column Headers aligned to graph width */}
              <div
                style={{ width: `${canvasW}px` }}
                className="mb-2 flex items-center text-[11px] font-semibold uppercase tracking-widest text-slate-500"
              >
                {[1, 2, 3].map((tier, idx) => (
                  <div
                    key={tier}
                    style={{
                      marginLeft: idx === 0 ? `${PAD_X}px` : `${COL_STEP - NODE_W}px`,
                      width: `${NODE_W}px`,
                    }}
                    className="flex items-center justify-between border-b border-slate-800/80 pb-1.5"
                  >
                    <span>
                      {t.tierLabel} {tier}
                    </span>
                    <span className="text-[10px] text-slate-600">
                      {tier === 1 ? '1939' : tier === 2 ? '1940' : '1941+'}
                    </span>
                  </div>
                ))}
              </div>

              <div
                style={{ width: `${canvasW}px`, height: `${canvasH}px` }}
                className="relative select-none"
              >
            {/* Subtle Swimlane Backdrops */}
            <div
              style={{
                left: 8,
                right: 8,
                top: 8,
                height: 3 * ROW_STEP - 6,
              }}
              className="pointer-events-none absolute rounded-xl border border-rose-500/15 bg-rose-950/10"
            />
            <div
              style={{
                left: 8,
                right: 8,
                top: 8 + 3 * ROW_STEP,
                height: 3 * ROW_STEP - 6,
              }}
              className="pointer-events-none absolute rounded-xl border border-amber-500/15 bg-amber-950/10"
            />
            <div
              style={{
                left: 8,
                right: 8,
                top: 8 + 6 * ROW_STEP,
                height: 2 * ROW_STEP,
              }}
              className="pointer-events-none absolute rounded-xl border border-sky-500/15 bg-sky-950/10"
            />

            {/* SVG Dependency Connectors */}
            <svg
              width={canvasW}
              height={canvasH}
              className="pointer-events-none absolute inset-0"
            >
              <defs>
                <marker
                  id="tech-arrow-done"
                  markerWidth="6"
                  markerHeight="6"
                  refX="5"
                  refY="3"
                  orient="auto"
                >
                  <polygon points="0 0, 6 3, 0 6" fill="#34D399" />
                </marker>
                <marker
                  id="tech-arrow-queued"
                  markerWidth="6"
                  markerHeight="6"
                  refX="5"
                  refY="3"
                  orient="auto"
                >
                  <polygon points="0 0, 6 3, 0 6" fill="#FBBF24" />
                </marker>
                <marker
                  id="tech-arrow-idle"
                  markerWidth="6"
                  markerHeight="6"
                  refX="5"
                  refY="3"
                  orient="auto"
                >
                  <polygon points="0 0, 6 3, 0 6" fill="#475569" />
                </marker>
              </defs>

              {positionedNodes.map(({ tech, row, col }) => {
                if (!tech.requires) return null;
                const parentPos = positionedNodes.find((n) => n.tech.id === tech.requires);
                if (!parentPos) return null;

                const from = getNodeCoords(parentPos.row, parentPos.col);
                const to = getNodeCoords(row, col);
                const x1 = from.x + NODE_W;
                const y1 = from.y + NODE_H / 2;
                const x2 = to.x - 4;
                const y2 = to.y + NODE_H / 2;

                const parentDone = player.completedTechs.includes(parentPos.tech.id);
                const childDone = player.completedTechs.includes(tech.id);
                const childActiveOrQueued =
                  player.activeTechs.some((a) => a.id === tech.id) || queuedTechs.includes(tech.id);
                const isLineage = lineageIds.has(parentPos.tech.id) && lineageIds.has(tech.id);

                const stroke =
                  parentDone && childDone
                    ? '#10B981'
                    : isLineage
                      ? '#38BDF8'
                      : parentDone || childActiveOrQueued
                        ? '#F59E0B'
                        : '#334155';
                const markerEnd =
                  parentDone && childDone
                    ? 'url(#tech-arrow-done)'
                    : parentDone || childActiveOrQueued
                      ? 'url(#tech-arrow-queued)'
                      : 'url(#tech-arrow-idle)';

                // Smooth bezier curve so both horizontal and cross-row dependencies stay clean
                const midX = x1 + (x2 - x1) * 0.5;
                const d =
                  Math.abs(y1 - y2) < 2
                    ? `M ${x1} ${y1} L ${x2} ${y2}`
                    : `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;

                return (
                  <path
                    key={`edge-${parentPos.tech.id}-${tech.id}`}
                    d={d}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={isLineage || parentDone || childActiveOrQueued ? 2.4 : 1.5}
                    strokeDasharray={!parentDone && childActiveOrQueued ? '5 4' : undefined}
                    markerEnd={markerEnd}
                    opacity={isLineage || parentDone || childActiveOrQueued ? 0.98 : 0.65}
                  />
                );
              })}
            </svg>

            {/* Tech Node Cards */}
            {positionedNodes.map(({ tech, row, col }) => {
              const { x, y } = getNodeCoords(row, col);
              const status = getStatus(tech);
              const isSelected = selectedTechId === tech.id;
              const title = lang === 'ru' ? TECH_TEXT_RU[tech.id]?.title || tech.title : tech.title;
              const effect =
                lang === 'ru' ? TECH_TEXT_RU[tech.id]?.effectText || tech.effectText : tech.effectText;

              let borderClass = 'border-slate-700/80 bg-slate-900/90 hover:border-slate-500';
              if (status.isCompleted) {
                borderClass = 'border-emerald-500/70 bg-emerald-950/35 hover:border-emerald-400';
              } else if (status.activeEntry) {
                borderClass = 'border-sky-400 bg-sky-950/45 shadow-lg shadow-sky-950/50';
              } else if (status.isQueued) {
                borderClass = 'border-amber-400/75 bg-amber-950/35 hover:border-amber-300';
              } else if (status.reqCompleted) {
                borderClass = 'border-slate-500 bg-slate-900 hover:border-sky-400';
              }

              const pct = status.activeEntry
                ? Math.round(
                    ((status.activeEntry.totalDays - status.activeEntry.daysRemaining) /
                      Math.max(1, status.activeEntry.totalDays)) *
                      100
                  )
                : 0;

              return (
                <button
                  key={tech.id}
                  type="button"
                  onMouseEnter={() => setHoveredTechId(tech.id)}
                  onMouseLeave={() => setHoveredTechId(null)}
                  onClick={() => {
                    soundFx.click();
                    setSelectedTechId(tech.id);
                  }}
                  style={{
                    left: `${x}px`,
                    top: `${y}px`,
                    width: `${NODE_W}px`,
                    height: `${NODE_H}px`,
                  }}
                  className={`absolute flex flex-col justify-between rounded-xl border p-2.5 text-left transition-all cursor-pointer ${borderClass} ${
                    isSelected
                      ? 'ring-2 ring-amber-400 ring-offset-1 ring-offset-[#070E1A]'
                      : lineageIds.has(tech.id) && hoveredTechId
                        ? 'ring-1 ring-sky-400/70'
                        : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {BranchIcon(tech.category)}
                      <span className="truncate text-[12px] font-bold text-white">{title}</span>
                    </div>
                    {status.isCompleted ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    ) : status.activeEntry ? (
                      <span className="font-mono-num text-[10px] font-bold text-sky-300 shrink-0">
                        {status.activeEntry.daysRemaining}
                        {t.daysSuffix}
                      </span>
                    ) : status.isQueued ? (
                      <span className="font-mono-num text-[10px] font-bold text-amber-300 shrink-0">
                        #{status.queuePosition}
                      </span>
                    ) : !status.reqCompleted ? (
                      <Lock className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                    ) : (
                      <span className="font-mono-num text-[10px] text-slate-400 shrink-0">
                        {tech.days}
                        {t.daysSuffix}
                      </span>
                    )}
                  </div>

                  <p className="truncate text-[10px] font-medium text-emerald-300/90">{effect}</p>

                  {status.activeEntry ? (
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full bg-sky-400 transition-all"
                        style={{ width: `${Math.max(8, pct)}%` }}
                      />
                    </div>
                  ) : (
                    <div className="flex items-center justify-between text-[10px] text-slate-500">
                      <span>{branchLabel(tech.category)}</span>
                      {tech.debuffText && <span className="text-rose-400/90">±</span>}
                    </div>
                  )}
                </button>
              );
            })}
              </div>
            </div>
          </div>
        </div>

        {/* Selected Node Action Inspector */}
        <div className="border-t border-slate-800 bg-[#0C172B] px-4 py-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                {BranchIcon(selectedTech.category)}
                <h3 className="text-sm font-bold text-white">
                  {lang === 'ru' ? selectedRu?.title || selectedTech.title : selectedTech.title}
                </h3>
                <span className="text-[11px] text-slate-400">
                  · {branchLabel(selectedTech.category)} · {t.tierLabel} {selectedTech.tier} ·{' '}
                  {selectedTech.days} {t.daysSuffix}
                </span>
              </div>
              <p className="text-xs text-slate-300">
                {lang === 'ru'
                  ? selectedRu?.description || selectedTech.description
                  : selectedTech.description}
              </p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                <span className="font-semibold text-emerald-300">
                  {lang === 'ru'
                    ? selectedRu?.effectText || selectedTech.effectText
                    : selectedTech.effectText}
                </span>
                {(lang === 'ru' ? selectedRu?.debuffText : selectedTech.debuffText) && (
                  <span className="font-semibold text-rose-300">
                    · {lang === 'ru' ? selectedRu?.debuffText : selectedTech.debuffText}
                  </span>
                )}
                {reqTech && (
                  <span className="text-slate-400">
                    · {t.requiresLabel}:{' '}
                    <strong className="text-slate-200">
                      {lang === 'ru' ? TECH_TEXT_RU[reqTech.id]?.title || reqTech.title : reqTech.title}
                    </strong>
                  </span>
                )}
                {!selectedStatus.isCompleted && chainDays > selectedTech.days && (
                  <span className="font-mono-num text-amber-300">
                    · {t.chainTotalLabel}: {chainDays}
                    {t.daysSuffix}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {selectedStatus.isCompleted ? (
                <span className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/50 px-3.5 py-2 text-xs font-semibold text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{t.completedLabel}</span>
                </span>
              ) : selectedStatus.activeEntry ? (
                <button
                  type="button"
                  disabled={player.commandPoints < 15}
                  onClick={() => {
                    soundFx.click();
                    onBoostResearch(selectedTech.id);
                  }}
                  className={`flex min-h-[42px] items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
                    player.commandPoints >= 15
                      ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                      : 'cursor-not-allowed bg-slate-800 text-slate-500'
                  }`}
                >
                  <Zap className="h-3.5 w-3.5" />
                  <span>{t.boost5DaysBtn}</span>
                </button>
              ) : selectedStatus.isQueued ? (
                <button
                  type="button"
                  onClick={() => {
                    soundFx.click();
                    onUnqueueResearch(selectedTech.id);
                  }}
                  className="flex min-h-[42px] items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-950/40 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-900/50 whitespace-nowrap cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>{t.removeFromQueueBtn}</span>
                </button>
              ) : (
                <>
                  {selectedStatus.canStartNow && (
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.click();
                        onStartResearch(selectedTech.id);
                      }}
                      className="flex min-h-[42px] items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-500 whitespace-nowrap cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>{t.startResearchBtn}</span>
                    </button>
                  )}
                  {!selectedStatus.canStartNow && selectedStatus.canQueue && (
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.click();
                        onQueueResearch(selectedTech.id);
                      }}
                      className="flex min-h-[42px] items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25 whitespace-nowrap cursor-pointer"
                    >
                      <ListPlus className="h-4 w-4" />
                      <span>
                        {selectedStatus.reqCompleted ? t.queueTechBtn : t.queueWithPrereqsBtn}
                      </span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
