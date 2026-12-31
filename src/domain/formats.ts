import type { GameId, ZoneId } from '../data/types';
import { getGame } from './games';
import { combination } from './stats';

export interface TicketFormat {
  id: string;
  label: string;
  zoneCounts: Record<string, number>;
  betCount: number;
  cost: number;
  isCompound: boolean;
  detail: string;
}

export const STAKE_PER_BET = 2;

function buildFormat(
  gameId: GameId,
  label: string,
  zoneCounts: Record<string, number>,
): TicketFormat {
  const game = getGame(gameId);
  const combinations: string[] = [];
  let betCount = 1;

  for (const zone of game.zones) {
    const rawSelected = zoneCounts[zone.id];
    if (
      typeof rawSelected !== 'number' ||
      !Number.isInteger(rawSelected) ||
      rawSelected < zone.count ||
      rawSelected > zone.max
    ) {
      throw new Error(`${game.name} ${label} 的${zone.label}数量不合法`);
    }
    const selected = rawSelected;
    betCount *= combination(selected, zone.count);
    combinations.push(`C(${selected},${zone.count})`);
  }

  const isCompound = betCount > 1;
  return {
    id: label,
    label,
    zoneCounts,
    betCount,
    cost: betCount * STAKE_PER_BET,
    isCompound,
    detail: isCompound
      ? `复式投注：${combinations.join(' × ')} = ${betCount} 注单式`
      : '单式投注，每组 1 注',
  };
}

export const TICKET_FORMATS: Record<GameId, TicketFormat[]> = {
  ssq: [
    buildFormat('ssq', '6+1', { red: 6, blue: 1 }),
    buildFormat('ssq', '7+1', { red: 7, blue: 1 }),
    buildFormat('ssq', '8+1', { red: 8, blue: 1 }),
    buildFormat('ssq', '9+1', { red: 9, blue: 1 }),
    buildFormat('ssq', '6+2', { red: 6, blue: 2 }),
    buildFormat('ssq', '7+2', { red: 7, blue: 2 }),
    buildFormat('ssq', '8+2', { red: 8, blue: 2 }),
  ],
  dlt: [
    buildFormat('dlt', '5+2', { front: 5, back: 2 }),
    buildFormat('dlt', '6+2', { front: 6, back: 2 }),
    buildFormat('dlt', '7+2', { front: 7, back: 2 }),
    buildFormat('dlt', '8+2', { front: 8, back: 2 }),
    buildFormat('dlt', '5+3', { front: 5, back: 3 }),
    buildFormat('dlt', '6+3', { front: 6, back: 3 }),
    buildFormat('dlt', '7+3', { front: 7, back: 3 }),
  ],
};

export function getFormats(gameId: GameId): TicketFormat[] {
  return TICKET_FORMATS[gameId];
}

export function getDefaultFormat(gameId: GameId): TicketFormat {
  const format = TICKET_FORMATS[gameId][0];
  if (!format) throw new Error(`${gameId} 没有可用号码规模`);
  return format;
}

export function getFormat(gameId: GameId, formatId: string): TicketFormat {
  const format = TICKET_FORMATS[gameId].find((item) => item.id === formatId);
  if (!format) throw new Error(`彩种 ${gameId} 不存在号码规模 ${formatId}`);
  return format;
}

export function getZoneSelectCount(format: TicketFormat, zoneId: ZoneId): number {
  const count = format.zoneCounts[zoneId];
  if (count === undefined) throw new Error(`号码规模 ${format.label} 缺少区域 ${zoneId}`);
  return count;
}
