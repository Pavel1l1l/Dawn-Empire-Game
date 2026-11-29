import { Difficulty, NationId } from '../types/game';
import {
  ClientToServerMessage,
  MultiplayerGameAction,
  MultiplayerRoomSnapshot,
  PresenceDevice,
  PresenceMode,
  ServerToClientMessage,
} from './types';
import type { GameState } from '../types/game';

export interface MultiplayerClientHandlers {
  onStatusChange?: (status: 'disconnected' | 'connecting' | 'reconnecting' | 'connected') => void;
  onWelcome?: (clientId: string) => void;
  onRoomUpdate?: (room: MultiplayerRoomSnapshot) => void;
  onStateSync?: (payload: {
    room: MultiplayerRoomSnapshot;
    gameState: GameState;
    myNationId: NationId;
  }) => void;
  onRoomLeft?: () => void;
  onKicked?: (message: string) => void;
  onError?: (code: string, message: string) => void;
}

const MP_SESSION_STORAGE_KEY = 'dawn_empires_mp_session_v1';

function getOrCreateTabSessionId(): string {
  try {
    const existing = window.sessionStorage.getItem(MP_SESSION_STORAGE_KEY);
    if (existing) return existing;
    const created = `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    window.sessionStorage.setItem(MP_SESSION_STORAGE_KEY, created);
    return created;
  } catch {
    return `sess_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private handlers: MultiplayerClientHandlers = {};
  private connectPromise: Promise<void> | null = null;
  private pingTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private reconnectAttempts = 0;
  private intentionalDisconnect = false;
  private activeRoomCode: string | null = null;
  private activePlayerName: string = 'Commander';
  private suppressConnectError = false;
  private lastPresence: { mode: PresenceMode; nationId?: NationId | null; device: PresenceDevice } | null = null;
  private readonly sessionId: string =
    typeof window !== 'undefined' ? getOrCreateTabSessionId() : `sess_${Math.random().toString(36).slice(2, 8)}`;

  public setHandlers(handlers: MultiplayerClientHandlers): void {
    this.handlers = handlers;
  }

  public getSessionId(): string {
    return this.sessionId;
  }

  public isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  private clearHeartbeat(): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private startHeartbeat(socket: WebSocket): void {
    this.clearHeartbeat();
    this.pingTimer = window.setInterval(() => {
      if (this.ws === socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'ping' }));
        if (this.lastPresence) {
          socket.send(
            JSON.stringify({
              type: 'presence_update',
              sessionId: this.sessionId,
              mode: this.lastPresence.mode,
              nationId: this.lastPresence.nationId ?? null,
              device: this.lastPresence.device,
            })
          );
        }
      }
    }, 15000);
  }

  private scheduleAutoReconnect(): void {
    if (this.intentionalDisconnect || !this.activeRoomCode || this.reconnectTimer !== null) {
      return;
    }
    const delayMs = Math.min(8000, 900 * Math.pow(1.6, this.reconnectAttempts));
    this.reconnectAttempts += 1;
    this.handlers.onStatusChange?.('reconnecting');
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (this.intentionalDisconnect || !this.activeRoomCode) return;
      this.connect()
        .then(() => {
          if (this.ws && this.ws.readyState === WebSocket.OPEN && this.activeRoomCode) {
            this.ws.send(
              JSON.stringify({
                type: 'reconnect_room',
                roomCode: this.activeRoomCode,
                sessionId: this.sessionId,
                playerName: this.activePlayerName,
              })
            );
          }
        })
        .catch(() => {
          this.scheduleAutoReconnect();
        });
    }, delayMs);
  }

  public connect(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return Promise.resolve();
    }
    if (this.connectPromise) {
      return this.connectPromise;
    }

    this.intentionalDisconnect = false;
    this.clearReconnectTimer();
    this.handlers.onStatusChange?.(this.activeRoomCode ? 'reconnecting' : 'connecting');
    this.connectPromise = new Promise<void>((resolve, reject) => {
      try {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const url = `${protocol}//${window.location.host}/ws`;
        const socket = new WebSocket(url);
        this.ws = socket;

        socket.onopen = () => {
          this.connectPromise = null;
          this.reconnectAttempts = 0;
          this.startHeartbeat(socket);
          this.handlers.onStatusChange?.('connected');
          if (this.lastPresence) {
            socket.send(
              JSON.stringify({
                type: 'presence_update',
                sessionId: this.sessionId,
                mode: this.lastPresence.mode,
                nationId: this.lastPresence.nationId ?? null,
                device: this.lastPresence.device,
              })
            );
          }
          resolve();
        };

        socket.onmessage = (event) => {
          try {
            const msg = JSON.parse(String(event.data)) as ServerToClientMessage;
            if (msg.type === 'pong') {
              return;
            } else if (msg.type === 'welcome') {
              this.handlers.onWelcome?.(msg.clientId);
            } else if (msg.type === 'room_update') {
              this.activeRoomCode = msg.room.roomCode;
              this.handlers.onRoomUpdate?.(msg.room);
            } else if (msg.type === 'state_sync') {
              this.activeRoomCode = msg.room.roomCode;
              this.handlers.onStateSync?.({
                room: msg.room,
                gameState: msg.gameState,
                myNationId: msg.myNationId,
              });
            } else if (msg.type === 'room_left') {
              this.activeRoomCode = null;
              this.handlers.onRoomLeft?.();
            } else if (msg.type === 'kicked') {
              this.activeRoomCode = null;
              this.handlers.onKicked?.(msg.message || 'Removed from lobby by host.');
            } else if (msg.type === 'error') {
              if (msg.code === 'ROOM_NOT_FOUND' || msg.code === 'NOT_IN_ROOM') {
                this.activeRoomCode = null;
              }
              this.handlers.onError?.(msg.code, msg.message);
            }
          } catch {
            // ignore malformed frames
          }
        };

        socket.onerror = () => {
          this.connectPromise = null;
          if (!this.activeRoomCode) {
            this.handlers.onStatusChange?.('disconnected');
            if (!this.suppressConnectError) {
              this.handlers.onError?.('CONNECT_FAILED', 'Could not connect to multiplayer server.');
            }
          }
          reject(new Error('WebSocket connection failed'));
        };

        socket.onclose = () => {
          this.connectPromise = null;
          this.clearHeartbeat();
          if (this.ws === socket) {
            this.ws = null;
          }
          if (!this.intentionalDisconnect && this.activeRoomCode) {
            this.scheduleAutoReconnect();
          } else {
            this.handlers.onStatusChange?.('disconnected');
          }
        };
      } catch (err) {
        this.connectPromise = null;
        this.handlers.onStatusChange?.('disconnected');
        reject(err);
      }
    });

    return this.connectPromise;
  }

  public disconnect(): void {
    this.intentionalDisconnect = true;
    this.activeRoomCode = null;
    this.clearHeartbeat();
    this.clearReconnectTimer();
    this.connectPromise = null;
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.handlers.onStatusChange?.('disconnected');
  }

  private async send(msg: ClientToServerMessage): Promise<void> {
    this.suppressConnectError = false;
    await this.connect();
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      throw new Error('WebSocket not open');
    }
    this.ws.send(JSON.stringify(msg));
  }

  public reportPresence(
    mode: PresenceMode,
    nationId: NationId | null,
    device: PresenceDevice
  ): void {
    this.lastPresence = { mode, nationId, device };
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({
          type: 'presence_update',
          sessionId: this.sessionId,
          mode,
          nationId,
          device,
        })
      );
      return;
    }
    if (!this.connectPromise && !this.intentionalDisconnect) {
      this.suppressConnectError = true;
      this.connect()
        .catch(() => {
          // silent background presence retry on next heartbeat/mode change
        })
        .finally(() => {
          this.suppressConnectError = false;
        });
    }
  }

  public createRoom(playerName: string): Promise<void> {
    this.activePlayerName = playerName;
    return this.send({ type: 'create_room', playerName, sessionId: this.sessionId });
  }

  public joinRoom(roomCode: string, playerName: string): Promise<void> {
    this.activePlayerName = playerName;
    this.activeRoomCode = roomCode.trim().toUpperCase();
    return this.send({ type: 'join_room', roomCode, playerName, sessionId: this.sessionId });
  }

  public claimNation(nationId: NationId): Promise<void> {
    return this.send({ type: 'claim_nation', nationId });
  }

  public setDifficulty(difficulty: Difficulty): Promise<void> {
    return this.send({ type: 'set_difficulty', difficulty });
  }

  public kickPlayer(targetId: string): Promise<void> {
    return this.send({ type: 'kick_player', targetId });
  }

  public startGame(): Promise<void> {
    return this.send({ type: 'start_game' });
  }

  public leaveRoom(): void {
    this.activeRoomCode = null;
    this.clearReconnectTimer();
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'leave_room' }));
    }
  }

  public sendAction(action: MultiplayerGameAction): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'game_action', action }));
    }
  }
}

export const multiplayerClient = new MultiplayerClient();
