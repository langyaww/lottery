import { describe, expect, it } from 'vitest';
import { makeSnapshot } from './helpers';
import { createSeededRandom, randomInt } from '../src/domain/random';
import {
  aggregateNumberWeights,
  generateGroups,
  sampleUniformZone,
  sampleWeightedIncreasing,
  sampleWeightedSubset,
} from '../src/domain/selection';

describe('加权动态规划抽样', () => {
  it('小样本上的组合频率与权重乘积一致', () => {
    const weights = [
      [0, 2, 1, 0.5, 0],
      [0, 0, 1, 2, 4],
    ];
    const expected = new Map([
      ['1,2', 2 / 22],
      ['1,3', 4 / 22],
      ['1,4', 8 / 22],
      ['2,3', 2 / 22],
      ['2,4', 4 / 22],
      ['3,4', 2 / 22],
    ]);
    const counts = new Map<string, number>();
    const rng = createSeededRandom(20261230);
    const samples = 22_000;
    for (let index = 0; index < samples; index += 1) {
      const draw = sampleWeightedIncreasing(weights, rng);
      expect(draw).toHaveLength(2);
      expect(draw[0]).toBeLessThan(draw[1]);
      const key = draw.join(',');
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    for (const [key, probability] of expected) {
      const observed = (counts.get(key) ?? 0) / samples;
      expect(Math.abs(observed - probability)).toBeLessThan(0.012);
    }
  });

  it('小样本上的边际分布也与权重一致', () => {
    const weights = [
      [0, 2, 1, 0.8, 0],
      [0, 0, 1, 1.6, 0.9],
    ];
    const rng = createSeededRandom(7);
    let secondIsFour = 0;
    let firstIsOneGivenSecondIsFour = 0;
    const samples = 30_000;
    for (let index = 0; index < samples; index += 1) {
      const [first, second] = sampleWeightedIncreasing(weights, rng);
      if (second === 4) {
        secondIsFour += 1;
        if (first === 1) firstIsOneGivenSecondIsFour += 1;
      }
    }
    // P(x2=4) 要同时计入位置 1 的前缀权重：
    // 0.9*(2+1+0.8) / (1*2 + 1.6*(2+1) + 0.9*(2+1+0.8)) = 3.42/10.22
    expect(secondIsFour / samples).toBeCloseTo(3.42 / 10.22, 1);
    // P(x1=1 | x2=4)=w[0][1]/(w[0][1]+w[0][2]+w[0][3])=2/3.8
    expect(firstIsOneGivenSecondIsFour / secondIsFour).toBeCloseTo(2 / 3.8, 1);
  });

  it('拒绝全零或负权重', () => {
    const rng = createSeededRandom(1);
    expect(() =>
      sampleWeightedIncreasing(
        [
          [0, 0, 0, 0],
          [0, 0, 0, 0],
        ],
        rng,
      ),
    ).toThrow(/总权重/);
    expect(() =>
      sampleWeightedIncreasing(
        [
          [0, -1, 0, 0],
          [0, 0, 0, 1],
        ],
        rng,
      ),
    ).toThrow(/非法值/);
  });
});

describe('复式号码加权子集抽样', () => {
  it('合并后的号码权重之和为 1', () => {
    const scores = [
      [0, 0.2, 0.5, 0.3, 0],
      [0, 0, 0.4, 0.3, 0.3],
    ];
    const aggregate = aggregateNumberWeights(scores, 4);
    expect(aggregate[0]).toBe(0);
    expect(aggregate[1]).toBeCloseTo(0.1);
    expect(aggregate[2]).toBeCloseTo(0.45);
    expect(aggregate[3]).toBeCloseTo(0.3);
    expect(aggregate[4]).toBeCloseTo(0.15);
    expect(aggregate.reduce((sum, value) => sum + value, 0)).toBeCloseTo(1);
  });

  it('单个号码的抽样频率与权重占比一致', () => {
    const weights = [0, 4, 3, 2, 1];
    const rng = createSeededRandom(20261231);
    const counts = new Array(5).fill(0);
    const samples = 20_000;
    for (let index = 0; index < samples; index += 1) {
      const [number] = sampleWeightedSubset(weights, 1, rng);
      counts[number!] += 1;
    }
    for (let number = 1; number <= 4; number += 1) {
      expect(Math.abs(counts[number] / samples - weights[number]! / 10)).toBeLessThan(0.015);
    }
  });

  it('一次抽取多个号码时不重复、升序，高权重号码更容易入选', () => {
    const weights = [0, 10, 5, 2, 1, 0.5];
    const rng = createSeededRandom(88);
    const selected = new Array(6).fill(0);
    const samples = 12_000;
    for (let index = 0; index < samples; index += 1) {
      const values = sampleWeightedSubset(weights, 3, rng);
      expect(values).toHaveLength(3);
      expect(new Set(values).size).toBe(3);
      expect([...values].sort((a, b) => a - b)).toEqual(values);
      for (const value of values) selected[value] += 1;
    }
    expect(selected[1]).toBeGreaterThan(selected[5]);
    expect(selected[5]).toBeGreaterThan(0);
  });

  it('拒绝非法权重、数量越界和正权重号码不足', () => {
    const rng = createSeededRandom(1);
    expect(() => sampleWeightedSubset([0, -1, 2], 1, rng)).toThrow(/非法值/);
    expect(() => sampleWeightedSubset([0, 0, 0], 1, rng)).toThrow(/不足/);
    expect(() => sampleWeightedSubset([0, 1, 2], 0, rng)).toThrow(/数量不合法/);
    expect(() => sampleWeightedSubset([0, 1, 2], 3, rng)).toThrow(/数量不合法/);
  });
});

describe('纯随机抽样与基础生成', () => {
  it('等概率抽取范围正确且组内不重复', () => {
    const rng = createSeededRandom(123);
    for (let index = 0; index < 5000; index += 1) {
      const values = sampleUniformZone(33, 6, rng);
      expect(values).toHaveLength(6);
      expect(new Set(values).size).toBe(6);
      expect(values[0]).toBeGreaterThanOrEqual(1);
      expect(values[5]).toBeLessThanOrEqual(33);
      expect([...values].sort((a, b) => a - b)).toEqual(values);
    }
  });

  it('整数采样覆盖区间且不越界', () => {
    const rng = createSeededRandom(9);
    const seen = new Set<number>();
    for (let index = 0; index < 2000; index += 1) {
      const value = randomInt(7, rng);
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(7);
      seen.add(value);
    }
    expect(seen.size).toBe(7);
  });

  it('不同统计窗口和组数均可用', () => {
    const snapshot = makeSnapshot('ssq');
    for (const windowSize of [200, 100, 50, 30]) {
      for (const groupCount of [1, 3, 5, 7]) {
        const groups = generateGroups(
          snapshot,
          'ssq',
          { algorithm: 'balanced', windowSize, groupCount, formatId: '6+1' },
          createSeededRandom(windowSize + groupCount),
        );
        expect(groups).toHaveLength(groupCount);
      }
    }
  });

  it('统计算法在历史期数不足时拒绝生成，纯随机则不依赖历史窗口', () => {
    const snapshot = makeSnapshot('ssq', 40);
    expect(() =>
      generateGroups(
        snapshot,
        'ssq',
        { algorithm: 'balanced', windowSize: 200, groupCount: 2, formatId: '6+1' },
        createSeededRandom(1),
      ),
    ).toThrow(/数据期数不足/);
    const randomGroups = generateGroups(
      snapshot,
      'ssq',
      { algorithm: 'random', windowSize: 200, groupCount: 2, formatId: '6+1' },
      createSeededRandom(1),
    );
    expect(randomGroups).toHaveLength(2);
  });
});
