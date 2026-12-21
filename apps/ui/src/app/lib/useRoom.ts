import { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { reloadIfNewBuild } from './newBuild';
import {
  AdminRoomView,
  ClientToServerEvents,
  Command,
  CommandResult,
  RoomView,
  ServerToClientEvents,
} from '@concentration/contracts';

export type ConnectionStatus =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'replaced'
  | 'removed'
  | 'unauthorized';

type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

function commandId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export interface RoomConnection {
  view: RoomView | AdminRoomView | null;
  status: ConnectionStatus;
  send: (
    command: Command,
    options?: { expectedVersion?: number },
  ) => Promise<CommandResult>;
  /** Server-synchronized epoch ms. */
  serverNow: () => number;
  /** Reconnects after this tab was replaced by another. */
  reconnect: () => void;
}

/**
 * Starts with HTTP long-polling, which works on every network, and upgrades to
 * WebSocket where it is allowed. Listing WebSocket first would leave players on
 * networks that block it (work laptops, VPNs, some security software) stuck on
 * "Connecting", because this client does not fall back without tryAllTransports.
 */
export function socketOptions(roomCode: string, token: string) {
  return {
    auth: { roomCode, token },
    transports: ['polling', 'websocket'],
    tryAllTransports: true,
  };
}

export function useRoom(code: string, token: string | null): RoomConnection {
  const [view, setView] = useState<RoomView | AdminRoomView | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const socketRef = useRef<GameSocket | null>(null);
  const offsetRef = useRef(0);

  useEffect(() => {
    if (!token) return;
    setStatus('connecting');
    const socket: GameSocket = io(socketOptions(code, token));
    socketRef.current = socket;
    let connectedBefore = false;
    socket.on('connect', () => {
      setStatus('connected');
      // A reconnect usually means the server restarted, often for a deploy.
      if (connectedBefore) void reloadIfNewBuild();
      connectedBefore = true;
    });
    socket.on('disconnect', (reason) => {
      if (
        reason !== 'io server disconnect' &&
        reason !== 'io client disconnect'
      ) {
        setStatus('reconnecting');
      }
    });
    socket.on('connect_error', (error) => {
      if (error.message === 'unauthorized') {
        setStatus('unauthorized');
        socket.disconnect();
      } else {
        setStatus('reconnecting');
      }
    });
    socket.on('state', (next) => {
      offsetRef.current = next.serverNow - Date.now();
      setView(next);
    });
    socket.on('sessionReplaced', () => setStatus('replaced'));
    socket.on('removed', () => setStatus('removed'));
    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [code, token]);

  const send = useCallback(
    async (command: Command, options: { expectedVersion?: number } = {}) => {
      const socket = socketRef.current;
      if (!socket?.connected) {
        return { ok: false as const, error: 'Not connected. Reconnecting…' };
      }
      try {
        return await socket
          .timeout(10_000)
          .emitWithAck('command', {
            commandId: commandId(),
            command,
            ...options,
          });
      } catch {
        return {
          ok: false as const,
          error: 'The server did not respond. Please try again.',
        };
      }
    },
    [],
  );

  const serverNow = useCallback(() => Date.now() + offsetRef.current, []);

  const reconnect = useCallback(() => {
    setStatus('connecting');
    socketRef.current?.connect();
  }, []);

  return { view, status, send, serverNow, reconnect };
}
