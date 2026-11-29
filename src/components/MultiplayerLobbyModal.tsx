import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Globe,
  Link2,
  Loader2,
  Play,
  Shield,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { INITIAL_NATIONS } from '../data/gameData';
import { Language, NATION_TEXT_RU, UI_TEXT } from '../i18n/translations';
import { MultiplayerRoomSnapshot } from '../multiplayer/types';
import { Difficulty, NationId } from '../types/game';
import { soundFx } from '../utils/soundFx';
import { NationFlagBadge } from './NationFlagBadge';

interface MultiplayerLobbyModalProps {
  open: boolean;
  lang: Language;
  defaultPlayerName: string;
  initialRoomCode?: string;
  connectionStatus: 'disconnected' | 'connecting' | 'reconnecting' | 'connected';
  clientId: string | null;
  room: MultiplayerRoomSnapshot | null;
  errorMsg: string | null;
  onCreateRoom: (playerName: string) => void;
  onJoinRoom: (roomCode: string, playerName: string) => void;
  onClaimNation: (nationId: NationId) => void;
  onSetDifficulty: (difficulty: Difficulty) => void;
  onKickPlayer?: (targetId: string) => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
  onClose: () => void;
}

const NATION_ORDER: NationId[] = [
  'germany',
  'ussr',
  'france',
  'uk',
  'italy',
  'poland',
  'benelux',
  'yugoslavia',
  'spain',
  'portugal',
  'nordic',
  'finland',
  'balkans',
  'greece',
  'turkey',
  'algeria',
  'morocco',
  'african_union',
  'asian_pact',
];

export const MultiplayerLobbyModal: React.FC<MultiplayerLobbyModalProps> = ({
  open,
  lang,
  defaultPlayerName,
  initialRoomCode = '',
  connectionStatus,
  clientId,
  room,
  errorMsg,
  onCreateRoom,
  onJoinRoom,
  onClaimNation,
  onSetDifficulty,
  onKickPlayer,
  onStartMatch,
  onLeaveRoom,
  onClose,
}) => {
  const [playerName, setPlayerName] = useState(defaultPlayerName || 'Commander');
  const [joinCode, setJoinCode] = useState(initialRoomCode.toUpperCase());
  const [copied, setCopied] = useState(false);
  const [inviteCopied, setInviteCopied] = useState(false);

  useEffect(() => {
    if (!room && defaultPlayerName) {
      setPlayerName(defaultPlayerName);
    }
  }, [defaultPlayerName, room]);

  useEffect(() => {
    if (initialRoomCode && !room) {
      setJoinCode(initialRoomCode.toUpperCase());
    }
  }, [initialRoomCode, room]);

  const t = UI_TEXT[lang];
  const isHost = Boolean(room && clientId && room.hostId === clientId);
  const myPlayer = room?.players.find((p) => p.id === clientId) || null;
  const myNationId = myPlayer?.nationId || null;

  const handleCopyCode = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.roomCode);
      soundFx.click();
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyInviteLink = async () => {
    if (!room) return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('room', room.roomCode);
      await navigator.clipboard.writeText(url.toString());
      soundFx.click();
      setInviteCopied(true);
      window.setTimeout(() => setInviteCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="mp-lobby-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => {
            if (!room) onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/92 md:bg-slate-950/80 p-3 sm:p-4 md:backdrop-blur-sm"
        >
          <motion.div
            key="mp-lobby-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mp-lobby-title"
            initial={{ opacity: 0, scale: 0.92, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28, mass: 0.85 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-[#0F172A] shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-5 py-4">
              <div className="flex items-start gap-3 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-500/40 bg-sky-950/50 text-sky-300">
                  <Globe className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <h2 id="mp-lobby-title" className="font-display text-2xl font-bold text-white">
                    {t.multiplayerTitle}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">{t.multiplayerSubtitle}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundFx.click();
                  if (room) {
                    onLeaveRoom();
                  } else {
                    onClose();
                  }
                }}
                aria-label={t.close}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {connectionStatus === 'reconnecting' && (
                <div className="flex items-center gap-2 rounded-xl border border-amber-500/45 bg-amber-950/40 px-4 py-2 text-xs font-semibold text-amber-200">
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                  <span>{t.reconnectingLabel}</span>
                </div>
              )}
              {errorMsg && (
                <div className="rounded-xl border border-rose-500/45 bg-rose-950/40 px-4 py-2.5 text-xs font-medium text-rose-200">
                  {errorMsg}
                </div>
              )}

              {!room ? (
                <div className="space-y-5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300">
                      {t.playerNameLabel}
                    </label>
                    <input
                      type="text"
                      value={playerName}
                      maxLength={24}
                      onChange={(e) => setPlayerName(e.target.value)}
                      placeholder={t.playerNamePlaceholder}
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {/* Create Room */}
                    <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/75 p-4">
                      <div>
                        <h3 className="font-display text-lg font-bold text-white">
                          {t.createRoomBtn}
                        </h3>
                        <p className="mt-1 text-xs text-slate-400">{t.hostControlsHint}</p>
                      </div>
                      <button
                        type="button"
                        disabled={connectionStatus === 'connecting'}
                        onClick={() => {
                          soundFx.order();
                          onCreateRoom(playerName.trim() || 'Commander');
                        }}
                        className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                      >
                        {connectionStatus === 'connecting' ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Crown className="h-4 w-4" />
                        )}
                        <span>{t.createRoomBtn}</span>
                      </button>
                    </div>

                    {/* Join Room */}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!joinCode.trim()) return;
                        soundFx.order();
                        onJoinRoom(joinCode.trim().toUpperCase(), playerName.trim() || 'Commander');
                      }}
                      className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/75 p-4"
                    >
                      <div>
                        <label className="font-display block text-lg font-bold text-white">
                          {t.joinRoomBtn}
                        </label>
                        <input
                          type="text"
                          value={joinCode}
                          maxLength={8}
                          onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                          placeholder={t.roomCodePlaceholder}
                          className="mt-2 h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 font-mono-num text-sm font-bold tracking-widest text-amber-300 uppercase placeholder:tracking-normal placeholder:font-sans placeholder:font-normal placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={connectionStatus === 'connecting' || !joinCode.trim()}
                        className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-sky-500/60 bg-sky-950/50 px-4 py-2.5 text-sm font-bold text-sky-200 transition-colors hover:bg-sky-900/60 disabled:opacity-45 whitespace-nowrap cursor-pointer"
                      >
                        <Users className="h-4 w-4" />
                        <span>{t.joinRoomBtn}</span>
                      </button>
                    </form>
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  {/* Room Code + Players Roster Bar */}
                  <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <span className="text-xs font-semibold text-slate-400">{t.roomCodeLabel}</span>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <span className="font-mono-num text-2xl font-bold tracking-[0.2em] text-amber-300">
                          {room.roomCode}
                        </span>
                        <button
                          type="button"
                          onClick={handleCopyCode}
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-semibold text-slate-200 hover:border-amber-400 cursor-pointer whitespace-nowrap"
                        >
                          {copied ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="h-3.5 w-3.5 text-slate-400" />
                          )}
                          <span>{copied ? t.codeCopiedFeedback : t.copyCodeBtn}</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleCopyInviteLink}
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-950/40 px-3 py-1 text-xs font-semibold text-sky-200 hover:border-sky-400 cursor-pointer whitespace-nowrap"
                        >
                          {inviteCopied ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <Link2 className="h-3.5 w-3.5 text-sky-300" />
                          )}
                          <span>{inviteCopied ? t.inviteLinkCopied : t.copyInviteLinkBtn}</span>
                        </button>
                      </div>
                    </div>

                    {/* Host Difficulty Selector */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(['recruit', 'commander', 'marshal'] as Difficulty[]).map((level) => (
                        <button
                          key={level}
                          type="button"
                          disabled={!isHost}
                          onClick={() => {
                            soundFx.click();
                            onSetDifficulty(level);
                          }}
                          className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                            room.difficulty === level
                              ? 'bg-amber-500 text-slate-950'
                              : 'border border-slate-800 bg-slate-900 text-slate-300 hover:text-white'
                          } ${isHost ? 'cursor-pointer' : 'cursor-default opacity-80'}`}
                        >
                          {t[level]}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Connected Commanders */}
                  <div>
                    <h3 className="text-xs font-semibold tracking-wide text-slate-400 uppercase">
                      {t.readyPlayersLabel} ({room.players.length})
                    </h3>
                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {room.players.map((p) => {
                        const nat = p.nationId ? INITIAL_NATIONS[p.nationId] : null;
                        const natName = nat
                          ? lang === 'ru'
                            ? NATION_TEXT_RU[nat.id]?.name || nat.name
                            : nat.name
                          : '—';
                        return (
                          <div
                            key={p.id}
                            className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/75 px-3.5 py-2.5"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <NationFlagBadge
                                nationId={nat?.id || null}
                                flagCode={nat ? nat.flagCode : '?'}
                                name={natName}
                                color={nat ? nat.color : '#1E293B'}
                                borderColor={nat ? nat.borderColor : '#475569'}
                                sizeClass="h-8 w-8"
                                roundedClass="rounded-lg"
                                textClass="text-[11px] font-bold"
                              />
                              <div className="min-w-0">
                                <p className="truncate text-xs font-bold text-white">
                                  {p.name}
                                  {p.isHost ? ` · ${t.hostBadge}` : ''}
                                </p>
                                <p className="truncate text-[11px] text-slate-400">{natName}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={`inline-flex items-center gap-1 text-[10px] font-semibold ${
                                  p.connected === false ? 'text-amber-300' : 'text-emerald-400'
                                }`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    p.connected === false ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'
                                  }`}
                                />
                                {p.connected === false ? t.offlineGraceBadge : t.onlineBadge}
                              </span>
                              {isHost && p.id !== clientId && onKickPlayer && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    soundFx.click();
                                    onKickPlayer(p.id);
                                  }}
                                  title={t.kickPlayerBtn}
                                  className="flex h-7 items-center gap-1 rounded-md border border-rose-500/40 bg-rose-950/40 px-2 text-[10px] font-semibold text-rose-200 hover:bg-rose-900/60 cursor-pointer whitespace-nowrap"
                                >
                                  <UserX className="h-3 w-3" />
                                  <span>{t.kickPlayerBtn}</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* 12-Nation Claim Grid */}
                  <div>
                    <h3 className="text-xs font-semibold tracking-wide text-slate-400 uppercase">
                      {t.claimCountryLabel}
                    </h3>
                    {!myNationId && (
                      <p className="mt-1 text-xs text-amber-300">{t.needClaimedNationHint}</p>
                    )}
                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                      {NATION_ORDER.map((nid) => {
                        const nation = INITIAL_NATIONS[nid];
                        const nationName =
                          lang === 'ru' ? NATION_TEXT_RU[nid]?.name || nation.name : nation.name;
                        const claimant = room.players.find((p) => p.nationId === nid) || null;
                        const isMine = claimant?.id === clientId;
                        const takenByOther = Boolean(claimant && !isMine);

                        return (
                          <button
                            key={nid}
                            type="button"
                            disabled={takenByOther}
                            onClick={() => {
                              soundFx.click();
                              onClaimNation(nid);
                            }}
                            className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors ${
                              isMine
                                ? 'border-amber-400 bg-slate-900 ring-1 ring-amber-400/40 cursor-pointer'
                                : takenByOther
                                  ? 'border-slate-800 bg-slate-950/60 opacity-60 cursor-not-allowed'
                                  : 'border-slate-800 bg-slate-900/75 hover:border-slate-600 cursor-pointer'
                            }`}
                          >
                            <NationFlagBadge
                              nationId={nation.id}
                              flagCode={nation.flagCode}
                              name={nationName}
                              color={nation.color}
                              borderColor={nation.borderColor}
                              sizeClass="h-8 w-8"
                              roundedClass="rounded-md"
                              textClass="text-[10px] font-bold"
                            />
                            <div className="min-w-0 flex-1">
                              <p
                                className={`truncate text-xs font-bold ${
                                  isMine ? 'text-amber-300' : 'text-white'
                                }`}
                              >
                                {nationName}
                              </p>
                              <p className="truncate text-[10px] text-slate-400">
                                {claimant ? claimant.name : t.choose}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 px-5 py-3.5">
              {room ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.click();
                      onLeaveRoom();
                    }}
                    className="min-h-[42px] rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                  >
                    {t.leaveRoomBtn}
                  </button>

                  {isHost ? (
                    <button
                      type="button"
                      disabled={!myNationId}
                      onClick={() => {
                        soundFx.order();
                        onStartMatch();
                      }}
                      className="flex min-h-[42px] items-center gap-2 rounded-xl bg-amber-500 px-5 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-45 whitespace-nowrap cursor-pointer"
                    >
                      <Play className="h-4 w-4 fill-slate-950" />
                      <span>{t.startMatchBtn}</span>
                    </button>
                  ) : (
                    <span className="flex items-center gap-2 text-xs text-slate-300">
                      <Shield className="h-4 w-4 text-sky-400 shrink-0" />
                      <span>{t.waitingForHostLabel}</span>
                    </span>
                  )}
                </>
              ) : (
                <div className="flex w-full justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.click();
                      onClose();
                    }}
                    className="min-h-[40px] rounded-xl bg-slate-800 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-700 cursor-pointer"
                  >
                    {t.close}
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
