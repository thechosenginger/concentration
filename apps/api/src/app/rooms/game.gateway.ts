import { Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayInit,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { CommandResult, SOCKET_EVENTS } from '@concentration/contracts';
import { RoomRecord } from './room.repository';
import { RoomsService, Session } from './rooms.service';

interface SocketData {
  session?: Session;
}

@WebSocketGateway({ maxHttpBufferSize: 16 * 1024 })
export class GameGateway
  implements
    OnGatewayInit,
    OnGatewayConnection,
    OnGatewayDisconnect,
    OnModuleInit,
    OnModuleDestroy
{
  private readonly logger = new Logger(GameGateway.name);
  private unsubscribe?: () => void;

  @WebSocketServer()
  server!: Server;

  constructor(private readonly rooms: RoomsService) {}

  onModuleInit() {
    this.unsubscribe = this.rooms.onChange((record) => this.broadcast(record));
  }

  onModuleDestroy() {
    this.unsubscribe?.();
  }

  afterInit(server: Server) {
    server.use((socket, next) => {
      const auth = (socket.handshake.auth ?? {}) as { roomCode?: unknown; token?: unknown };
      this.rooms
        .authenticate(auth.roomCode, auth.token)
        .then((session) => {
          if (!session) return next(new Error('unauthorized'));
          (socket.data as SocketData).session = session;
          next();
        })
        .catch(() => next(new Error('unauthorized')));
    });
  }

  async handleConnection(socket: Socket) {
    const session = (socket.data as SocketData).session;
    if (!session) {
      socket.disconnect(true);
      return;
    }
    try {
      // Register the session before joining the broadcast room so a commit
      // queued ahead of us never sees this socket as a replaced tab.
      const { replacedSocketId } = await this.rooms.connect(session, socket.id);
      if (!socket.connected) {
        // Disconnected while waiting in the room queue; undo the registration.
        await this.rooms.disconnect(session, socket.id);
        return;
      }
      await socket.join(session.code);
      const replaced = replacedSocketId && this.server.sockets.sockets.get(replacedSocketId);
      if (replaced) {
        replaced.emit(SOCKET_EVENTS.sessionReplaced);
        replaced.disconnect(true);
      }
      if (socket.connected) {
        socket.emit(SOCKET_EVENTS.state, await this.rooms.currentView(session));
      }
    } catch (error) {
      this.logger.warn(`Connection rejected: ${String(error)}`);
      socket.disconnect(true);
    }
  }

  async handleDisconnect(socket: Socket) {
    const session = (socket.data as SocketData).session;
    if (session) await this.rooms.disconnect(session, socket.id);
  }

  @SubscribeMessage(SOCKET_EVENTS.command)
  async onCommand(
    @ConnectedSocket() socket: Socket,
    @MessageBody() envelope: unknown,
  ): Promise<CommandResult> {
    const session = (socket.data as SocketData).session;
    if (!session || !this.rooms.isCurrentSocket(session, socket.id)) {
      return { ok: false, error: 'Not connected to a room.' };
    }
    return this.rooms.execute(session, envelope);
  }

  /** Sends each connection its own role-filtered snapshot. */
  private broadcast(record: RoomRecord) {
    const socketIds = this.server?.sockets.adapter.rooms.get(record.code);
    if (!socketIds) return;
    for (const id of socketIds) {
      const socket = this.server.sockets.sockets.get(id);
      const session = (socket?.data as SocketData | undefined)?.session;
      if (!socket || !session) continue;
      if (!this.rooms.isSessionValid(record, session)) {
        socket.emit(SOCKET_EVENTS.removed);
        socket.disconnect(true);
      } else if (!this.rooms.isCurrentSocket(session, socket.id)) {
        socket.emit(SOCKET_EVENTS.sessionReplaced);
        socket.disconnect(true);
      } else {
        socket.emit(SOCKET_EVENTS.state, this.rooms.view(record, session));
      }
    }
  }
}
