import React, { memo, useState } from 'react';
import { ChevronDown, ChevronUp, Radio } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Language, UI_TEXT } from '../i18n/translations';
import { NewsBulletin } from '../types/game';

interface NewsTickerProps {
  lang: Language;
  newsFeed: NewsBulletin[];
}

export const NewsTicker: React.FC<NewsTickerProps> = memo(({ lang, newsFeed }) => {
  const t = UI_TEXT[lang];
  const [expanded, setExpanded] = useState(false);

  const latest = newsFeed[0];
  const headline = latest ? (lang === 'ru' ? latest.ru : latest.en) : t.noNewsYet;
  const tone = latest?.tone || 'info';

  const toneIconColor =
    tone === 'danger'
      ? 'text-rose-400'
      : tone === 'warning'
        ? 'text-amber-400'
        : tone === 'victory'
          ? 'text-emerald-400'
          : 'text-sky-400';

  const toneTextColor =
    tone === 'danger'
      ? 'text-rose-200'
      : tone === 'warning'
        ? 'text-amber-100'
        : tone === 'victory'
          ? 'text-emerald-200'
          : 'text-slate-100';

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="pointer-events-auto absolute top-2 left-2 right-2 z-20 md:top-2.5 md:left-1/2 md:right-auto md:-translate-x-1/2 md:w-[min(36rem,calc(100%-13rem))]"
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center gap-2.5 rounded-lg border border-slate-700/90 bg-slate-950/92 px-3 py-1.5 text-left shadow-xl transition-colors hover:border-slate-500 cursor-pointer"
      >
        <Radio className={`h-4 w-4 shrink-0 ${toneIconColor}`} />
        <span className="shrink-0 font-display text-xs font-bold tracking-wider uppercase text-slate-400 whitespace-nowrap">
          {t.newsLabel}
        </span>
        <span className="h-3.5 w-px shrink-0 bg-slate-700" />
        <div className="min-w-0 flex-1 overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.p
              key={latest?.id || 'empty'}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className={`truncate text-xs font-medium ${toneTextColor}`}
              title={headline}
            >
              {headline}
            </motion.p>
          </AnimatePresence>
        </div>
        {newsFeed.length > 1 && (
          <span className="shrink-0 text-slate-400">
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </span>
        )}
      </button>

      <AnimatePresence>
        {expanded && newsFeed.length > 1 && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="mt-1.5 rounded-lg border border-slate-700/90 bg-slate-950/98 p-2.5 shadow-2xl"
          >
            <ul className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
              {newsFeed.slice(0, 7).map((item) => {
                const text = lang === 'ru' ? item.ru : item.en;
                const itemColor =
                  item.tone === 'danger'
                    ? 'text-rose-300'
                    : item.tone === 'warning'
                      ? 'text-amber-200'
                      : item.tone === 'victory'
                        ? 'text-emerald-300'
                        : 'text-slate-300';
                return (
                  <li key={item.id} className="flex items-start gap-2 text-xs leading-snug">
                    <span className="font-mono-num shrink-0 text-[11px] font-semibold text-slate-500">
                      {lang === 'ru' ? `Д${item.day}` : `D${item.day}`}
                    </span>
                    <span className={itemColor}>{text}</span>
                  </li>
                );
              })}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});
