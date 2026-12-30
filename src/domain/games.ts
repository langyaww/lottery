import type { GameId, ZoneId, ZoneTone } from '../data/types';

export const WINDOW_OPTIONS = [200, 100, 50, 30] as const;

export type WindowSize = (typeof WINDOW_OPTIONS)[number];

export const MIN_GROUP_COUNT = 1;
export const MAX_GROUP_COUNT = 10;
export const DEFAULT_GROUP_COUNT = 5;

export interface ZoneConfig {
  id: ZoneId;
  label: string;
  shortLabel: string;
  tone: ZoneTone;
  max: number;
  count: number;
}

export interface GameConfig {
  id: GameId;
  name: string;
  shortName: string;
  category: string;
  schedule: string;
  jackpotOdds: number;
  zones: ZoneConfig[];
}

export const GAMES: Record<GameId, GameConfig> = {
  ssq: {
    id: 'ssq',
    name: '双色球',
    shortName: '双色球',
    category: '中国福利彩票',
    schedule: '每周二、四、日开奖',
    jackpotOdds: 17_721_088,
    zones: [
      { id: 'red', label: '红球', shortLabel: '红球', tone: 'red', max: 33, count: 6 },
      { id: 'blue', label: '蓝球', shortLabel: '蓝球', tone: 'blue', max: 16, count: 1 },
    ],
  },
  dlt: {
    id: 'dlt',
    name: '超级大乐透',
    shortName: '大乐透',
    category: '中国体育彩票',
    schedule: '每周一、三、六开奖',
    jackpotOdds: 21_425_712,
    zones: [
      { id: 'front', label: '前区', shortLabel: '前区', tone: 'red', max: 35, count: 5 },
      { id: 'back', label: '后区', shortLabel: '后区', tone: 'blue', max: 12, count: 2 },
    ],
  },
};

export const GAME_LIST: GameConfig[] = [GAMES.ssq, GAMES.dlt];

export function getGame(gameId: GameId): GameConfig {
  return GAMES[gameId];
}

export function getZone(gameId: GameId, zoneId: ZoneId): ZoneConfig {
  const zone = GAMES[gameId].zones.find((item) => item.id === zoneId);
  if (!zone) throw new Error(`彩种 ${gameId} 不存在区域 ${zoneId}`);
  return zone;
}

export function positionLabel(position: number): string {
  return `第 ${position} 位`;
}
