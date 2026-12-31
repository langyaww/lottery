export type GameId = 'ssq' | 'dlt';

export type ZoneId = 'red' | 'blue' | 'front' | 'back';

export type ZoneTone = 'red' | 'blue';

export type AlgorithmId = 'balanced' | 'long_term' | 'recent_hot' | 'random';

export interface Draw {
  issue: string;
  drawDate: string;
  numbers: Record<string, number[]>;
}

export interface Snapshot {
  schemaVersion: number;
  game: GameId;
  displayName: string;
  source: string;
  fetchedAt: string;
  latestIssue: string;
  count: number;
  draws: Draw[];
}
