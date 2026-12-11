import { Command, CommandEnvelope, CommandResult } from './commands';
import { AdminRoomView, RoomView } from './views';

export interface CreateRoomResponse {
  roomCode: string;
  adminToken: string;
}

export interface JoinRoomRequest {
  nickname: string;
}

export interface JoinRoomResponse {
  roomCode: string;
  playerId: string;
  playerToken: string;
}

/** Socket.IO handshake `auth` payload. */
export interface SocketAuth {
  roomCode: string;
  token: string;
}

export const SOCKET_EVENTS = {
  command: 'command',
  state: 'state',
  sessionReplaced: 'sessionReplaced',
  removed: 'removed',
} as const;

export interface ServerToClientEvents {
  state: (view: RoomView | AdminRoomView) => void;
  sessionReplaced: () => void;
  removed: () => void;
}

export interface ClientToServerEvents {
  command: (
    envelope: CommandEnvelope<Command>,
    ack: (result: CommandResult) => void,
  ) => void;
}
