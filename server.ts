import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  acceptDiplomaticOffer,
  acceptPuppetOffer,
  advanceDay,
  boostResearch,
  buildProvinceStructure,
  cancelProductionOrder,
  createInitialGameState,
  declineDiplomaticOffer,
  dismissAttackAlert,
  dismissPuppetOffer,
  executeCommandDirective,
  haltAttackingDivisions,
  haltProvinceDivisions,
  launchNavalTransport,
  orderDivisionsMove,
  performDiplomacyAction,
  queueResearch,
  queueShipProduction,
  queueUnitProduction,
  rallyProvinceDivisions,
  redeployFleetShips,
  resolveMiniEvent,
  resolveSubjugationOffer,
  rushFocus,
  setBattlePosture,
  setConscriptionLaw,
  setEconomyLaw,
  startFocus,
  startResearch,
  supportActiveBattle,
  unqueueResearch,
  upgradeNationFleet,
} from './src/engine/gameLogic';
import { Difficulty, GameState, NationId } from './src/types/game';
import {
  ClientToServerMessage,
  DeveloperStatsSnapshot,
  MultiplayerGameAction,
  MultiplayerPlayer,
  MultiplayerRoomSnapshot,
  PresenceDevice,
  PresenceMode,
  ServerToClientMessage,
} from './src/multiplayer/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_STARTED_AT = Date.now();

interface RoomMember {
  id: string;
  sessionId: string;
  name: string;
  nationId: NationId | null;
  ws: WebSocket | null;
  connected: boolean;
  graceTimer: ReturnType<typeof setTimeout> | null;
}

interface MultiplayerRoom {
  roomCode: string;
  hostId: string;
  difficulty: Difficulty;
  status: 'LOBBY' | 'PLAYING';
  members: Map<string, RoomMember>; // keyed by stable sessionId
  state: GameState | null;
  timer: ReturnType<typeof setInterval> | null;
  lastTickAt: number;
}

const rooms = new Map<string, MultiplayerRoom>();
const sessionRoomMap = new Map<string, string>();
let clientSeq = 1;

interface PresenceRecord {
  sessionId: string;
  ws: WebSocket;
  mode: PresenceMode;
  nationId: NationId | null;
  device: PresenceDevice;
  connectedAt: number;
  lastSeenAt: number;
}

const activePresence = new Map<string, PresenceRecord>();

const VALID_PRESENCE_MODES = new Set<PresenceMode>([
  'home',
  'nation_select',
  'singleplayer',
  'multiplayer_lobby',
  'multiplayer_match',
]);

// Developer-only telemetry security store
const DEV_ADMIN_EMAIL = (process.env.DEV_ADMIN_EMAIL || 'golubevgogle@gmail.com').trim().toLowerCase();
const DEV_DATA_DIR = path.resolve(__dirname, '.data');
const DEV_CRED_FILE = path.join(DEV_DATA_DIR, 'dev-admin.json');
const DEV_TOKEN_TTL_MS = 4 * 60 * 60 * 1000;
const devTokens = new Map<string, { email: string; expiresAt: number }>();
const devLoginAttempts = new Map<string, { count: number; resetAt: number }>();

interface StoredDevAdmin {
  email: string;
  salt: string;
  hash: string;
  createdAt: number;
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const head = local.slice(0, 2);
  return `${head}***@${domain}`;
}

function readStoredDevAdmin(): StoredDevAdmin | null {
  try {
    if (!fs.existsSync(DEV_CRED_FILE)) return null;
    const raw = fs.readFileSync(DEV_CRED_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredDevAdmin>;
    if (
      typeof parsed.email === 'string' &&
      typeof parsed.salt === 'string' &&
      typeof parsed.hash === 'string'
    ) {
      return {
        email: parsed.email.trim().toLowerCase(),
        salt: parsed.salt,
        hash: parsed.hash,
        createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : Date.now(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function isDevAuthConfigured(): boolean {
  const envPass = (process.env.DEV_PANEL_PASSCODE || '').trim();
  if (envPass.length >= 6) return true;
  return readStoredDevAdmin() !== null;
}

function hashPasscodeScrypt(passcode: string, saltHex: string): string {
  return crypto.scryptSync(passcode, saltHex, 64).toString('hex');
}

function verifyDevCredentials(emailInput: string, passcodeInput: string): boolean {
  const normalizedEmail = emailInput.trim().toLowerCase();
  if (normalizedEmail !== DEV_ADMIN_EMAIL) return false;

  const envPass = (process.env.DEV_PANEL_PASSCODE || '').trim();
  if (envPass.length >= 6) {
    const a = crypto.createHash('sha256').update(passcodeInput).digest();
    const b = crypto.createHash('sha256').update(envPass).digest();
    return crypto.timingSafeEqual(a, b);
  }

  const stored = readStoredDevAdmin();
  if (!stored || stored.email !== DEV_ADMIN_EMAIL) return false;
  const candidateHex = hashPasscodeScrypt(passcodeInput, stored.salt);
  const candidateBuf = Buffer.from(candidateHex, 'hex');
  const storedBuf = Buffer.from(stored.hash, 'hex');
  if (candidateBuf.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(candidateBuf, storedBuf);
}

function issueDevToken(email: string): { token: string; expiresAt: number } {
  const now = Date.now();
  for (const [k, v] of devTokens.entries()) {
    if (v.expiresAt <= now) devTokens.delete(k);
  }
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = now + DEV_TOKEN_TTL_MS;
  devTokens.set(token, { email, expiresAt });
  return { token, expiresAt };
}

function checkRateLimit(ipKey: string): boolean {
  const now = Date.now();
  const entry = devLoginAttempts.get(ipKey);
  if (!entry || entry.resetAt <= now) {
    devLoginAttempts.set(ipKey, { count: 1, resetAt: now + 5 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 8) {
    return false;
  }
  entry.count += 1;
  return true;
}

function extractBearerToken(req: express.Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

function requireDevAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Developer authentication required.' });
    return;
  }
  const session = devTokens.get(token);
  if (!session || session.expiresAt <= Date.now()) {
    if (session) devTokens.delete(token);
    res.status(401).json({ error: 'Developer session expired.' });
    return;
  }
  next();
}

function computeDeveloperStats(): DeveloperStatsSnapshot {
  const now = Date.now();
  let inSingleplayer = 0;
  let inMultiplayer = 0;
  let inMenus = 0;
  let mobileClients = 0;
  let desktopClients = 0;

  for (const [sid, rec] of activePresence.entries()) {
    if (rec.ws.readyState !== WebSocket.OPEN || now - rec.lastSeenAt > 75000) {
      activePresence.delete(sid);
      continue;
    }
    if (rec.device === 'mobile') mobileClients += 1;
    else desktopClients += 1;

    if (rec.mode === 'singleplayer') {
      inSingleplayer += 1;
    } else if (rec.mode === 'multiplayer_match' || rec.mode === 'multiplayer_lobby') {
      inMultiplayer += 1;
    } else {
      inMenus += 1;
    }
  }

  return {
    totalOnline: activePresence.size,
    inSingleplayer,
    inMultiplayer,
    inMenus,
    activeRooms: rooms.size,
    mobileClients,
    desktopClients,
    uptimeSec: Math.max(0, Math.floor((now - SERVER_STARTED_AT) / 1000)),
    serverTime: now,
  };
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `EUR${Math.floor(100 + Math.random() * 899)}`;
}

function sendMsg(ws: WebSocket | null | undefined, msg: ServerToClientMessage): void {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function toRoomSnapshot(room: MultiplayerRoom): MultiplayerRoomSnapshot {
  const players: MultiplayerPlayer[] = Array.from(room.members.values()).map((m) => ({
    id: m.id,
    name: m.name,
    nationId: m.nationId,
    isHost: m.id === room.hostId,
    connected: m.connected,
  }));
  return {
    roomCode: room.roomCode,
    hostId: room.hostId,
    difficulty: room.difficulty,
    status: room.status,
    players,
  };
}

function projectStateForPlayer(room: MultiplayerRoom, nationId: NationId): GameState | null {
  if (!room.state) return null;
  const base = room.state;
  const myOwnedCount = Object.values(base.provinces).filter((p) => p.ownerId === nationId).length;
  const myEliminated = base.nations[nationId]?.eliminated || myOwnedCount === 0;
  let screen = base.screen;
  if (base.screen !== 'VICTORY' && myEliminated) {
    screen = 'DEFEAT';
  }
  const myAlerts = (base.attackAlerts || []).filter((alert) => {
    if (alert.kind === 'puppet_rebellion') {
      return alert.overlordNationId === nationId;
    }
    if (alert.targetNationId) {
      return alert.targetNationId === nationId;
    }
    return false;
  });
  return {
    ...base,
    screen,
    playerNationId: nationId,
    autoFrontline: Boolean(base.autoFrontlineByNation?.[nationId]),
    diplomaticOffer: base.diplomaticOffersByNation?.[nationId] ?? null,
    subjugationOffer: base.subjugationOffersByNation?.[nationId] ?? null,
    puppetOffer: base.puppetOffersByNation?.[nationId] ?? null,
    activeMiniEvent: base.miniEventsByNation?.[nationId] ?? null,
    puppetOf: base.nations[nationId]?.puppetOf ?? null,
    attackAlerts: myAlerts,
  };
}

function broadcastRoomLobby(room: MultiplayerRoom): void {
  const snapshot = toRoomSnapshot(room);
  for (const member of room.members.values()) {
    if (member.connected) {
      sendMsg(member.ws, { type: 'room_update', room: snapshot });
    }
  }
}

function broadcastRoomState(room: MultiplayerRoom): void {
  if (!room.state) return;
  const snapshot = toRoomSnapshot(room);
  for (const member of room.members.values()) {
    if (!member.connected || !member.nationId) continue;
    const projected = projectStateForPlayer(room, member.nationId);
    if (!projected) continue;
    sendMsg(member.ws, {
      type: 'state_sync',
      room: snapshot,
      gameState: projected,
      myNationId: member.nationId,
    });
  }
}

function syncRoomHumanNations(room: MultiplayerRoom): void {
  if (!room.state) return;
  const activeHumans = Array.from(room.members.values())
    .map((m) => m.nationId)
    .filter((id): id is NationId => Boolean(id));
  room.state = {
    ...room.state,
    humanNationIds: activeHumans,
  };
}

function startRoomSimulationLoop(room: MultiplayerRoom): void {
  if (room.timer) {
    clearInterval(room.timer);
    room.timer = null;
  }
  room.lastTickAt = Date.now();
  room.timer = setInterval(() => {
    if (!room.state || room.status !== 'PLAYING' || room.state.paused || room.state.screen !== 'PLAYING') {
      room.lastTickAt = Date.now();
      return;
    }
    const tickMs = room.state.speed === 4 ? 260 : room.state.speed === 2 ? 580 : 1150;
    const now = Date.now();
    if (now - room.lastTickAt < tickMs) return;
    room.lastTickAt = now;
    room.state = advanceDay(room.state).state;
    broadcastRoomState(room);
  }, 130);
}

function clearMemberGraceTimer(member: RoomMember): void {
  if (member.graceTimer) {
    clearTimeout(member.graceTimer);
    member.graceTimer = null;
  }
}

function removeSessionFromRoom(sessionId: string): void {
  const roomCode = sessionRoomMap.get(sessionId);
  if (!roomCode) return;
  sessionRoomMap.delete(sessionId);

  const room = rooms.get(roomCode);
  if (!room) return;
  const member = room.members.get(sessionId);
  if (member) {
    clearMemberGraceTimer(member);
    room.members.delete(sessionId);
  }

  if (room.members.size === 0) {
    if (room.timer) {
      clearInterval(room.timer);
      room.timer = null;
    }
    rooms.delete(roomCode);
    return;
  }

  if (member && room.hostId === member.id) {
    const connectedMember = Array.from(room.members.values()).find((m) => m.connected);
    const nextHost = connectedMember || room.members.values().next().value;
    if (nextHost) {
      room.hostId = nextHost.id;
    }
  }

  syncRoomHumanNations(room);
  if (room.status === 'PLAYING' && room.state) {
    broadcastRoomState(room);
  } else {
    broadcastRoomLobby(room);
  }
}

function markSessionDisconnected(sessionId: string, ws: WebSocket): void {
  const roomCode = sessionRoomMap.get(sessionId);
  if (!roomCode) return;
  const room = rooms.get(roomCode);
  if (!room) return;
  const member = room.members.get(sessionId);
  if (!member || member.ws !== ws) return;

  member.connected = false;
  member.ws = null;
  clearMemberGraceTimer(member);

  // Give players a generous grace window (60s mid-campaign, 20s in lobby) before dropping their seat
  const graceMs = room.status === 'PLAYING' ? 60000 : 20000;
  member.graceTimer = setTimeout(() => {
    const latestRoom = rooms.get(roomCode);
    const latestMember = latestRoom?.members.get(sessionId);
    if (latestMember && !latestMember.connected) {
      removeSessionFromRoom(sessionId);
    }
  }, graceMs);

  // If host dropped momentarily, broadcast updated online badges without stealing host yet
  if (room.status === 'PLAYING' && room.state) {
    broadcastRoomState(room);
  } else {
    broadcastRoomLobby(room);
  }
}

function applyPlayerAction(
  room: MultiplayerRoom,
  member: RoomMember,
  action: MultiplayerGameAction
): void {
  if (!room.state || !member.nationId) return;
  const nationId = member.nationId;
  const state = room.state;

  let next = state;
  switch (action.kind) {
    case 'toggle_pause':
      if (state.screen === 'PLAYING') {
        const nextPaused = !state.paused;
        next = {
          ...state,
          paused: nextPaused,
          lastPausedByName: nextPaused ? member.name : null,
        };
        room.lastTickAt = Date.now();
      }
      break;
    case 'set_speed':
      if (state.screen === 'PLAYING' && (action.speed === 1 || action.speed === 2 || action.speed === 4)) {
        next = { ...state, speed: action.speed };
      }
      break;
    case 'toggle_auto_frontline': {
      const currentAuto = Boolean(state.autoFrontlineByNation?.[nationId]);
      next = {
        ...state,
        autoFrontlineByNation: {
          ...(state.autoFrontlineByNation || {}),
          [nationId]: !currentAuto,
        },
      };
      break;
    }
    case 'order_move':
      next = orderDivisionsMove(
        state,
        action.fromProvinceId,
        action.toProvinceId,
        action.divisionIds,
        nationId
      );
      break;
    case 'halt_divisions':
      next = haltProvinceDivisions(state, action.provinceId, nationId);
      break;
    case 'halt_attacking':
      next = haltAttackingDivisions(state, action.targetProvinceId, nationId);
      break;
    case 'queue_unit':
      next = queueUnitProduction(state, nationId, action.unitType, action.provinceId);
      break;
    case 'queue_ship':
      next = queueShipProduction(state, nationId, action.shipType, action.provinceId);
      break;
    case 'upgrade_fleet':
      next = upgradeNationFleet(state, nationId, action.upgradeKind);
      break;
    case 'redeploy_fleet':
      next = redeployFleetShips(
        state,
        nationId,
        action.fromProvinceId,
        action.toProvinceId,
        action.shipIds
      );
      break;
    case 'naval_transport':
      next = launchNavalTransport(
        state,
        nationId,
        action.fromProvinceId,
        action.toProvinceId,
        action.divisionIds
      );
      break;
    case 'build_structure':
      next = buildProvinceStructure(state, nationId, action.structureKind, action.provinceId);
      break;
    case 'cancel_order':
      next = cancelProductionOrder(state, nationId, action.orderId);
      break;
    case 'start_focus':
      next = startFocus(state, nationId, action.focusId);
      break;
    case 'rush_focus':
      next = rushFocus(state, nationId);
      break;
    case 'start_research':
      next = startResearch(state, nationId, action.techId);
      break;
    case 'queue_research':
      next = queueResearch(state, nationId, action.techId);
      break;
    case 'unqueue_research':
      next = unqueueResearch(state, nationId, action.techId);
      break;
    case 'boost_research':
      next = boostResearch(state, nationId, action.techId);
      break;
    case 'diplomacy':
      next = performDiplomacyAction(state, nationId, action.targetId, action.action);
      break;
    case 'accept_offer':
      next = acceptDiplomaticOffer(state, nationId);
      break;
    case 'decline_offer':
      next = declineDiplomaticOffer(state, nationId);
      break;
    case 'dismiss_alert':
      next = dismissAttackAlert(state, action.alertId, nationId);
      break;
    case 'resolve_subjugation':
      next = resolveSubjugationOffer(state, action.choice, nationId);
      break;
    case 'resolve_puppet_offer':
      next = action.accept
        ? acceptPuppetOffer(state, nationId)
        : dismissPuppetOffer(state, nationId);
      break;
    case 'resolve_mini_event':
      next = resolveMiniEvent(state, action.optionId, nationId);
      break;
    case 'rally_province':
      next = rallyProvinceDivisions(state, action.provinceId, nationId);
      break;
    case 'support_battle':
      next = supportActiveBattle(state, action.provinceId, nationId);
      break;
    case 'set_conscription_law':
      next = setConscriptionLaw(state, nationId, action.law);
      break;
    case 'set_economy_law':
      next = setEconomyLaw(state, nationId, action.law);
      break;
    case 'set_battle_posture':
      next = setBattlePosture(state, nationId, action.posture);
      break;
    case 'command_decision':
      next = executeCommandDirective(state, nationId, action.directiveId);
      break;
  }

  room.state = next;
  broadcastRoomState(room);
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  // Developer-Only Telemetry & Auth Endpoints
  app.get('/api/dev/status', (_req, res) => {
    res.json({
      configured: isDevAuthConfigured(),
    });
  });

  app.post('/api/dev/setup', (req, res) => {
    if (isDevAuthConfigured()) {
      res.status(409).json({ error: 'Developer passcode is already configured.' });
      return;
    }
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    if (email !== DEV_ADMIN_EMAIL) {
      res.status(403).json({ error: 'Only the designated developer account may initialize access.' });
      return;
    }
    if (passcode.length < 8 || passcode.length > 128) {
      res.status(400).json({ error: 'Passcode must be between 8 and 128 characters.' });
      return;
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPasscodeScrypt(passcode, salt);
    const record: StoredDevAdmin = {
      email: DEV_ADMIN_EMAIL,
      salt,
      hash,
      createdAt: Date.now(),
    };
    fs.mkdirSync(DEV_DATA_DIR, { recursive: true, mode: 0o700 });
    fs.writeFileSync(DEV_CRED_FILE, JSON.stringify(record, null, 2), { mode: 0o600 });
    const issued = issueDevToken(DEV_ADMIN_EMAIL);
    res.json({
      token: issued.token,
      expiresAt: issued.expiresAt,
      emailMasked: maskEmail(DEV_ADMIN_EMAIL),
    });
  });

  app.post('/api/dev/login', (req, res) => {
    const ipKey = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(ipKey)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait a few minutes.' });
      return;
    }
    if (!isDevAuthConfigured()) {
      res.status(400).json({ error: 'Developer passcode has not been initialized yet.' });
      return;
    }
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    if (!verifyDevCredentials(email, passcode)) {
      res.status(403).json({ error: 'Invalid developer credentials.' });
      return;
    }
    devLoginAttempts.delete(ipKey);
    const issued = issueDevToken(DEV_ADMIN_EMAIL);
    res.json({
      token: issued.token,
      expiresAt: issued.expiresAt,
      emailMasked: maskEmail(DEV_ADMIN_EMAIL),
    });
  });

  app.post('/api/dev/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      devTokens.delete(token);
    }
    res.json({ ok: true });
  });

  app.get('/api/dev/stats', requireDevAuth, (_req, res) => {
    res.json(computeDeveloperStats());
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    try {
      const pathname = new URL(req.url || '/', 'http://localhost').pathname;
      if (pathname === '/ws') {
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, req);
        });
      }
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (ws) => {
    const connClientId = `c_${clientSeq++}`;
    let activeSessionId = connClientId;
    const now = Date.now();
    activePresence.set(connClientId, {
      sessionId: connClientId,
      ws,
      mode: 'home',
      nationId: null,
      device: 'desktop',
      connectedAt: now,
      lastSeenAt: now,
    });
    sendMsg(ws, { type: 'welcome', clientId: connClientId });

    ws.on('message', (raw) => {
      let msg: ClientToServerMessage;
      try {
        msg = JSON.parse(String(raw)) as ClientToServerMessage;
      } catch {
        sendMsg(ws, { type: 'error', code: 'BAD_JSON', message: 'Invalid JSON payload.' });
        return;
      }

      if (msg.type === 'ping') {
        const rec = activePresence.get(activeSessionId);
        if (rec) rec.lastSeenAt = Date.now();
        sendMsg(ws, { type: 'pong' });
        return;
      }

      if (msg.type === 'presence_update') {
        const sid = (msg.sessionId || '').trim().slice(0, 64) || connClientId;
        if (sid !== activeSessionId && activePresence.get(activeSessionId)?.ws === ws) {
          activePresence.delete(activeSessionId);
        }
        activeSessionId = sid;
        const safeMode: PresenceMode = VALID_PRESENCE_MODES.has(msg.mode) ? msg.mode : 'home';
        const safeDevice: PresenceDevice = msg.device === 'mobile' ? 'mobile' : 'desktop';
        const prev = activePresence.get(sid);
        activePresence.set(sid, {
          sessionId: sid,
          ws,
          mode: safeMode,
          nationId: msg.nationId ?? null,
          device: safeDevice,
          connectedAt: prev?.connectedAt || Date.now(),
          lastSeenAt: Date.now(),
        });
        return;
      }

      if (msg.type === 'create_room') {
        const sid = (msg.sessionId || '').trim() || connClientId;
        activeSessionId = sid;
        removeSessionFromRoom(sid);
        const roomCode = generateRoomCode();
        const safeName = (msg.playerName || 'Commander').trim().slice(0, 24) || 'Commander';
        const member: RoomMember = {
          id: sid,
          sessionId: sid,
          name: safeName,
          nationId: 'germany',
          ws,
          connected: true,
          graceTimer: null,
        };
        const room: MultiplayerRoom = {
          roomCode,
          hostId: sid,
          difficulty: 'commander',
          status: 'LOBBY',
          members: new Map([[sid, member]]),
          state: null,
          timer: null,
          lastTickAt: Date.now(),
        };
        rooms.set(roomCode, room);
        sessionRoomMap.set(sid, roomCode);
        sendMsg(ws, { type: 'welcome', clientId: sid });
        broadcastRoomLobby(room);
        return;
      }

      if (msg.type === 'reconnect_room') {
        const sid = (msg.sessionId || '').trim();
        const normalizedCode = (msg.roomCode || '').trim().toUpperCase();
        const targetRoom = rooms.get(normalizedCode);
        const existingMember = sid ? targetRoom?.members.get(sid) : undefined;
        if (!targetRoom || !existingMember) {
          sendMsg(ws, {
            type: 'error',
            code: 'ROOM_NOT_FOUND',
            message: 'Session expired or room no longer active.',
          });
          return;
        }
        activeSessionId = sid;
        clearMemberGraceTimer(existingMember);
        existingMember.ws = ws;
        existingMember.connected = true;
        if (msg.playerName?.trim()) {
          existingMember.name = msg.playerName.trim().slice(0, 24);
        }
        sessionRoomMap.set(sid, normalizedCode);
        sendMsg(ws, { type: 'welcome', clientId: sid });
        if (targetRoom.status === 'PLAYING' && targetRoom.state) {
          broadcastRoomState(targetRoom);
        } else {
          broadcastRoomLobby(targetRoom);
        }
        return;
      }

      if (msg.type === 'join_room') {
        const sid = (msg.sessionId || '').trim() || connClientId;
        activeSessionId = sid;
        const normalizedCode = (msg.roomCode || '').trim().toUpperCase();
        const targetRoom = rooms.get(normalizedCode);
        if (!targetRoom) {
          sendMsg(ws, { type: 'error', code: 'ROOM_NOT_FOUND', message: 'Room code not found.' });
          return;
        }

        const safeName = (msg.playerName || 'Commander').trim().slice(0, 24) || 'Commander';
        const existingInTarget = targetRoom.members.get(sid);
        if (existingInTarget) {
          clearMemberGraceTimer(existingInTarget);
          existingInTarget.ws = ws;
          existingInTarget.connected = true;
          existingInTarget.name = safeName;
          sessionRoomMap.set(sid, normalizedCode);
          sendMsg(ws, { type: 'welcome', clientId: sid });
          if (targetRoom.status === 'PLAYING' && targetRoom.state) {
            broadcastRoomState(targetRoom);
          } else {
            broadcastRoomLobby(targetRoom);
          }
          return;
        }

        removeSessionFromRoom(sid);

        const claimedSet = new Set(
          Array.from(targetRoom.members.values())
            .map((m) => m.nationId)
            .filter((n): n is NationId => Boolean(n))
        );
        const candidatePool: NationId[] = [
          'ussr',
          'france',
          'uk',
          'italy',
          'poland',
          'spain',
          'turkey',
          'nordic',
          'balkans',
          'yugoslavia',
          'benelux',
          'portugal',
          'greece',
          'finland',
          'algeria',
          'african_union',
          'asian_pact',
          'morocco',
          'germany',
        ];
        const autoNation =
          candidatePool.find(
            (nid) =>
              !claimedSet.has(nid) && (!targetRoom.state || !targetRoom.state.nations[nid]?.eliminated)
          ) || null;

        targetRoom.members.set(sid, {
          id: sid,
          sessionId: sid,
          name: safeName,
          nationId: autoNation,
          ws,
          connected: true,
          graceTimer: null,
        });
        sessionRoomMap.set(sid, normalizedCode);
        sendMsg(ws, { type: 'welcome', clientId: sid });

        if (targetRoom.status === 'PLAYING' && targetRoom.state) {
          syncRoomHumanNations(targetRoom);
          broadcastRoomState(targetRoom);
        } else {
          broadcastRoomLobby(targetRoom);
        }
        return;
      }

      if (msg.type === 'leave_room') {
        removeSessionFromRoom(activeSessionId);
        sendMsg(ws, { type: 'room_left' });
        return;
      }

      const roomCode = sessionRoomMap.get(activeSessionId);
      const room = roomCode ? rooms.get(roomCode) : undefined;
      if (!room) {
        sendMsg(ws, { type: 'error', code: 'NOT_IN_ROOM', message: 'Join a room first.' });
        return;
      }
      const member = room.members.get(activeSessionId);
      if (!member) return;

      if (msg.type === 'claim_nation') {
        if (room.status !== 'LOBBY') {
          sendMsg(ws, { type: 'error', code: 'ALREADY_STARTED', message: 'Campaign already started.' });
          return;
        }
        const alreadyTaken = Array.from(room.members.values()).some(
          (m) => m.id !== member.id && m.nationId === msg.nationId
        );
        if (alreadyTaken) {
          sendMsg(ws, { type: 'error', code: 'NATION_TAKEN', message: 'Country already claimed.' });
          return;
        }
        member.nationId = msg.nationId;
        broadcastRoomLobby(room);
        return;
      }

      if (msg.type === 'set_difficulty') {
        if (room.hostId !== member.id || room.status !== 'LOBBY') return;
        room.difficulty = msg.difficulty;
        broadcastRoomLobby(room);
        return;
      }

      if (msg.type === 'kick_player') {
        if (room.hostId !== member.id || room.status !== 'LOBBY' || msg.targetId === member.id) {
          return;
        }
        const target = room.members.get(msg.targetId);
        if (!target) return;
        const targetWs = target.ws;
        removeSessionFromRoom(target.sessionId);
        sendMsg(targetWs, { type: 'kicked', message: 'Removed from lobby by host.' });
        return;
      }

      if (msg.type === 'start_game') {
        if (room.hostId !== member.id || room.status !== 'LOBBY') return;
        const claimed = Array.from(room.members.values())
          .map((m) => m.nationId)
          .filter((n): n is NationId => Boolean(n));
        if (claimed.length === 0) {
          sendMsg(ws, { type: 'error', code: 'NO_NATIONS', message: 'Claim at least one country.' });
          return;
        }
        const hostNation = member.nationId || claimed[0];
        const initial = createInitialGameState(hostNation, room.difficulty, false);
        initial.multiplayerMode = true;
        initial.humanNationIds = claimed;
        initial.autoFrontlineByNation = {};
        initial.diplomaticOffersByNation = {};
        initial.subjugationOffersByNation = {};
        initial.puppetOffersByNation = {};
        initial.miniEventsByNation = {};
        initial.paused = false;

        room.state = initial;
        room.status = 'PLAYING';
        startRoomSimulationLoop(room);
        broadcastRoomState(room);
        return;
      }

      if (msg.type === 'game_action') {
        if (room.status !== 'PLAYING' || !room.state) return;
        applyPlayerAction(room, member, msg.action);
      }
    });

    ws.on('close', () => {
      const pres = activePresence.get(activeSessionId);
      if (pres && pres.ws === ws) {
        activePresence.delete(activeSessionId);
      }
      const fallbackPres = activePresence.get(connClientId);
      if (fallbackPres && fallbackPres.ws === ws) {
        activePresence.delete(connClientId);
      }
      markSessionDisconnected(activeSessionId, ws);
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server },
        hmr: process.env.DISABLE_HMR === 'true' ? false : true,
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`Dawn Empires server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
