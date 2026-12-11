import { Body, Controller, Headers, HttpCode, Param, Post } from '@nestjs/common';
import { JoinRoomRequest } from '@concentration/contracts';
import { RoomsService } from './rooms.service';

function bearer(header: string | undefined) {
  return header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : undefined;
}

@Controller('rooms')
export class RoomsController {
  constructor(private readonly rooms: RoomsService) {}

  @Post()
  create() {
    return this.rooms.createRoom();
  }

  @Post(':code/players')
  join(@Param('code') code: string, @Body() body: Partial<JoinRoomRequest>) {
    return this.rooms.joinRoom(code, body?.nickname);
  }

  /** Issues a replacement credential for a player who lost theirs. */
  @Post(':code/players/:playerId/reassign')
  @HttpCode(200)
  reassign(
    @Param('code') code: string,
    @Param('playerId') playerId: string,
    @Headers('authorization') authorization?: string,
  ) {
    return this.rooms.reassignPlayer(code, bearer(authorization), playerId);
  }
}
