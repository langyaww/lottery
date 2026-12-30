import type { Draw, GameId, Snapshot } from '../src/data/types';
import { getGame } from '../src/domain/games';
import { createSeededRandom } from '../src/domain/random';
import { sampleUniformZone } from '../src/domain/selection';

export function makeDraws(
  gameId: GameId,
  count = 200,
  seed = 20261230,
  newestDate = '2026-12-29',
): Draw[] {
  const game = getGame(gameId);
  const rng = createSeededRandom(seed);
  const newest = new Date(`${newestDate}T00:00:00Z`);
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(newest.getTime() - index * 86_400_000);
    const numbers: Record<string, number[]> = {};
    for (const zone of game.zones) {
      numbers[zone.id] = sampleUniformZone(zone.max, zone.count, rng);
    }
    return {
      issue: String((gameId === 'ssq' ? 2_026_150 : 26_149) - index),
      drawDate: date.toISOString().slice(0, 10),
      numbers,
    };
  });
}

export function makeSnapshot(gameId: GameId, count = 200, seed = 20261230): Snapshot {
  const game = getGame(gameId);
  const draws = makeDraws(gameId, count, seed);
  return {
    schemaVersion: 1,
    game: gameId,
    displayName: game.name,
    source: 'https://example.test/history',
    fetchedAt: '2026-12-30T08:00:00.000Z',
    latestIssue: draws[0]!.issue,
    count: draws.length,
    draws,
  };
}
