import {
  BattlePosture,
  ConscriptionLaw,
  Difficulty,
  DiplomacyAction,
  EconomyLaw,
  FleetUpgradeKind,
  GameState,
  NationId,
  ShipType,
  UnitType,
} from '../types/game';

export interface MultiplayerPlayer {
  id: string;
  name: string;
  nationId: NationId | null;
  isHost: boolean;
  connected?: boolean;
}

export interface MultiplayerRoomSnapshot {
  roomCode: string;
  hostId: string;
  difficulty: Difficulty;
  status: 'LOBBY' | 'PLAYING';
  players: MultiplayerPlayer[];
}

export type MultiplayerGameAction =
  | { kind: 'toggle_pause' }
  | { kind: 'set_speed'; speed: 1 | 2 | 4 }
  | { kind: 'toggle_auto_frontline' }
  | { kind: 'order_move'; fromProvinceId: string; toProvinceId: string; divisionIds: string[] }
  | { kind: 'halt_divisions'; provinceId: string }
  | { kind: 'halt_attacking'; targetProvinceId: string }
  | { kind: 'queue_unit'; unitType: UnitType; provinceId: string }
  | { kind: 'queue_ship'; shipType: ShipType; provinceId: string }
  | { kind: 'upgrade_fleet'; upgradeKind: FleetUpgradeKind }
  | { kind: 'redeploy_fleet'; fromProvinceId: string; toProvinceId: string; shipIds?: string[] }
  | {
      kind: 'naval_transport';
      fromProvinceId: string;
      toProvinceId: string;
      divisionIds?: string[];
    }
  | {
      kind: 'build_structure';
      structureKind: 'factory' | 'fort' | 'supply_hub' | 'radar';
      provinceId: string;
    }
  | { kind: 'cancel_order'; orderId: string }
  | { kind: 'start_focus'; focusId: string }
  | { kind: 'rush_focus' }
  | { kind: 'start_research'; techId: string }
  | { kind: 'queue_research'; techId: string }
  | { kind: 'unqueue_research'; techId: string }
  | { kind: 'boost_research'; techId: string }
  | { kind: 'diplomacy'; targetId: NationId; action: DiplomacyAction }
  | { kind: 'accept_offer' }
  | { kind: 'decline_offer' }
  | { kind: 'dismiss_alert'; alertId?: string }
  | { kind: 'resolve_subjugation'; choice: 'puppet' | 'annex' }
  | { kind: 'resolve_puppet_offer'; accept: boolean }
  | { kind: 'resolve_mini_event'; optionId: string }
  | { kind: 'rally_province'; provinceId: string }
  | { kind: 'support_battle'; provinceId: string }
  | { kind: 'set_conscription_law'; law: ConscriptionLaw }
  | { kind: 'set_economy_law'; law: EconomyLaw }
  | { kind: 'set_battle_posture'; posture: BattlePosture }
  | {
      kind: 'command_decision';
      directiveId: 'emergency_conscription' | 'war_bonds' | 'training_surge';
    };

export type PresenceMode =
  | 'home'
  | 'nation_select'
  | 'singleplayer'
  | 'multiplayer_lobby'
  | 'multiplayer_match';

export type PresenceDevice = 'mobile' | 'desktop';

export interface DeveloperStatsSnapshot {
  totalOnline: number;
  inSingleplayer: number;
  inMultiplayer: number;
  inMenus: number;
  activeRooms: number;
  mobileClients: number;
  desktopClients: number;
  uptimeSec: number;
  serverTime: number;
}

export type ClientToServerMessage =
  | {
      type: 'presence_update';
      sessionId: string;
      mode: PresenceMode;
      nationId?: NationId | null;
      device: PresenceDevice;
    }
  | { type: 'create_room'; playerName: string; sessionId?: string }
  | { type: 'join_room'; roomCode: string; playerName: string; sessionId?: string }
  | { type: 'reconnect_room'; roomCode: string; sessionId: string; playerName?: string }
  | { type: 'claim_nation'; nationId: NationId }
  | { type: 'set_difficulty'; difficulty: Difficulty }
  | { type: 'kick_player'; targetId: string }
  | { type: 'start_game' }
  | { type: 'leave_room' }
  | { type: 'ping' }
  | { type: 'game_action'; action: MultiplayerGameAction };

export type ServerToClientMessage =
  | { type: 'welcome'; clientId: string }
  | { type: 'pong' }
  | { type: 'room_update'; room: MultiplayerRoomSnapshot }
  | {
      type: 'state_sync';
      room: MultiplayerRoomSnapshot;
      gameState: GameState;
      myNationId: NationId;
    }
  | { type: 'room_left' }
  | { type: 'kicked'; message?: string }
  | { type: 'error'; code: string; message: string };

