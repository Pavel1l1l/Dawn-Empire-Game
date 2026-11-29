import React from 'react';
import { ChevronRight, Compass, Factory, Handshake, Shield } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Language, NATION_TEXT_RU, UI_TEXT } from '../i18n/translations';
import { ActiveMiniEvent, NationState } from '../types/game';
import { soundFx } from '../utils/soundFx';
import { NationFlagBadge } from './NationFlagBadge';

interface MiniEventModalProps {
  lang: Language;
  event: ActiveMiniEvent | null;
  playerNation: NationState;
  onChoose: (optionId: string) => void;
}

const OPTION_TONE_STYLES = {
  amber: {
    card: 'border-amber-500/40 bg-amber-950/20 hover:border-amber-400 hover:bg-amber-950/35',
    summary: 'text-amber-300',
    arrow: 'text-amber-400',
  },
  emerald: {
    card: 'border-emerald-500/40 bg-emerald-950/20 hover:border-emerald-400 hover:bg-emerald-950/35',
    summary: 'text-emerald-300',
    arrow: 'text-emerald-400',
  },
  sky: {
    card: 'border-sky-500/40 bg-sky-950/20 hover:border-sky-400 hover:bg-sky-950/35',
    summary: 'text-sky-300',
    arrow: 'text-sky-400',
  },
  rose: {
    card: 'border-rose-500/40 bg-rose-950/20 hover:border-rose-400 hover:bg-rose-950/35',
    summary: 'text-rose-300',
    arrow: 'text-rose-400',
  },
} as const;

export const MiniEventModal: React.FC<MiniEventModalProps> = ({
  lang,
  event,
  playerNation,
  onChoose,
}) => {
  const t = UI_TEXT[lang];
  const nationName =
    lang === 'ru' ? NATION_TEXT_RU[playerNation.id]?.name || playerNation.name : playerNation.name;

  return (
    <AnimatePresence>
      {event && (() => {
        const title = lang === 'ru' ? event.ruTitle : event.title;
        const description = lang === 'ru' ? event.ruDescription : event.description;
        const highlightTag = lang === 'ru' ? event.ruHighlightTag : event.highlightTag;

        const categoryLabel =
          event.category === 'economy'
            ? t.miniEventCategoryEconomy
            : event.category === 'military'
              ? t.miniEventCategoryMilitary
              : event.category === 'diplomacy'
                ? t.miniEventCategoryDiplomacy
                : t.miniEventCategoryInternal;

        const CategoryIcon =
          event.category === 'economy'
            ? Factory
            : event.category === 'military'
              ? Shield
              : event.category === 'diplomacy'
                ? Handshake
                : Compass;

        const headerAccent =
          event.category === 'economy'
            ? 'text-amber-300'
            : event.category === 'military'
              ? 'text-emerald-300'
              : event.category === 'diplomacy'
                ? 'text-sky-300'
                : 'text-amber-200';

        return (
          <motion.div
            key={`mini-event-backdrop-${event.id}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/88 md:bg-slate-950/68 p-4 md:backdrop-blur-[2px]"
          >
            <motion.div
              key={`mini-event-card-${event.id}`}
              role="dialog"
              aria-modal="true"
              initial={{ opacity: 0, scale: 0.9, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 10 }}
              transition={{ type: 'spring', stiffness: 390, damping: 25, mass: 0.85 }}
              className="w-full max-w-md overflow-hidden rounded-2xl border border-amber-500/45 bg-[#0F172A]/98 shadow-2xl"
            >
              {/* Subtle Dawn Empires top highlight strip */}
              <div className="h-1.5 w-full bg-gradient-to-r from-amber-500 via-amber-300 to-sky-400" />

              <div className="p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <motion.div
                    initial={{ scale: 0.65, rotate: -10 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', stiffness: 450, damping: 20, delay: 0.05 }}
                    className="shrink-0"
                  >
                    <NationFlagBadge
                      nationId={playerNation.id}
                      flagCode={playerNation.flagCode}
                      name={nationName}
                      color={playerNation.color}
                      borderColor={playerNation.borderColor}
                      sizeClass="h-10 w-10"
                      roundedClass="rounded-xl"
                      textClass="text-xs font-bold"
                    />
                  </motion.div>

                  <div className="min-w-0 flex-1">
                    <div className={`flex flex-wrap items-center gap-1.5 text-[11px] font-semibold ${headerAccent}`}>
                      <CategoryIcon className="h-3.5 w-3.5 shrink-0" />
                      <span>{categoryLabel}</span>
                      <span className="text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-300">{highlightTag}</span>
                      <span className="text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-400">{nationName}</span>
                    </div>

                    <h2 className="mt-1 font-display text-xl font-bold tracking-wide text-white text-balance">
                      {title}
                    </h2>
                  </div>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-slate-200">{description}</p>

                <div className="mt-4 space-y-2">
                  {event.options.map((opt, idx) => {
                    const style = OPTION_TONE_STYLES[opt.tone];
                    const optLabel = lang === 'ru' ? opt.ruLabel : opt.label;
                    const optSummary = lang === 'ru' ? opt.ruEffectSummary : opt.effectSummary;
                    return (
                      <motion.button
                        key={opt.id}
                        type="button"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2, delay: 0.06 + idx * 0.05 }}
                        whileHover={{ x: 2 }}
                        whileTap={{ scale: 0.985 }}
                        onClick={() => {
                          soundFx.order();
                          onChoose(opt.id);
                        }}
                        className={`group flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${style.card}`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white group-hover:text-amber-100">
                            {optLabel}
                          </p>
                          <p className={`mt-0.5 font-mono-num text-[11px] font-semibold ${style.summary}`}>
                            {optSummary}
                          </p>
                        </div>
                        <ChevronRight
                          className={`h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5 ${style.arrow}`}
                        />
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          </motion.div>
        );
      })()}
    </AnimatePresence>
  );
};
