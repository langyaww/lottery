import type { AlgorithmId, Draw, GameId, Snapshot } from '../data/types';
import { getAlgorithm } from './algorithms';
import { getFormat, getZoneSelectCount, type TicketFormat } from './formats';
import { getGame } from './games';
import { randomInt, type RandomSource } from './random';
import { computeZoneStats } from './stats';

export interface GeneratedGroup {
  numbers: Record<string, number[]>;
}

export interface GenerateOptions {
  algorithm: AlgorithmId;
  windowSize: number;
  groupCount: number;
  formatId: string;
}

/**
 * 在严格递增的序列上，按各位置权重之积精确加权抽样。
 * weights[p][n]，p 从 0 开始，n 为 1..N；非法号码的权重应为 0。
 */
export function sampleWeightedIncreasing(
  weights: readonly (readonly number[])[],
  rng: RandomSource,
): number[] {
  const picks = weights.length;
  if (picks === 0) throw new Error('位置权重不能为空');
  const population = (weights[0]?.length ?? 0) - 1;
  if (population < picks) throw new Error('可选号码数量不足');

  for (let position = 0; position < picks; position += 1) {
    const row = weights[position];
    if (!row || row.length !== population + 1) throw new Error('位置权重维度不一致');
    for (let number = 1; number <= population; number += 1) {
      const value = row[number] ?? 0;
      if (!Number.isFinite(value) || value < 0) throw new Error('位置权重出现非法值');
    }
  }

  // dp[p][n]：长度为 p + 1、以 n 结尾的递增前缀权重之和。
  const dp = Array.from({ length: picks }, () => new Array<number>(population + 1).fill(0));
  for (let number = 1; number <= population; number += 1) {
    dp[0]![number] = weights[0]![number] ?? 0;
  }
  for (let position = 1; position < picks; position += 1) {
    let prefix = 0;
    for (let number = 1; number <= population; number += 1) {
      dp[position]![number] = (weights[position]![number] ?? 0) * prefix;
      prefix += dp[position - 1]![number] ?? 0;
    }
  }

  let total = 0;
  for (let number = 1; number <= population; number += 1) {
    total += dp[picks - 1]![number] ?? 0;
  }
  if (!(total > 0) || !Number.isFinite(total)) throw new Error('合法组合的总权重必须为正数');

  const result = new Array<number>(picks).fill(0);
  let upperBound = population + 1;
  for (let position = picks - 1; position >= 0; position -= 1) {
    let sum = 0;
    for (let number = 1; number < upperBound; number += 1) {
      sum += dp[position]![number] ?? 0;
    }
    if (!(sum > 0) || !Number.isFinite(sum)) throw new Error('无法从位置权重中完成抽样');

    const target = rng.nextFloat() * sum;
    let cumulative = 0;
    let picked = -1;
    let lastPositive = -1;
    for (let number = 1; number < upperBound; number += 1) {
      const value = dp[position]![number] ?? 0;
      if (value <= 0) continue;
      lastPositive = number;
      cumulative += value;
      if (target < cumulative) {
        picked = number;
        break;
      }
    }
    if (picked < 0) picked = lastPositive;
    if (picked < 0) throw new Error('无法从位置权重中完成抽样');
    result[position] = picked;
    upperBound = picked;
  }

  for (let position = 0; position < picks; position += 1) {
    if (result[position]! < position + 1 || result[position]! > population - picks + position + 1) {
      throw new Error('抽样结果违反了位置约束');
    }
    if (position > 0 && result[position]! <= result[position - 1]!) {
      throw new Error('抽样结果没有严格递增');
    }
  }
  return result;
}

/**
 * 把各位置的条件权重合并为单个号码的权重，供复式号码扩展选取时使用。
 */
export function aggregateNumberWeights(
  scores: readonly (readonly number[])[],
  population: number,
): number[] {
  const weights = new Array<number>(population + 1).fill(0);
  for (const row of scores) {
    if (row.length !== population + 1) throw new Error('位置权重维度不一致');
    for (let number = 1; number <= population; number += 1) {
      const value = row[number] ?? 0;
      if (!Number.isFinite(value) || value < 0) throw new Error('位置权重出现非法值');
      weights[number] = (weights[number] ?? 0) + value;
    }
  }
  let total = 0;
  for (let number = 1; number <= population; number += 1) total += weights[number] ?? 0;
  if (!(total > 0) || !Number.isFinite(total)) throw new Error('号码权重之和必须为正数');
  for (let number = 1; number <= population; number += 1) {
    weights[number] = (weights[number] ?? 0) / total;
  }
  return weights;
}

/**
 * 按号码权重不放回抽取 count 个号码，返回升序数组。
 * 适用于复式号码需要比单式基础号码更多的区域。
 */
export function sampleWeightedSubset(
  weights: readonly number[],
  count: number,
  rng: RandomSource,
): number[] {
  const population = weights.length - 1;
  if (!Number.isInteger(count) || count < 1 || count > population) {
    throw new RangeError('抽取数量不合法');
  }
  const pool: Array<{ number: number; weight: number }> = [];
  for (let number = 1; number <= population; number += 1) {
    const weight = weights[number] ?? 0;
    if (!Number.isFinite(weight) || weight < 0) throw new Error('号码权重出现非法值');
    if (weight > 0) pool.push({ number, weight });
  }
  if (pool.length < count) throw new Error('可抽取的正权重号码不足');

  const chosen: number[] = [];
  for (let step = 0; step < count; step += 1) {
    const total = pool.reduce((sum, item) => sum + item.weight, 0);
    if (!(total > 0) || !Number.isFinite(total)) throw new Error('号码权重之和必须为正数');

    const target = rng.nextFloat() * total;
    let cumulative = 0;
    let picked = -1;
    let lastPositive = -1;
    for (let index = 0; index < pool.length; index += 1) {
      const item = pool[index]!;
      if (item.weight <= 0) continue;
      lastPositive = index;
      cumulative += item.weight;
      if (target < cumulative) {
        picked = index;
        break;
      }
    }
    if (picked < 0) picked = lastPositive;
    if (picked < 0) throw new Error('无法按号码权重完成抽样');
    chosen.push(pool[picked]!.number);
    pool.splice(picked, 1);
  }
  return chosen.sort((a, b) => a - b);
}

/**
 * 从 1..maximum 中等概率不放回抽取 count 个号码，返回升序数组。
 */
export function sampleUniformZone(
  maximum: number,
  count: number,
  rng: RandomSource,
): number[] {
  if (!Number.isInteger(maximum) || !Number.isInteger(count) || count < 0 || count > maximum) {
    throw new RangeError('不合法的号码池或抽取数量');
  }
  const pool = Array.from({ length: maximum }, (_, index) => index + 1);
  for (let index = 0; index < count; index += 1) {
    const swapIndex = index + randomInt(maximum - index, rng);
    const current = pool[index]!;
    pool[index] = pool[swapIndex]!;
    pool[swapIndex] = current;
  }
  return pool.slice(0, count).sort((a, b) => a - b);
}

function validateGroup(gameId: GameId, format: TicketFormat, group: GeneratedGroup): void {
  const game = getGame(gameId);
  for (const zone of game.zones) {
    const expectedCount = getZoneSelectCount(format, zone.id);
    const values = group.numbers[zone.id];
    if (!Array.isArray(values) || values.length !== expectedCount) {
      throw new Error(`${game.name}号码数量异常`);
    }
    for (let index = 0; index < values.length; index += 1) {
      const value = values[index]!;
      if (!Number.isInteger(value) || value < 1 || value > zone.max) {
        throw new Error(`${game.name}号码超出范围`);
      }
      if (index > 0 && value <= values[index - 1]!) throw new Error('号码没有严格递增');
    }
  }
}

function ticketKey(gameId: GameId, group: GeneratedGroup): string {
  return getGame(gameId)
    .zones.map((zone) => group.numbers[zone.id]?.join(','))
    .join(' | ');
}

/**
 * 生成一批不重复的号码组。正式页面应传入 createCryptoRandom()。
 */
export function generateGroups(
  snapshot: Snapshot,
  gameId: GameId,
  options: GenerateOptions,
  rng: RandomSource,
): GeneratedGroup[] {
  const game = getGame(gameId);
  const algorithm = getAlgorithm(options.algorithm);
  const format = getFormat(gameId, options.formatId);
  if (!Number.isInteger(options.groupCount) || options.groupCount < 1 || options.groupCount > 10) {
    throw new RangeError('生成组数应为 1 到 10 组');
  }

  const weightedZones: Partial<
    Record<string, { scores: number[][]; aggregate: number[] }>
  > = {};
  if (algorithm.usesHistory) {
    if (!algorithm.params) throw new Error(`算法 ${algorithm.label} 缺少参数`);
    if (!Number.isInteger(options.windowSize) || options.windowSize < 1) {
      throw new RangeError('统计窗口不合法');
    }
    const draws: Draw[] = snapshot.draws.slice(0, options.windowSize);
    if (draws.length < options.windowSize) {
      throw new Error('数据期数不足，无法按所选窗口生成号码');
    }
    for (const zone of game.zones) {
      const scores = computeZoneStats(draws, zone, algorithm.params).scores;
      weightedZones[zone.id] = {
        scores,
        aggregate: aggregateNumberWeights(scores, zone.max),
      };
    }
  }

  const seen = new Set<string>();
  const groups: GeneratedGroup[] = [];
  const maxAttempts = Math.max(200, options.groupCount * 80);
  for (let attempt = 0; attempt < maxAttempts && groups.length < options.groupCount; attempt += 1) {
    const numbers: Record<string, number[]> = {};
    for (const zone of game.zones) {
      const selectedCount = getZoneSelectCount(format, zone.id);
      if (!algorithm.usesHistory) {
        numbers[zone.id] = sampleUniformZone(zone.max, selectedCount, rng);
        continue;
      }
      const weights = weightedZones[zone.id]!;
      numbers[zone.id] =
        selectedCount === zone.count
          ? sampleWeightedIncreasing(weights.scores, rng)
          : sampleWeightedSubset(weights.aggregate, selectedCount, rng);
    }
    const group: GeneratedGroup = { numbers };
    validateGroup(gameId, format, group);
    const key = ticketKey(gameId, group);
    if (seen.has(key)) continue;
    seen.add(key);
    groups.push(group);
  }
  if (groups.length < options.groupCount) {
    throw new Error('无法生成足够的不重复号码组，请重试或减少组数。');
  }
  return groups;
}

export function groupToText(
  gameId: GameId,
  group: GeneratedGroup,
  groupNumber?: number,
): string {
  const game = getGame(gameId);
  const parts = game.zones.map((zone) => {
    const values = (group.numbers[zone.id] ?? []).map((value) => String(value).padStart(2, '0'));
    return `${zone.label} ${values.join(' ')}`;
  });
  const prefix = groupNumber ? `第 ${groupNumber} 组：` : '';
  return `${prefix}${parts.join('  +  ')}`;
}

export function allGroupsToText(gameId: GameId, groups: readonly GeneratedGroup[]): string {
  return groups.map((group, index) => groupToText(gameId, group, index + 1)).join('\n');
}
