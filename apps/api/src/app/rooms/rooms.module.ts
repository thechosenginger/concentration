import { Module } from '@nestjs/common';
import { Clock } from './clock';
import { GameGateway } from './game.gateway';
import { InMemoryRoomRepository, RoomRepository } from './room.repository';
import { RoomsController } from './rooms.controller';
import { RoomsService } from './rooms.service';

@Module({
  controllers: [RoomsController],
  providers: [
    Clock,
    RoomsService,
    GameGateway,
    { provide: RoomRepository, useClass: InMemoryRoomRepository },
  ],
  exports: [RoomsService],
})
export class RoomsModule {}
