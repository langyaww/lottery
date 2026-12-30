import { describe, expect, it } from 'vitest';
import { makeDraws } from './helpers';
import { getZone } from '../src/domain/games';
import {
  binomialQuantile,
  combination,
  computeZoneStats,
  theoreticalPositionProbability,
} from '../src/domain/stats';

describe('组合数与理论位置分布', () => {
  it('使用规则对应的组合数', () => {
    expect(combination(33, 6)).toBe(1_107_568);
    expect(combination(35, 5)).toBe(324_632);
    expect(combination(12, 2)).toBe(66);
    expect(combination(5, 6)).toBe(0);
  });

  it('每个位置的理论概率之和为 1，范围外为 0', () => {
    const cases = [
      { population: 33, picks: 6 },
      { population: 35, picks: 5 },
      { population: 12, picks: 2 },
      { population: 16, picks: 1 },
    ];
    for (const { population, picks } of cases) {
      for (let position = 1; position <= picks; position += 1) {
        let sum = 0;
        for (let number = 1; number <= population; number += 1) {
          const probability = theoreticalPositionProbability(population, picks, position, number);
          expect(probability).toBeGreaterThanOrEqual(0);
          if (number < position || number > population - picks + position) {
            expect(probability).toBe(0);
          }
          sum += probability;
        }
        expect(sum).toBeCloseTo(1, 10);
      }
    }
  });

  it('最小红球落在第 1 位的概率符合理论值', () => {
    const probability = theoreticalPositionProbability(33, 6, 1, 1);
    expect(probability).toBeCloseTo(6 / 33, 12);
    expect(theoreticalPositionProbability(33, 6, 2, 1)).toBe(0);
  });

  it('二项分布分位数覆盖常见随机区间', () => {
    expect(binomialQuantile(10, 0.5, 0.5)).toBe(5);
    expect(binomialQuantile(10, 0.5, 0.025)).toBeLessThanOrEqual(2);
    expect(binomialQuantile(10, 0.5, 0.975)).toBeGreaterThanOrEqual(8);
    expect(binomialQuantile(200, 6 / 33, 0.025)).toBeGreaterThan(20);
    expect(binomialQuantile(200, 6 / 33, 0.975)).toBeLessThan(55);
  });
});

describe('区域统计与位置得分', () => {
  const draws = makeDraws('ssq', 200);
  const red = getZone('ssq', 'red');
  const stats = computeZoneStats(draws.slice(0, 200), red);

  it('计数满足窗口与号码数量的双重守恒', () => {
    expect(stats.drawCount).toBe(200);
    expect(stats.totalNumbers).toBe(1200);
    expect(stats.overallCounts.reduce((sum, value) => sum + value, 0)).toBe(1200);
    expect(stats.positionCounts).toHaveLength(6);
    for (const row of stats.positionCounts) {
      expect(row.reduce((sum, value) => sum + value, 0)).toBe(200);
    }
  });

  it('理论分布、位置频率和权重均在允许范围内归一化', () => {
    for (let position = 0; position < 6; position += 1) {
      const theoreticalSum = (stats.theoretical[position] ?? [])
        .slice(1)
        .reduce((sum, value) => sum + value, 0);
      const scoreSum = (stats.scores[position] ?? []).slice(1).reduce((sum, value) => sum + value, 0);
      const countSum = (stats.positionRates[position] ?? []).slice(1).reduce((sum, value) => sum + value, 0);
      expect(theoreticalSum).toBeCloseTo(1, 8);
      expect(scoreSum).toBeCloseTo(1, 8);
      expect(countSum).toBeCloseTo(1, 10);
    }
  });

  it('平滑不会让位置频率超出 0 到 1', () => {
    for (const row of stats.positionRates) {
      for (const value of row) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
      }
    }
  });

  it('每个位置返回 3 个权重靠前且合法递增的候选', () => {
    const population = red.max;
    const picks = red.count;
    stats.topCandidates.forEach((candidates, position) => {
      expect(candidates).toHaveLength(3);
      expect(new Set(candidates.map((item) => item.number)).size).toBe(3);
      for (const candidate of candidates) {
        expect(candidate.number).toBeGreaterThanOrEqual(position + 1);
        expect(candidate.number).toBeLessThanOrEqual(population - picks + position + 1);
        expect(candidate.score).toBeGreaterThan(0);
        expect(candidate.count).toBe(stats.positionCounts[position]![candidate.number]);
      }
      for (let index = 1; index < candidates.length; index += 1) {
        expect(candidates[index]!.score).toBeLessThanOrEqual(candidates[index - 1]!.score);
      }
    });
  });

  it('整体频率的 95% 理论区间包含理论均值', () => {
    expect(stats.overallBand.low).toBeLessThanOrEqual(stats.expectedCountPerNumber);
    expect(stats.overallBand.high).toBeGreaterThanOrEqual(stats.expectedCountPerNumber);
    expect(stats.overallBand.low).toBeLessThan(stats.overallBand.high);
  });

  it('空窗口与非法参数会被拒绝', () => {
    expect(() => computeZoneStats([], red)).toThrow(/窗口/);
    expect(() => computeZoneStats(draws, red, { alpha: 0, halfLife: 30, beta: 0.25, topCount: 3 })).toThrow(/alpha/);
    expect(() => computeZoneStats(draws, red, { alpha: 10, halfLife: 30, beta: 1.2, topCount: 3 })).toThrow(/beta/);
  });
});
