import { Logger, Module } from '@nestjs/common';
import { Clock } from './clock';
import { GameGateway } from './game.gateway';
import { MongoRoomRepository } from './mongo-room.repository';
import { InMemoryRoomRepository, RoomRepository } from './room.repository';
import { RoomsController } from './rooms.controller';
import { RoomsService } from './rooms.service';

async function createRepository(): Promise<RoomRepository> {
  const uri = process.env['MONGODB_URI'];
  if (uri) return MongoRoomRepository.connect(uri, process.env['MONGODB_DB']);
  if (process.env['NODE_ENV'] === 'production') {
    throw new Error('MONGODB_URI is required in production.');
  }
  new Logger('RoomsModule').warn('MONGODB_URI is not set; rooms are stored in memory only.');
  return new InMemoryRoomRepository();
}

@Module({
  controllers: [RoomsController],
  providers: [
    Clock,
    RoomsService,
    GameGateway,
    { provide: RoomRepository, useFactory: createRepository },
  ],
  exports: [RoomsService],
})
export class RoomsModule {}
