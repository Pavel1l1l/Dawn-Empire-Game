import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Globe,
  Laptop,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Terminal,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Language, UI_TEXT } from '../i18n/translations';
import { DeveloperStatsSnapshot } from '../multiplayer/types';
import { soundFx } from '../utils/soundFx';

interface DeveloperModalProps {
  open: boolean;
  lang: Language;
  onClose: () => void;
  onAuthChange?: (authed: boolean) => void;
}

interface DevStatusResponse {
  configured: boolean;
}

export const DeveloperModal: React.FC<DeveloperModalProps> = ({
  open,
  lang,
  onClose,
  onAuthChange,
}) => {
  const t = UI_TEXT[lang];
  const [statusLoading, setStatusLoading] = useState(false);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [emailInput, setEmailInput] = useState('');
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [stats, setStats] = useState<DeveloperStatsSnapshot | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);

  const fetchStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const res = await fetch('/api/dev/status');
      if (res.ok) {
        const data = (await res.json()) as DevStatusResponse;
        setConfigured(Boolean(data.configured));
      }
    } catch {
      // ignore transient network check error
    } finally {
      setStatusLoading(false);
    }
  }, []);

  const fetchStats = useCallback(async (tokenToUse: string) => {
    setLoadingStats(true);
    try {
      const res = await fetch('/api/dev/stats', {
        headers: {
          Authorization: `Bearer ${tokenToUse}`,
        },
      });
      if (res.status === 401 || res.status === 403) {
        setAuthToken(null);
        setStats(null);
        onAuthChange?.(false);
        setErrorMsg(t.devSessionExpired);
        return;
      }
      if (!res.ok) {
        return;
      }
      const data = (await res.json()) as DeveloperStatsSnapshot;
      setStats(data);
      setErrorMsg(null);
    } catch {
      // keep previous snapshot on transient hiccup
    } finally {
      setLoadingStats(false);
    }
  }, [onAuthChange, t.devSessionExpired]);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    fetchStatus();
  }, [open, fetchStatus]);

  useEffect(() => {
    if (!open || !authToken) return;
    fetchStats(authToken);
    const id = window.setInterval(() => {
      fetchStats(authToken);
    }, 3000);
    return () => window.clearInterval(id);
  }, [open, authToken, fetchStats]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const endpoint = configured === false ? '/api/dev/setup' : '/api/dev/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: emailInput.trim(),
          passcode: passcodeInput,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.token) {
        setErrorMsg(data.error || t.devAuthError);
        return;
      }
      soundFx.milestone();
      setAuthToken(data.token);
      setPasscodeInput('');
      setConfigured(true);
      onAuthChange?.(true);
    } catch {
      setErrorMsg(t.devAuthError);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    const curToken = authToken;
    setAuthToken(null);
    setStats(null);
    setPasscodeInput('');
    onAuthChange?.(false);
    if (curToken) {
      try {
        await fetch('/api/dev/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${curToken}` },
        });
      } catch {
        // ignore logout cleanup errors
      }
    }
  };

  const formatUptime = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="dev-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 md:bg-slate-950/80 md:backdrop-blur-sm p-3 sm:p-4"
        >
          <motion.div
            key="dev-modal-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dev-modal-title"
            initial={{ opacity: 0, scale: 0.92, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28, mass: 0.85 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-emerald-500/40 bg-[#0B121D] p-5 sm:p-6 shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3.5">
              <div className="flex items-start gap-3 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/45 bg-emerald-950/50 text-emerald-300">
                  <Terminal className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <h2 id="dev-modal-title" className="font-display text-2xl font-bold text-white">
                    {t.devMenuTitle}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">{t.devMenuSubtitle}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundFx.click();
                  onClose();
                }}
                aria-label={t.close}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!authToken ? (
              <form onSubmit={handleAuthSubmit} className="mt-5 space-y-4">
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-950/25 px-3.5 py-3 text-xs text-amber-200">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <div>
                    <p className="font-semibold text-amber-100">{t.devRestrictedNotice}</p>
                    <p className="mt-0.5 text-[11px] text-amber-200/80">
                      {configured === false ? t.devSetupHint : t.devConfiguredNotice}
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="dev-email-input"
                      className="block text-xs font-semibold text-slate-300"
                    >
                      {t.devEmailLabel}
                    </label>
                    <input
                      id="dev-email-input"
                      type="email"
                      required
                      autoComplete="email"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="dev-passcode-input"
                      className="block text-xs font-semibold text-slate-300"
                    >
                      {t.devPasscodeLabel}
                    </label>
                    <input
                      id="dev-passcode-input"
                      type="password"
                      required
                      minLength={configured === false ? 8 : 1}
                      autoComplete={configured === false ? 'new-password' : 'current-password'}
                      value={passcodeInput}
                      onChange={(e) => setPasscodeInput(e.target.value)}
                      placeholder={configured === false ? t.devPasscodeMinHint : '••••••••'}
                      className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
                    />
                  </div>
                </div>

                {errorMsg && (
                  <p className="rounded-lg border border-rose-500/45 bg-rose-950/40 px-3 py-2 text-xs font-medium text-rose-200">
                    {errorMsg}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.click();
                      onClose();
                    }}
                    className="min-h-[42px] rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer"
                  >
                    {t.close}
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || statusLoading}
                    className="flex min-h-[42px] items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>{configured === false ? t.devSetupBtn : t.devLoginBtn}</span>
                  </button>
                </div>
              </form>
            ) : (
              <div className="mt-5 space-y-4">
                <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/25 px-3.5 py-2.5 text-xs">
                  <span className="flex items-center gap-2 text-emerald-200 font-semibold">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    <span>{t.devLiveFeedLabel}</span>
                  </span>
                  <span className="font-mono-num text-[11px] text-emerald-300/90">AUTH OK</span>
                </div>

                {/* Primary Hero Live Player Counter */}
                <div className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 to-slate-950 p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                        {t.devActivePlayersLabel}
                      </p>
                      <p className="font-mono-num mt-1 text-5xl font-bold tracking-tight text-emerald-300">
                        {stats ? stats.totalOnline : '—'}
                      </p>
                    </div>
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-500/35 bg-emerald-500/10 text-emerald-300">
                      <Users className="h-7 w-7" />
                    </div>
                  </div>
                </div>

                {/* Live Activity Breakdown */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                    <p className="text-[11px] text-slate-400">{t.devSingleplayerLabel}</p>
                    <p className="font-mono-num mt-1 text-xl font-bold text-amber-300">
                      {stats ? stats.inSingleplayer : '—'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                    <p className="text-[11px] text-slate-400">{t.devMultiplayerLabel}</p>
                    <p className="font-mono-num mt-1 text-xl font-bold text-sky-300">
                      {stats ? stats.inMultiplayer : '—'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                    <p className="text-[11px] text-slate-400">{t.devMenusLabel}</p>
                    <p className="font-mono-num mt-1 text-xl font-bold text-slate-200">
                      {stats ? stats.inMenus : '—'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                    <p className="flex items-center gap-1 text-[11px] text-slate-400">
                      <Globe className="h-3 w-3 text-sky-400" />
                      <span>{t.devActiveRoomsLabel}</span>
                    </p>
                    <p className="font-mono-num mt-1 text-xl font-bold text-white">
                      {stats ? stats.activeRooms : '—'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                    <p className="flex items-center gap-1 text-[11px] text-slate-400">
                      <Smartphone className="h-3 w-3 text-emerald-400" />
                      <span>{t.devMobileLabel}</span>
                    </p>
                    <p className="font-mono-num mt-1 text-xl font-bold text-emerald-200">
                      {stats ? stats.mobileClients : '—'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                    <p className="flex items-center gap-1 text-[11px] text-slate-400">
                      <Laptop className="h-3 w-3 text-violet-400" />
                      <span>{t.devDesktopLabel}</span>
                    </p>
                    <p className="font-mono-num mt-1 text-xl font-bold text-violet-200">
                      {stats ? stats.desktopClients : '—'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3.5 text-xs">
                  <span className="flex items-center gap-1.5 font-mono-num text-slate-400">
                    <Activity className="h-3.5 w-3.5 text-emerald-400" />
                    <span>
                      {t.devUptimeLabel}: {stats ? formatUptime(stats.uptimeSec) : '—'}
                    </span>
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={loadingStats}
                      onClick={() => {
                        soundFx.click();
                        if (authToken) fetchStats(authToken);
                      }}
                      className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${loadingStats ? 'animate-spin' : ''}`} />
                      <span>{t.devRefreshBtn}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        soundFx.click();
                        handleLogout();
                      }}
                      className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-rose-500/45 bg-rose-950/35 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-900/50 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>{t.devLogoutBtn}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
