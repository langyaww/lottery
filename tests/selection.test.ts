import { describe, expect, it } from 'vitest';
import { makeSnapshot } from './helpers';
import { getGame } from '../src/domain/games';
import { createSeededRandom, randomInt } from '../src/domain/random';
import {
  allGroupsToText,
  generateGroups,
  groupToText,
  sampleUniformZone,
  sampleWeightedIncreasing,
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

describe('纯随机抽样与组合生成', () => {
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

  for (const gameId of ['ssq', 'dlt'] as const) {
    it(`${gameId} 统计加权与纯随机模式都能生成合法且不重复的号码组`, () => {
      const snapshot = makeSnapshot(gameId);
      const game = getGame(gameId);
      for (const mode of ['weighted', 'random'] as const) {
        for (let seed = 1; seed <= 30; seed += 1) {
          const groups = generateGroups(
            snapshot,
            gameId,
            { mode, windowSize: 200, groupCount: 10 },
            createSeededRandom(seed),
          );
          expect(groups).toHaveLength(10);
          const keys = new Set<string>();
          for (const group of groups) {
            for (const zone of game.zones) {
              const values = group.numbers[zone.id]!;
              expect(values).toHaveLength(zone.count);
              expect(new Set(values).size).toBe(zone.count);
              expect([...values].sort((a, b) => a - b)).toEqual(values);
              expect(values[0]).toBeGreaterThanOrEqual(1);
              expect(values[values.length - 1]).toBeLessThanOrEqual(zone.max);
            }
            keys.add(JSON.stringify(group.numbers));
          }
          expect(keys.size).toBe(10);
        }
      }
    });
  }

  it('不同统计窗口和组数均可用', () => {
    const snapshot = makeSnapshot('ssq');
    for (const windowSize of [200, 100, 50, 30]) {
      for (const groupCount of [1, 3, 5, 7]) {
        const groups = generateGroups(
          snapshot,
          'ssq',
          { mode: 'weighted', windowSize, groupCount },
          createSeededRandom(windowSize + groupCount),
        );
        expect(groups).toHaveLength(groupCount);
      }
    }
  });

  it('超出可用历史期数时拒绝生成', () => {
    const snapshot = makeSnapshot('ssq', 40);
    expect(() =>
      generateGroups(
        snapshot,
        'ssq',
        { mode: 'weighted', windowSize: 200, groupCount: 2 },
        createSeededRandom(1),
      ),
    ).toThrow(/数据期数不足/);
  });

  it('文本导出含有位置名称和两位数字', () => {
    const groups = generateGroups(
      makeSnapshot('dlt'),
      'dlt',
      { mode: 'weighted', windowSize: 200, groupCount: 2 },
      createSeededRandom(42),
    );
    const single = groupToText('dlt', groups[0]!, 1);
    const all = allGroupsToText('dlt', groups);
    expect(single).toMatch(/^第 1 组：前区 \d{2} \d{2} \d{2} \d{2} \d{2}/);
    expect(single).toContain('+  后区');
    expect(all.split('\n')).toHaveLength(2);
  });
});
