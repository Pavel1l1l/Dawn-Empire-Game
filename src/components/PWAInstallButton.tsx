import React, { useState } from 'react';
import { CheckCircle2, Download, Monitor, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Language, UI_TEXT } from '../i18n/translations';
import { soundFx } from '../utils/soundFx';

interface PWAInstallButtonProps {
  lang: Language;
  variant?: 'header' | 'card' | 'menu';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  lang,
  variant = 'header',
}) => {
  const { canNativeInstall, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [hintOpen, setHintOpen] = useState(false);
  const t = UI_TEXT[lang];

  if (isInstalled) {
    if (variant === 'header') return null;
    return (
      <span className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/35 px-3 py-1.5 text-xs font-semibold text-emerald-300 whitespace-nowrap shrink-0">
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
        <span>{t.pwaInstalledLabel}</span>
      </span>
    );
  }

  const handleClick = async () => {
    soundFx.click();
    if (canNativeInstall) {
      const outcome = await promptInstall();
      if (outcome === 'unavailable') {
        setHintOpen(true);
      }
      return;
    }
    setHintOpen(true);
  };

  const buttonClasses =
    variant === 'menu'
      ? 'flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-sky-500/45 bg-sky-950/35 px-4 py-2.5 text-sm font-semibold text-sky-200 transition-colors hover:border-sky-400 hover:bg-sky-900/50 whitespace-nowrap shrink-0 cursor-pointer'
      : variant === 'card'
        ? 'flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-sky-500/45 bg-sky-950/40 px-4 py-2 text-xs font-semibold text-sky-100 transition-colors hover:border-sky-400 hover:bg-sky-900/50 whitespace-nowrap shrink-0 cursor-pointer'
        : 'hidden sm:inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-sky-500/45 bg-sky-950/40 px-3 py-1.5 text-xs font-semibold text-sky-200 transition-colors hover:border-sky-400 hover:bg-sky-900/55 whitespace-nowrap shrink-0 cursor-pointer';

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClasses}>
        {variant === 'header' ? (
          <Monitor className="h-3.5 w-3.5 text-sky-400 shrink-0" />
        ) : (
          <Download className="h-4 w-4 text-sky-400 shrink-0" />
        )}
        <span>{t.pwaInstallBtn}</span>
      </button>

      <AnimatePresence>
        {hintOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setHintOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 md:bg-slate-950/75 p-4 md:backdrop-blur-sm"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="pwa-install-hint-title"
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl border border-sky-500/40 bg-[#0F172A] p-5 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-sky-500/40 bg-sky-500/15 text-sky-300 shrink-0">
                    <Monitor className="h-4.5 w-4.5" />
                  </div>
                  <h2
                    id="pwa-install-hint-title"
                    className="font-display text-xl font-bold text-white"
                  >
                    {t.pwaDesktopHintTitle}
                  </h2>
                </div>
                <button
                  type="button"
                  aria-label={t.close}
                  onClick={() => {
                    soundFx.click();
                    setHintOpen(false);
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-slate-200">
                {isIOS ? t.pwaDesktopHintIOS : t.pwaDesktopHintChrome}
              </p>

              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.click();
                    setHintOpen(false);
                  }}
                  className="min-h-[40px] rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                >
                  {t.close}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
