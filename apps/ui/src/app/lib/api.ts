import { CreateRoomResponse, JoinRoomResponse } from '@concentration/contracts';

async function post<T>(path: string, body?: unknown, token?: string): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = (data as { message?: unknown }).message;
    throw new Error(typeof message === 'string' ? message : 'Something went wrong. Please try again.');
  }
  return data as T;
}

export const createRoom = () => post<CreateRoomResponse>('/rooms');

export const joinRoom = (code: string, nickname: string) =>
  post<JoinRoomResponse>(`/rooms/${encodeURIComponent(code)}/players`, { nickname });

export const reassignPlayer = (code: string, playerId: string, adminToken: string) =>
  post<JoinRoomResponse>(
    `/rooms/${encodeURIComponent(code)}/players/${encodeURIComponent(playerId)}/reassign`,
    undefined,
    adminToken,
  );
