import type { GameId, Snapshot } from '../data/types';
import { GAMES } from './games';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === (month ?? 1) - 1 &&
    date.getUTCDate() === day
  );
}

export function assertValidSnapshot(value: unknown, expectedGame: GameId): asserts value is Snapshot {
  const game = GAMES[expectedGame];
  if (!isRecord(value)) throw new Error(`${game.name}快照不是对象`);
  if (value.schemaVersion !== 1) throw new Error(`${game.name}快照版本不受支持`);
  if (value.game !== expectedGame) throw new Error(`${game.name}快照彩种不匹配`);
  if (typeof value.fetchedAt !== 'string' || Number.isNaN(Date.parse(value.fetchedAt))) {
    throw new Error(`${game.name}快照缺少有效抓取时间`);
  }
  if (typeof value.source !== 'string' || !value.source.startsWith('https://')) {
    throw new Error(`${game.name}快照缺少来源`);
  }
  if (value.count !== 200 || !Array.isArray(value.draws) || value.draws.length !== 200) {
    throw new Error(`${game.name}快照应包含 200 期数据`);
  }
  if (typeof value.latestIssue !== 'string') throw new Error(`${game.name}快照期号无效`);
  if (!isRecord(value.draws[0])) throw new Error(`${game.name}快照首条记录无效`);
  if (value.draws[0].issue !== value.latestIssue) throw new Error(`${game.name}最新期号不一致`);

  const seen = new Set<string>();
  let previousDate = '';
  for (const rawDraw of value.draws) {
    if (!isRecord(rawDraw) || !isRecord(rawDraw.numbers)) {
      throw new Error(`${game.name}快照开奖记录无效`);
    }
    const issue = rawDraw.issue;
    const drawDate = rawDraw.drawDate;
    if (typeof issue !== 'string' || !/^\d+$/.test(issue)) {
      throw new Error(`${game.name}快照期号格式错误`);
    }
    if (typeof drawDate !== 'string' || !isValidDate(drawDate)) {
      throw new Error(`${game.name}快照日期格式错误`);
    }
    if (seen.has(issue)) throw new Error(`${game.name}快照期号重复`);
    if (previousDate && drawDate >= previousDate) {
      throw new Error(`${game.name}快照日期顺序错误`);
    }
    seen.add(issue);
    previousDate = drawDate;

    for (const zone of game.zones) {
      const numbers = rawDraw.numbers[zone.id];
      if (!Array.isArray(numbers) || numbers.length !== zone.count) {
        throw new Error(`${game.name}${zone.label}号码数量错误`);
      }
      for (let index = 0; index < numbers.length; index += 1) {
        const number = numbers[index];
        if (!Number.isInteger(number) || number < 1 || number > zone.max) {
          throw new Error(`${game.name}${zone.label}号码超出范围`);
        }
        if (index > 0 && number <= numbers[index - 1]) {
          throw new Error(`${game.name}${zone.label}号码未严格递增`);
        }
      }
    }
  }
}
