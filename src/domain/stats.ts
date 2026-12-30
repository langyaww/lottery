import type { Draw } from '../data/types';
import type { ZoneConfig } from './games';

export interface ScoringParams {
  /** 以理论位置分布为目标的平滑强度。 */
  alpha: number;
  /** 近期加权半衰期（期）。 */
  halfLife: number;
  /** 近期频率在最终权重中的占比。 */
  beta: number;
  /** 每个位置返回的权重靠前号码个数。 */
  topCount: number;
}

export const DEFAULT_SCORING_PARAMS: ScoringParams = {
  alpha: 10,
  halfLife: 30,
  beta: 0.25,
  topCount: 3,
};

export interface TopCandidate {
  number: number;
  score: number;
  count: number;
  rate: number;
  theoretical: number;
}

export interface ZoneStats {
  zone: ZoneConfig;
  drawCount: number;
  totalNumbers: number;
  /** 索引为号码，0 号位占位。 */
  overallCounts: number[];
  overallRates: number[];
  expectedCountPerNumber: number;
  expectedRatePerNumber: number;
  overallBand: { low: number; high: number };
  positionCounts: number[][];
  positionRates: number[][];
  theoretical: number[][];
  scores: number[][];
  topCandidates: TopCandidate[][];
  maxPositionCount: number;
  maxOverallCount: number;
  highestOverallNumber: number;
  highestOverallCount: number;
}

export function combination(n: number, k: number): number {
  if (!Number.isInteger(n) || !Number.isInteger(k) || k < 0 || k > n) return 0;
  const reducedK = Math.min(k, n - k);
  let result = 1;
  for (let i = 1; i <= reducedK; i += 1) {
    result = (result * (n - reducedK + i)) / i;
  }
  return Math.round(result);
}

/**
 * 从 n 个号码中取 m 个并升序排列，第 p 位（1-based）为 x 的理论概率。
 */
export function theoreticalPositionProbability(
  population: number,
  picks: number,
  position: number,
  number: number,
): number {
  if (
    position < 1 ||
    position > picks ||
    number < position ||
    number > population - picks + position
  ) {
    return 0;
  }
  return (
    (combination(number - 1, position - 1) *
      combination(population - number, picks - position)) /
    combination(population, picks)
  );
}

/**
 * 二项分布分位数：最小的 k，使 P(X <= k) >= target。
 */
export function binomialQuantile(trials: number, probability: number, target: number): number {
  if (trials < 0 || !Number.isInteger(trials)) throw new RangeError('trials 必须是非负整数');
  if (probability <= 0) return 0;
  if (probability >= 1) return trials;
  if (target <= 0) return 0;
  if (target >= 1) return trials;

  const complement = 1 - probability;
  let term = Math.pow(complement, trials);
  let cumulative = term;
  if (cumulative >= target) return 0;
  for (let k = 1; k <= trials; k += 1) {
    term *= ((trials - k + 1) / k) * (probability / complement);
    cumulative += term;
    if (cumulative >= target) return k;
  }
  return trials;
}

function normalizeRow(row: number[], from: number, to: number): void {
  let sum = 0;
  for (let number = from; number <= to; number += 1) {
    const value = row[number] ?? 0;
    if (!Number.isFinite(value) || value < 0) {
      throw new Error('位置权重出现了非法值');
    }
    sum += value;
  }
  if (!(sum > 0) || !Number.isFinite(sum)) throw new Error('位置权重之和必须为正数');
  for (let number = from; number <= to; number += 1) row[number] = (row[number] ?? 0) / sum;
}

/**
 * draws 需按最新一期在前排列。返回该区域在当前窗口内的全部统计与选号权重。
 */
export function computeZoneStats(
  draws: readonly Draw[],
  zone: ZoneConfig,
  params: ScoringParams = DEFAULT_SCORING_PARAMS,
): ZoneStats {
  const W = draws.length;
  if (W === 0) throw new Error('统计窗口不能为空');
  const { alpha, halfLife, beta, topCount } = params;
  if (!(alpha > 0) || !Number.isFinite(alpha)) throw new RangeError('alpha 必须为正数');
  if (!(halfLife > 0) || !Number.isFinite(halfLife)) {
    throw new RangeError('halfLife 必须为正数');
  }
  if (beta < 0 || beta > 1 || !Number.isFinite(beta)) {
    throw new RangeError('beta 必须在 0 到 1 之间');
  }
  if (!Number.isInteger(topCount) || topCount < 1) {
    throw new RangeError('topCount 必须为正整数');
  }

  const { max: population, count: picks } = zone;
  const overallCounts = new Array<number>(population + 1).fill(0);
  const positionCounts = Array.from({ length: picks }, () =>
    new Array<number>(population + 1).fill(0),
  );
  const recentWeightedCounts = Array.from({ length: picks }, () =>
    new Array<number>(population + 1).fill(0),
  );

  let weightSum = 0;
  for (let age = 0; age < W; age += 1) {
    const values = draws[age]?.numbers[zone.id];
    if (!Array.isArray(values) || values.length !== picks) {
      throw new Error(`第 ${draws[age]?.issue ?? '未知'} 期的${zone.label}数据不完整`);
    }
    const decay = Math.pow(2, -age / halfLife);
    weightSum += decay;
    for (let position = 0; position < picks; position += 1) {
      const number = values[position];
      if (!Number.isInteger(number) || number! < 1 || number! > population) {
        throw new Error(`第 ${draws[age]?.issue ?? '未知'} 期的${zone.label}号码超出范围`);
      }
      const index = number as number;
      overallCounts[index] = (overallCounts[index] ?? 0) + 1;
      positionCounts[position]![index] = (positionCounts[position]![index] ?? 0) + 1;
      recentWeightedCounts[position]![index] =
        (recentWeightedCounts[position]![index] ?? 0) + decay;
    }
  }

  const theoretical = Array.from({ length: picks }, (_, positionIndex) =>
    Array.from({ length: population + 1 }, (_, number) =>
      theoreticalPositionProbability(population, picks, positionIndex + 1, number),
    ),
  );

  const scores = Array.from({ length: picks }, (_, positionIndex) => {
    const row = new Array<number>(population + 1).fill(0);
    const minNumber = positionIndex + 1;
    const maxNumber = population - picks + positionIndex + 1;
    for (let number = minNumber; number <= maxNumber; number += 1) {
      const prior = theoretical[positionIndex]![number] ?? 0;
      const longFrequency =
        ((positionCounts[positionIndex]![number] ?? 0) + alpha * prior) / (W + alpha);
      const recentFrequency =
        ((recentWeightedCounts[positionIndex]![number] ?? 0) + alpha * prior) /
        (weightSum + alpha);
      row[number] = (1 - beta) * longFrequency + beta * recentFrequency;
    }
    normalizeRow(row, 1, population);
    return row;
  });

  const positionRates = positionCounts.map((row) => row.map((count) => count / W));
  const overallRates = overallCounts.map((count) => count / W);
  const expectedRatePerNumber = picks / population;
  const expectedCountPerNumber = W * expectedRatePerNumber;
  const overallBand = {
    low: binomialQuantile(W, expectedRatePerNumber, 0.025),
    high: binomialQuantile(W, expectedRatePerNumber, 0.975),
  };

  const topCandidates = scores.map((row, positionIndex) => {
    const minNumber = positionIndex + 1;
    const maxNumber = population - picks + positionIndex + 1;
    const numbers: number[] = [];
    for (let number = minNumber; number <= maxNumber; number += 1) numbers.push(number);
    numbers.sort((a, b) => {
      const difference = (row[b] ?? 0) - (row[a] ?? 0);
      return difference !== 0 ? difference : a - b;
    });
    return numbers.slice(0, topCount).map((number) => ({
      number,
      score: row[number] ?? 0,
      count: positionCounts[positionIndex]![number] ?? 0,
      rate: (positionCounts[positionIndex]![number] ?? 0) / W,
      theoretical: theoretical[positionIndex]![number] ?? 0,
    }));
  });

  let maxPositionCount = 0;
  for (const row of positionCounts) {
    for (const value of row) maxPositionCount = Math.max(maxPositionCount, value);
  }
  let maxOverallCount = 0;
  let highestOverallNumber = 1;
  let highestOverallCount = -1;
  for (let number = 1; number <= population; number += 1) {
    const value = overallCounts[number] ?? 0;
    maxOverallCount = Math.max(maxOverallCount, value);
    if (value > highestOverallCount) {
      highestOverallCount = value;
      highestOverallNumber = number;
    }
  }

  return {
    zone,
    drawCount: W,
    totalNumbers: W * picks,
    overallCounts,
    overallRates,
    expectedCountPerNumber,
    expectedRatePerNumber,
    overallBand,
    positionCounts,
    positionRates,
    theoretical,
    scores,
    topCandidates,
    maxPositionCount,
    maxOverallCount,
    highestOverallNumber,
    highestOverallCount,
  };
}
