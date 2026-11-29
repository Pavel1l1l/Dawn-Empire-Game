import React from 'react';
import { Keyboard, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Language, UI_TEXT } from '../i18n/translations';
import { soundFx } from '../utils/soundFx';

interface ShortcutsModalProps {
  open: boolean;
  lang: Language;
  onClose: () => void;
}

interface ShortcutRow {
  keys: string[];
  label: string;
}

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ open, lang, onClose }) => {
  const t = UI_TEXT[lang];

  const groups: Array<{ title: string; rows: ShortcutRow[] }> = [
    {
      title: t.shortcutsTimeNav,
      rows: [
        { keys: ['Space'], label: t.scPausePlay },
        { keys: ['1', '2', '3'], label: t.scSpeedSet },
        { keys: ['W A S D', 'Arrows'], label: t.scPanMap },
        { keys: ['+', '-', '0'], label: t.scZoomMap },
        { keys: ['C'], label: t.scCenterCapital },
      ],
    },
    {
      title: t.shortcutsPanels,
      rows: [
        { keys: ['Q'], label: t.scToggleCabinet },
        { keys: ['B'], label: t.scToggleBuild },
        { keys: ['N'], label: t.scToggleFleet },
        { keys: ['F'], label: t.scToggleFocus },
        { keys: ['T'], label: t.scToggleTech },
        { keys: ['P'], label: t.scToggleDiplomacy },
        { keys: ['L'], label: t.scToggleBattleLog },
      ],
    },
    {
      title: t.shortcutsOrders,
      rows: [
        { keys: ['M'], label: t.scCycleMapMode },
        { keys: ['G'], label: t.scToggleAutoFront },
        { keys: ['H'], label: t.scHaltDivisions },
        { keys: ['K', '?'], label: t.scOpenShortcuts },
        { keys: ['Esc'], label: t.scEscapeClose },
      ],
    },
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="shortcuts-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/92 md:bg-slate-950/80 p-4 md:backdrop-blur-sm"
        >
          <motion.div
            key="shortcuts-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="shortcuts-modal-title"
            initial={{ opacity: 0, scale: 0.92, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28, mass: 0.85 }}
            className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-700 bg-[#0F172A] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-5 py-4 sm:px-6">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-500/15 text-amber-300">
                  <Keyboard className="h-4.5 w-4.5" />
                </span>
                <div>
                  <h2
                    id="shortcuts-modal-title"
                    className="font-display text-2xl font-bold text-white"
                  >
                    {t.shortcutsTitle}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">{t.shortcutsSubtitle}</p>
                </div>
              </div>
              <button
                type="button"
                aria-label={t.close}
                onClick={() => {
                  soundFx.click();
                  onClose();
                }}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="grid grid-cols-1 gap-4 overflow-y-auto p-5 sm:p-6 md:grid-cols-2">
              {groups.map((group, idx) => (
                <section
                  key={group.title}
                  className={`rounded-xl border border-slate-800 bg-slate-900/75 p-4 ${
                    idx === 2 ? 'md:col-span-2' : ''
                  }`}
                >
                  <h3 className="mb-3 text-[11px] font-bold uppercase tracking-wider text-amber-400">
                    {group.title}
                  </h3>
                  <div
                    className={`grid gap-2.5 ${
                      idx === 2 ? 'grid-cols-1 md:grid-cols-2 md:gap-x-6' : 'grid-cols-1'
                    }`}
                  >
                    {group.rows.map((row) => (
                      <div
                        key={row.label}
                        className="flex items-center justify-between gap-3 border-b border-slate-800/70 pb-2 last:border-b-0 last:pb-0"
                      >
                        <span className="text-xs text-slate-200">{row.label}</span>
                        <span className="flex items-center gap-1 shrink-0">
                          {row.keys.map((k) => (
                            <kbd
                              key={k}
                              className="inline-flex min-w-[26px] items-center justify-center rounded border border-slate-600 bg-slate-800 px-1.5 py-0.5 font-mono-num text-[11px] font-semibold text-amber-200 shadow-inner whitespace-nowrap"
                            >
                              {k}
                            </kbd>
                          ))}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>

            {/* Footer */}
            <div className="flex justify-end border-t border-slate-800 px-5 py-3.5 sm:px-6">
              <button
                type="button"
                onClick={() => {
                  soundFx.click();
                  onClose();
                }}
                className="min-h-[40px] rounded-lg bg-slate-800 px-5 py-2 text-xs font-semibold text-slate-100 border border-slate-700 hover:bg-slate-700 cursor-pointer"
              >
                {t.close}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
