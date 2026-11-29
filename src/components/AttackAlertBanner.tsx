import React, { memo } from 'react';
import { Crosshair, Flame, Pause, Swords, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { getProvinceName, Language, NATION_TEXT_RU, UI_TEXT } from '../i18n/translations';
import { AttackAlert, GameState } from '../types/game';
import { soundFx } from '../utils/soundFx';
import { NationFlagBadge } from './NationFlagBadge';

interface AttackAlertBannerProps {
  lang: Language;
  gameState: GameState;
  onJumpToFront: (provinceId: string | null, shouldPause: boolean) => void;
  onDismiss: (alertId: string) => void;
}

function resolveAlertProvinceId(gameState: GameState, alert: AttackAlert): string | null {
  if (alert.provinceId && gameState.provinces[alert.provinceId]) {
    return alert.provinceId;
  }
  const activeDef = gameState.battles.find(
    (b) =>
      b.defenderNationId === gameState.playerNationId &&
      b.attackerNationId === alert.attackerNationId
  );
  if (activeDef) return activeDef.provinceId;

  const borderProv = Object.values(gameState.provinces).find(
    (p) =>
      p.ownerId === gameState.playerNationId &&
      p.neighbors.some((nid) => gameState.provinces[nid]?.ownerId === alert.attackerNationId)
  );
  if (borderProv) return borderProv.id;

  return (
    gameState.nations[alert.attackerNationId]?.capitalProvinceId ||
    gameState.nations[gameState.playerNationId].capitalProvinceId
  );
}

export const AttackAlertBanner: React.FC<AttackAlertBannerProps> = memo(
  ({ lang, gameState, onJumpToFront, onDismiss }) => {
    const t = UI_TEXT[lang];
    const playerId = gameState.playerNationId;

    // Defense-in-depth: never display third-party puppet rebellions or alerts meant for another nation
    const relevantAlerts =
      gameState.screen === 'PLAYING'
        ? gameState.attackAlerts.filter((a) => {
            if (a.kind === 'puppet_rebellion') {
              return a.overlordNationId === playerId;
            }
            return !a.targetNationId || a.targetNationId === playerId;
          })
        : [];

    const alert = relevantAlerts[0] || null;

    return (
      <AnimatePresence mode="wait">
        {alert && (() => {
          const attacker = gameState.nations[alert.attackerNationId];
          if (!attacker) return null;
          const attackerName =
            lang === 'ru' ? NATION_TEXT_RU[attacker.id]?.name || attacker.name : attacker.name;
          const prov = alert.provinceId ? gameState.provinces[alert.provinceId] : null;
          const provName = prov ? getProvinceName(prov.id, prov.name, lang) : '';

          const activeDefenseCount = gameState.battles.filter(
            (b) => b.defenderNationId === playerId
          ).length;

          const isRebellion = alert.kind === 'puppet_rebellion';
          const title = isRebellion ? t.puppetRebellionTitle : t.underAttackTitle;
          const message = isRebellion
            ? t.puppetRebellionPlayerDesc.replace('{nation}', attackerName)
            : alert.kind === 'war_declared'
              ? t.underAttackWarDeclared.replace('{nation}', attackerName)
              : t.underAttackAssault
                  .replace('{nation}', attackerName)
                  .replace('{province}', provName);

          const targetProvinceId = resolveAlertProvinceId(gameState, alert);
          const extraCount = relevantAlerts.length - 1;

          return (
            <motion.div
              key={alert.id}
              initial={{ opacity: 0, y: -18, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 400, damping: 26, mass: 0.85 }}
              role="alert"
              aria-live="assertive"
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto absolute top-14 left-2 right-2 z-40 mx-auto max-w-xl md:top-14 md:left-1/2 md:right-auto md:-translate-x-1/2 md:w-[min(36rem,calc(100%-10rem))]"
            >
              <div
                className={`rounded-xl border p-3 shadow-2xl ${
                  isRebellion
                    ? 'border-amber-500/85 bg-[#1B120C]/98'
                    : 'border-rose-500/80 bg-[#1A0D14]/98'
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                        isRebellion
                          ? 'border-amber-400/50 bg-amber-950/90 text-amber-300'
                          : 'border-rose-400/50 bg-rose-950/90 text-rose-300'
                      }`}
                    >
                      {isRebellion ? <Flame className="h-4.5 w-4.5" /> : <Swords className="h-4.5 w-4.5" />}
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`font-display text-sm md:text-base font-bold tracking-wide uppercase ${
                            isRebellion ? 'text-amber-300' : 'text-rose-200'
                          }`}
                        >
                          {title}
                        </span>
                        <NationFlagBadge
                          nationId={attacker.id}
                          flagCode={attacker.flagCode}
                          name={attackerName}
                          color={attacker.color}
                          borderColor={attacker.borderColor}
                          sizeClass="h-5 w-6"
                          roundedClass="rounded"
                          textClass="text-[10px] font-bold px-1"
                        />
                        {extraCount > 0 && (
                          <span
                            className={`font-mono-num text-[11px] font-semibold ${
                              isRebellion ? 'text-amber-300/90' : 'text-rose-300/90'
                            }`}
                          >
                            {t.moreAlertsSuffix.replace('{n}', String(extraCount))}
                          </span>
                        )}
                      </div>

                      <p className="mt-0.5 text-xs md:text-[13px] font-semibold text-white leading-snug">
                        {message}
                      </p>

                      {activeDefenseCount > 0 && (
                        <p className="mt-0.5 font-mono-num text-[11px] text-rose-300">
                          {t.underAttackActiveDefenses.replace('{count}', String(activeDefenseCount))}
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      soundFx.click();
                      onDismiss(alert.id);
                    }}
                    aria-label={t.close}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-300/80 hover:bg-slate-800/70 hover:text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-end gap-2">
                  {!gameState.paused && (
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.click();
                        onDismiss(alert.id);
                        onJumpToFront(targetProvinceId, true);
                      }}
                      className="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-amber-400/60 bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-200 transition-colors hover:bg-amber-500/30 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Pause className="h-3.5 w-3.5" />
                      {t.pauseAndJumpBtn}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      soundFx.order();
                      onDismiss(alert.id);
                      onJumpToFront(targetProvinceId, false);
                    }}
                    className={`flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isRebellion
                        ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                        : 'bg-rose-500 text-white hover:bg-rose-400'
                    }`}
                  >
                    <Crosshair className="h-3.5 w-3.5" />
                    {t.jumpToFrontBtn}
                  </button>
                </div>
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>
    );
  }
);
