import { AdminRoomView, Command } from '@concentration/contracts';

export interface AdminProps {
  view: AdminRoomView;
  adminToken: string;
  /** Sends a command; resolves to true on success and reports errors itself. */
  run: (command: Command) => Promise<boolean>;
}
