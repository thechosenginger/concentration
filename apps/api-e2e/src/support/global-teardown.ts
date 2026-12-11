/* eslint-disable */
import type { ChildProcess } from 'child_process';

declare global {
  var __API_PROCESS__: ChildProcess | undefined;
}

module.exports = async function () {
  globalThis.__API_PROCESS__?.kill();
};
