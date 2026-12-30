import type { GameId, Snapshot } from './types';
import { GAMES } from '../domain/games';
import { assertValidSnapshot } from '../domain/validate';

export async function loadSnapshot(gameId: GameId): Promise<Snapshot> {
  const game = GAMES[gameId];
  let response: Response;
  try {
    response = await fetch(`${import.meta.env.BASE_URL}data/${gameId}.json`, {
      cache: 'no-store',
    });
  } catch {
    throw new Error(`${game.name}数据加载失败，请检查网络后重试。`);
  }
  if (!response.ok) {
    throw new Error(`${game.name}数据加载失败（HTTP ${response.status}）。`);
  }
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`${game.name}数据文件不是有效的 JSON。`);
  }
  assertValidSnapshot(payload, gameId);
  return payload;
}
