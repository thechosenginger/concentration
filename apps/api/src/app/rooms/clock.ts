import { Injectable } from '@nestjs/common';
import { randomBytes, randomUUID } from 'crypto';
import { EngineContext } from '@concentration/engine';

@Injectable()
export class Clock {
  now(): number {
    return Date.now();
  }

  context(): EngineContext {
    return {
      now: this.now(),
      random: () => randomBytes(4).readUInt32BE() / 2 ** 32,
      newId: () => randomUUID(),
    };
  }
}
