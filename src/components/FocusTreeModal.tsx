import React, { useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Clock,
  Compass,
  Factory,
  GitFork,
  Lock,
  Play,
  Shield,
  Sparkles,
  Swords,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { NATIONAL_FOCUSES } from '../data/gameData';
import { canStartFocus, isFocusBlockedByMutualExclusion } from '../engine/gameLogic';
import { FOCUS_TEXT_RU, Language, UI_TEXT } from '../i18n/translations';
import { FocusBranch, FocusNode, GameState } from '../types/game';
import { soundFx } from '../utils/soundFx';

interface FocusTreeModalProps {
  open: boolean;
  gameState: GameState;
  lang: Language;
  onStartFocus: (focusId: string) => void;
  onRushFocus: () => void;
  onClose: () => void;
}

interface PositionedFocus {
  node: FocusNode;
  row: number; // 0..7 fractional supported for centered non-fork nodes
  col: number; // 0..4 (Tier 1..5)
}

const NODE_LAYOUT: Record<string, { row: number; col: number }> = {
  // Economy (swimlane 0..1)
  econ_1: { row: 0.5, col: 0 },
  econ_2: { row: 0.5, col: 1 },
  econ_3: { row: 0.5, col: 2 },
  econ_4: { row: 0, col: 3 },
  econ_4b: { row: 1, col: 3 },
  econ_5: { row: 0.5, col: 4 },

  // Military (swimlane 2..3)
  mil_1: { row: 2.5, col: 0 },
  mil_2: { row: 2.5, col: 1 },
  mil_3: { row: 2, col: 2 },
  mil_3b: { row: 3, col: 2 },
  mil_4: { row: 2.5, col: 3 },
  mil_5: { row: 2.5, col: 4 },

  // Diplomacy (swimlane 4..5)
  dip_1: { row: 4.5, col: 0 },
  dip_2: { row: 4.5, col: 1 },
  dip_3: { row: 4, col: 2 },
  dip_3b: { row: 5, col: 2 },
  dip_4: { row: 4.5, col: 3 },
  dip_5: { row: 4.5, col: 4 },

  // Special Ops (swimlane 6..7)
  spec_1: { row: 6.5, col: 0 },
  spec_2: { row: 6.5, col: 1 },
  spec_3: { row: 6, col: 2 },
  spec_3b: { row: 7, col: 2 },
  spec_4: { row: 6.5, col: 3 },
  spec_5: { row: 6.5, col: 4 },
};

const FORK_PAIRS: Array<[string, string]> = [
  ['econ_4', 'econ_4b'],
  ['mil_3', 'mil_3b'],
  ['dip_3', 'dip_3b'],
  ['spec_3', 'spec_3b'],
];

const NODE_W = 210;
const NODE_H = 82;
const COL_STEP = 258;
const ROW_STEP = 98;
const PAD_X = 24;
const PAD_Y = 20;

export const FocusTreeModal: React.FC<FocusTreeModalProps> = ({
  open,
  gameState,
  lang,
  onStartFocus,
  onRushFocus,
  onClose,
}) => {
  const t = UI_TEXT[lang];
  const player = gameState.nations[gameState.playerNationId];

  const [selectedFocusId, setSelectedFocusId] = useState<string>(
    () => player?.activeFocus?.id || NATIONAL_FOCUSES[0].id
  );
  const [hoveredFocusId, setHoveredFocusId] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(1);

  const positioned = useMemo<PositionedFocus[]>(() => {
    return NATIONAL_FOCUSES.map((node) => {
      const pos = NODE_LAYOUT[node.id] || { row: 0, col: node.tier - 1 };
      return { node, row: pos.row, col: pos.col };
    });
  }, []);

  const focusNodeId = hoveredFocusId || selectedFocusId;

  // Build ancestor & descendant lineage set for crisp visual tracing
  const lineageIds = useMemo(() => {
    const related = new Set<string>();
    if (!focusNodeId) return related;
    related.add(focusNodeId);

    const walkAncestors = (id: string) => {
      const n = NATIONAL_FOCUSES.find((f) => f.id === id);
      if (!n) return;
      const parents = [...(n.requires ? [n.requires] : []), ...(n.requiresAny || [])];
      for (const pid of parents) {
        if (!related.has(pid)) {
          related.add(pid);
          walkAncestors(pid);
        }
      }
    };

    const walkDescendants = (id: string) => {
      for (const child of NATIONAL_FOCUSES) {
        const parents = [...(child.requires ? [child.requires] : []), ...(child.requiresAny || [])];
        if (parents.includes(id) && !related.has(child.id)) {
          related.add(child.id);
          walkDescendants(child.id);
        }
      }
    };

    walkAncestors(focusNodeId);
    walkDescendants(focusNodeId);
    return related;
  }, [focusNodeId]);

  if (!player) return null;

  const canvasW = PAD_X * 2 + 4 * COL_STEP + NODE_W;
  const canvasH = PAD_Y * 2 + 7 * ROW_STEP + NODE_H;

  const getCoords = (row: number, col: number) => ({
    x: PAD_X + col * COL_STEP,
    y: PAD_Y + row * ROW_STEP,
  });

  const branchMeta: Record<
    FocusBranch,
    { label: string; icon: React.ReactNode; laneBg: string; border: string; accent: string }
  > = {
    economy: {
      label: t.branchEconomy,
      icon: <Factory className="h-3.5 w-3.5 text-amber-400 shrink-0" />,
      laneBg: 'border-amber-500/20 bg-amber-950/10',
      border: 'border-amber-500/60',
      accent: 'text-amber-300',
    },
    military: {
      label: t.branchMilitary,
      icon: <Swords className="h-3.5 w-3.5 text-rose-400 shrink-0" />,
      laneBg: 'border-rose-500/20 bg-rose-950/10',
      border: 'border-rose-500/60',
      accent: 'text-rose-300',
    },
    diplomacy: {
      label: t.branchDiplomacy,
      icon: <Compass className="h-3.5 w-3.5 text-sky-400 shrink-0" />,
      laneBg: 'border-sky-500/20 bg-sky-950/10',
      border: 'border-sky-500/60',
      accent: 'text-sky-300',
    },
    special: {
      label: t.branchSpecial,
      icon: <Sparkles className="h-3.5 w-3.5 text-violet-400 shrink-0" />,
      laneBg: 'border-violet-500/20 bg-violet-950/10',
      border: 'border-violet-500/60',
      accent: 'text-violet-300',
    },
  };

  const selectedNode = NATIONAL_FOCUSES.find((f) => f.id === selectedFocusId) || NATIONAL_FOCUSES[0];
  const selectedRu = FOCUS_TEXT_RU[selectedNode.id];
  const selectedDone = player.completedFocuses.includes(selectedNode.id);
  const selectedActive = player.activeFocus?.id === selectedNode.id;
  const selectedExclusiveBlocker = isFocusBlockedByMutualExclusion(player, selectedNode);
  const selectedCanStart = canStartFocus(player, selectedNode);

  const selectedParents = [
    ...(selectedNode.requires ? [selectedNode.requires] : []),
    ...(selectedNode.requiresAny || []),
  ]
    .map((pid) => NATIONAL_FOCUSES.find((f) => f.id === pid))
    .filter((x): x is FocusNode => Boolean(x));

  const getTitle = (node: FocusNode) =>
    lang === 'ru' ? FOCUS_TEXT_RU[node.id]?.title || node.title : node.title;
  const getReward = (node: FocusNode) =>
    lang === 'ru' ? FOCUS_TEXT_RU[node.id]?.rewardText || node.rewardText : node.rewardText;
  const getTag = (node: FocusNode) =>
    lang === 'ru'
      ? FOCUS_TEXT_RU[node.id]?.strategicTag || node.strategicTag
      : node.strategicTag;

  const activeFocusNode = player.activeFocus
    ? NATIONAL_FOCUSES.find((f) => f.id === player.activeFocus?.id) || null
    : null;
  const activePct = player.activeFocus
    ? Math.min(
        100,
        Math.round(
          ((player.activeFocus.totalDays - player.activeFocus.daysRemaining) /
            Math.max(1, player.activeFocus.totalDays)) *
            100
        )
      )
    : 0;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="focus-tree-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/92 md:bg-slate-950/85 p-2 sm:p-4 md:backdrop-blur-sm"
        >
          <motion.div
            key="focus-tree-dialog"
            role="dialog"
            aria-modal="true"
            aria-label={t.focusTreeModalTitle}
            initial={{ opacity: 0, scale: 0.92, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28, mass: 0.85 }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-[94dvh] sm:h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-violet-500/35 bg-[#090F1E] shadow-2xl"
          >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#0D162B] px-4 py-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-violet-500/45 bg-violet-500/15 text-violet-300">
                  <Shield className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-display text-lg sm:text-xl font-bold text-white truncate">
                      {t.focusTreeModalTitle}
                    </h2>
                    <span className="font-mono-num text-[11px] font-semibold text-violet-300">
                      {player.completedFocuses.length}/{NATIONAL_FOCUSES.length}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 truncate">{t.focusTreeModalSub}</p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {/* Zoom controls */}
                <div className="hidden sm:flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900/90 p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.click();
                      setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))));
                    }}
                    aria-label="Zoom out"
                    className="flex h-7 w-7 items-center justify-center rounded text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoom(1)}
                    className="px-2 font-mono-num font-semibold text-slate-200 hover:text-amber-300 cursor-pointer"
                  >
                    {Math.round(zoom * 100)}%
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.click();
                      setZoom((z) => Math.min(1.2, Number((z + 0.15).toFixed(2))));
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

            {/* Active Focus Status Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-[#0A1224] px-4 py-2 text-xs">
              {player.activeFocus && activeFocusNode ? (
                <div className="flex flex-1 flex-wrap items-center gap-3 min-w-0">
                  <div className="flex items-center gap-1.5 text-violet-300 font-semibold whitespace-nowrap">
                    <Clock className="h-3.5 w-3.5 animate-pulse shrink-0" />
                    <span>{t.focusActiveBadge}:</span>
                    <button
                      type="button"
                      onClick={() => setSelectedFocusId(activeFocusNode.id)}
                      className="text-white underline decoration-violet-400/50 hover:text-amber-300 cursor-pointer"
                    >
                      {getTitle(activeFocusNode)}
                    </button>
                  </div>
                  <div className="flex items-center gap-2 flex-1 min-w-[140px] max-w-xs">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full bg-violet-400 transition-all duration-300"
                        style={{ width: `${Math.max(8, activePct)}%` }}
                      />
                    </div>
                    <span className="font-mono-num text-[11px] font-bold text-violet-200 whitespace-nowrap">
                      {player.activeFocus.daysRemaining}
                      {t.daysSuffix}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={player.commandPoints < 20}
                    onClick={() => {
                      soundFx.click();
                      onRushFocus();
                    }}
                    className={`flex h-7 items-center gap-1 rounded-md px-2.5 text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                      player.commandPoints >= 20
                        ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                        : 'cursor-not-allowed bg-slate-800 text-slate-500'
                    }`}
                  >
                    <Zap className="h-3 w-3" />
                    <span>{t.rushFocusBtn}</span>
                  </button>
                </div>
              ) : (
                <span className="text-[11px] text-slate-400">{t.focusPathHint}</span>
              )}

              {/* Branch completion counters */}
              <div className="hidden lg:flex items-center gap-3 text-[11px] font-mono-num">
                {(['economy', 'military', 'diplomacy', 'special'] as FocusBranch[]).map((branch) => {
                  const total = NATIONAL_FOCUSES.filter((f) => f.branch === branch).length;
                  const done = NATIONAL_FOCUSES.filter(
                    (f) => f.branch === branch && player.completedFocuses.includes(f.id)
                  ).length;
                  return (
                    <span key={branch} className="flex items-center gap-1 text-slate-300">
                      {branchMeta[branch].icon}
                      <span>
                        {done}/{total}
                      </span>
                    </span>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Interactive Tree Graph */}
            <div className="relative flex-1 overflow-auto bg-[#060C18] p-2 sm:p-4">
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
                  {/* Tier Column Headers */}
                  <div className="mb-2 flex items-center text-[11px] font-semibold uppercase tracking-widest text-slate-500">
                    {[1, 2, 3, 4, 5].map((tier, idx) => (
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
                          {tier === 1
                            ? '1939'
                            : tier === 2
                              ? '1940'
                              : tier === 3
                                ? 'FORK'
                                : tier === 4
                                  ? 'CORE'
                                  : 'APEX'}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div
                    style={{ width: `${canvasW}px`, height: `${canvasH}px` }}
                    className="relative select-none"
                  >
                    {/* 4 Branch Swimlanes */}
                    {(['economy', 'military', 'diplomacy', 'special'] as FocusBranch[]).map(
                      (branch, laneIdx) => (
                        <div
                          key={branch}
                          style={{
                            left: 6,
                            right: 6,
                            top: 8 + laneIdx * 2 * ROW_STEP,
                            height: 2 * ROW_STEP - 10,
                          }}
                          className={`pointer-events-none absolute rounded-xl border ${branchMeta[branch].laneBg}`}
                        >
                          <div className="flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            {branchMeta[branch].icon}
                            <span>{branchMeta[branch].label}</span>
                          </div>
                        </div>
                      )
                    )}

                    {/* SVG Dependency & Mutual Exclusivity Connectors */}
                    <svg
                      width={canvasW}
                      height={canvasH}
                      className="pointer-events-none absolute inset-0"
                    >
                      <defs>
                        <marker
                          id="focus-arrow-done"
                          markerWidth="6"
                          markerHeight="6"
                          refX="5"
                          refY="3"
                          orient="auto"
                        >
                          <polygon points="0 0, 6 3, 0 6" fill="#34D399" />
                        </marker>
                        <marker
                          id="focus-arrow-active"
                          markerWidth="6"
                          markerHeight="6"
                          refX="5"
                          refY="3"
                          orient="auto"
                        >
                          <polygon points="0 0, 6 3, 0 6" fill="#A78BFA" />
                        </marker>
                        <marker
                          id="focus-arrow-idle"
                          markerWidth="6"
                          markerHeight="6"
                          refX="5"
                          refY="3"
                          orient="auto"
                        >
                          <polygon points="0 0, 6 3, 0 6" fill="#475569" />
                        </marker>
                      </defs>

                      {positioned.map(({ node, row, col }) => {
                        const parentIds = [
                          ...(node.requires ? [node.requires] : []),
                          ...(node.requiresAny || []),
                        ];
                        return parentIds.map((pid) => {
                          const parentPos = positioned.find((n) => n.node.id === pid);
                          if (!parentPos) return null;

                          const from = getCoords(parentPos.row, parentPos.col);
                          const to = getCoords(row, col);
                          const x1 = from.x + NODE_W;
                          const y1 = from.y + NODE_H / 2;
                          const x2 = to.x - 4;
                          const y2 = to.y + NODE_H / 2;

                          const parentDone = player.completedFocuses.includes(pid);
                          const childDone = player.completedFocuses.includes(node.id);
                          const childActive = player.activeFocus?.id === node.id;
                          const childBlocked = Boolean(isFocusBlockedByMutualExclusion(player, node));
                          const isLineage = lineageIds.has(pid) && lineageIds.has(node.id);

                          const stroke =
                            parentDone && childDone
                              ? '#10B981'
                              : childBlocked
                                ? '#334155'
                                : childActive
                                  ? '#A78BFA'
                                  : isLineage
                                    ? '#F59E0B'
                                    : parentDone
                                      ? '#38BDF8'
                                      : '#334155';

                          const markerEnd =
                            parentDone && childDone
                              ? 'url(#focus-arrow-done)'
                              : childActive
                                ? 'url(#focus-arrow-active)'
                                : 'url(#focus-arrow-idle)';

                          const midX = x1 + (x2 - x1) * 0.5;
                          const d =
                            Math.abs(y1 - y2) < 2
                              ? `M ${x1} ${y1} L ${x2} ${y2}`
                              : `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;

                          return (
                            <path
                              key={`edge-${pid}-${node.id}`}
                              d={d}
                              fill="none"
                              stroke={stroke}
                              strokeWidth={isLineage || childDone || childActive ? 2.4 : 1.5}
                              strokeDasharray={
                                node.requiresAny && !(parentDone && childDone) ? '5 4' : undefined
                              }
                              markerEnd={markerEnd}
                              opacity={childBlocked ? 0.35 : isLineage || parentDone ? 0.95 : 0.65}
                            />
                          );
                        });
                      })}

                      {/* Mutually Exclusive Fork Indicators between stacked pairs */}
                      {FORK_PAIRS.map(([aId, bId]) => {
                        const aPos = positioned.find((p) => p.node.id === aId);
                        const bPos = positioned.find((p) => p.node.id === bId);
                        if (!aPos || !bPos) return null;
                        const aCoord = getCoords(aPos.row, aPos.col);
                        const bCoord = getCoords(bPos.row, bPos.col);
                        const cx = aCoord.x + NODE_W / 2;
                        const yTop = aCoord.y + NODE_H;
                        const yBot = bCoord.y;
                        const midY = (yTop + yBot) / 2;
                        return (
                          <g key={`fork-${aId}-${bId}`}>
                            <line
                              x1={cx}
                              y1={yTop}
                              x2={cx}
                              y2={yBot}
                              stroke="#F43F5E"
                              strokeWidth={1.6}
                              strokeDasharray="3 3"
                              opacity={0.75}
                            />
                            <circle cx={cx} cy={midY} r={9} fill="#1E1B4B" stroke="#F43F5E" strokeWidth={1.4} />
                          </g>
                        );
                      })}
                    </svg>

                    {/* Mutually Exclusive Icon Labels Centered Over Fork Circles */}
                    {FORK_PAIRS.map(([aId, bId]) => {
                      const aPos = positioned.find((p) => p.node.id === aId);
                      const bPos = positioned.find((p) => p.node.id === bId);
                      if (!aPos || !bPos) return null;
                      const aCoord = getCoords(aPos.row, aPos.col);
                      const bCoord = getCoords(bPos.row, bPos.col);
                      const cx = aCoord.x + NODE_W / 2;
                      const midY = (aCoord.y + NODE_H + bCoord.y) / 2;
                      return (
                        <div
                          key={`fork-icon-${aId}-${bId}`}
                          title={t.focusMutuallyExclusiveBadge}
                          style={{ left: `${cx - 8}px`, top: `${midY - 8}px` }}
                          className="pointer-events-none absolute flex h-4 w-4 items-center justify-center text-rose-300"
                        >
                          <GitFork className="h-3 w-3" />
                        </div>
                      );
                    })}

                    {/* Focus Node Cards */}
                    {positioned.map(({ node, row, col }) => {
                      const { x, y } = getCoords(row, col);
                      const done = player.completedFocuses.includes(node.id);
                      const active = player.activeFocus?.id === node.id;
                      const blockedByRival = isFocusBlockedByMutualExclusion(player, node);
                      const available = canStartFocus(player, node);
                      const isSelected = selectedFocusId === node.id;
                      const isInLineage = lineageIds.has(node.id);

                      let cardClass = 'border-slate-700/80 bg-slate-900/90 hover:border-slate-500';
                      if (done) {
                        cardClass = 'border-emerald-500/75 bg-emerald-950/35 hover:border-emerald-400';
                      } else if (active) {
                        cardClass = 'border-violet-400 bg-violet-950/50 shadow-lg shadow-violet-950/50';
                      } else if (blockedByRival) {
                        cardClass = 'border-rose-900/50 bg-slate-950/75 opacity-55';
                      } else if (available) {
                        cardClass = 'border-amber-400/75 bg-slate-900 hover:border-amber-300';
                      }

                      return (
                        <button
                          key={node.id}
                          type="button"
                          onMouseEnter={() => setHoveredFocusId(node.id)}
                          onMouseLeave={() => setHoveredFocusId(null)}
                          onClick={() => {
                            soundFx.click();
                            setSelectedFocusId(node.id);
                          }}
                          style={{
                            left: `${x}px`,
                            top: `${y}px`,
                            width: `${NODE_W}px`,
                            height: `${NODE_H}px`,
                          }}
                          className={`absolute flex flex-col justify-between rounded-xl border p-2.5 text-left transition-all cursor-pointer ${cardClass} ${
                            isSelected
                              ? 'ring-2 ring-amber-400 ring-offset-1 ring-offset-[#060C18]'
                              : isInLineage && hoveredFocusId
                                ? 'ring-1 ring-sky-400/60'
                                : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-1.5">
                            <div className="flex items-center gap-1.5 min-w-0">
                              {branchMeta[node.branch].icon}
                              <span className="truncate text-[12px] font-bold text-white">
                                {getTitle(node)}
                              </span>
                            </div>
                            {done ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                            ) : active && player.activeFocus ? (
                              <span className="font-mono-num text-[10px] font-bold text-violet-300 shrink-0">
                                {player.activeFocus.daysRemaining}
                                {t.daysSuffix}
                              </span>
                            ) : blockedByRival ? (
                              <Ban className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                            ) : !available ? (
                              <Lock className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                            ) : (
                              <span className="font-mono-num text-[10px] font-semibold text-amber-300 shrink-0">
                                {node.days}
                                {t.daysSuffix}
                              </span>
                            )}
                          </div>

                          <p className="truncate text-[10px] font-medium text-emerald-300/90">
                            {getReward(node)}
                          </p>

                          {active ? (
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                              <div
                                className="h-full bg-violet-400 transition-all"
                                style={{ width: `${Math.max(8, activePct)}%` }}
                              />
                            </div>
                          ) : (
                            <div className="flex items-center justify-between text-[9px] uppercase tracking-wider">
                              <span className={branchMeta[node.branch].accent}>
                                {getTag(node) || branchMeta[node.branch].label}
                              </span>
                              {node.mutuallyExclusiveWith && (
                                <span className="text-rose-300/90 font-semibold">⇄</span>
                              )}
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
            <div className="border-t border-slate-800 bg-[#0D162B] px-4 py-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {branchMeta[selectedNode.branch].icon}
                    <h3 className="text-sm font-bold text-white">{getTitle(selectedNode)}</h3>
                    {getTag(selectedNode) && (
                      <span className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-amber-300">
                        {getTag(selectedNode)}
                      </span>
                    )}
                    {selectedNode.mutuallyExclusiveWith && (
                      <span className="rounded border border-rose-500/40 bg-rose-950/40 px-1.5 py-0.5 text-[10px] font-semibold text-rose-200">
                        ⇄ {t.focusMutuallyExclusiveBadge}
                      </span>
                    )}
                    <span className="text-[11px] text-slate-400 font-mono-num">
                      · {t.tierLabel} {selectedNode.tier} · {selectedNode.days} {t.daysSuffix}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300">
                    {lang === 'ru'
                      ? selectedRu?.description || selectedNode.description
                      : selectedNode.description}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                    <span className="font-semibold text-emerald-300">
                      {getReward(selectedNode)}
                    </span>
                    {selectedParents.length > 0 && (
                      <span className="text-slate-400">
                        · {selectedNode.requiresAny ? t.focusRequiresAnyLabel : `${t.requiresLabel}:`}{' '}
                        <strong className="text-slate-200">
                          {selectedParents.map((p) => getTitle(p)).join(' / ')}
                        </strong>
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {selectedDone ? (
                    <span className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/50 px-3.5 py-2 text-xs font-semibold text-emerald-300">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{t.completedLabel}</span>
                    </span>
                  ) : selectedActive ? (
                    <button
                      type="button"
                      disabled={player.commandPoints < 20}
                      onClick={() => {
                        soundFx.click();
                        onRushFocus();
                      }}
                      className={`flex min-h-[42px] items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
                        player.commandPoints >= 20
                          ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                          : 'cursor-not-allowed bg-slate-800 text-slate-500'
                      }`}
                    >
                      <Zap className="h-3.5 w-3.5" />
                      <span>{t.rushFocusBtn}</span>
                    </button>
                  ) : selectedExclusiveBlocker ? (
                    <span className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-950/40 px-3.5 py-2 text-xs font-semibold text-rose-200">
                      <Ban className="h-4 w-4" />
                      <span>{t.focusLockedByChoice}</span>
                    </span>
                  ) : selectedCanStart ? (
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.order();
                        onStartFocus(selectedNode.id);
                      }}
                      className="flex min-h-[42px] items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-bold text-white hover:bg-violet-500 whitespace-nowrap cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5 fill-white" />
                      <span>{t.focusStartBtn}</span>
                    </button>
                  ) : (
                    <span className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-400">
                      <Lock className="h-3.5 w-3.5" />
                      <span>{t.locked}</span>
                    </span>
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
