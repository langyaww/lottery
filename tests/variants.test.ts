import { describe, expect, it } from 'vitest';
import { makeSnapshot } from './helpers';
import { ALGORITHMS, getAlgorithm } from '../src/domain/algorithms';
import {
  TICKET_FORMATS,
  getFormat,
  getFormats,
  getZoneSelectCount,
} from '../src/domain/formats';
import { getGame } from '../src/domain/games';
import { createSeededRandom } from '../src/domain/random';
import {
  allGroupsToText,
  generateGroups,
  groupToText,
} from '../src/domain/selection';
import { computeZoneStats } from '../src/domain/stats';

describe('算法配置与权重差异', () => {
  it('四种算法齐全，权重算法参数完整，随机算法不使用历史', () => {
    expect(ALGORITHMS.map((algorithm) => algorithm.id)).toEqual([
      'balanced',
      'long_term',
      'recent_hot',
      'random',
    ]);
    for (const algorithm of ALGORITHMS) {
      expect(algorithm.label.length).toBeGreaterThan(1);
      expect(algorithm.tagline.length).toBeGreaterThan(3);
      expect(algorithm.description.length).toBeGreaterThan(20);
      expect(algorithm.resultNote.length).toBeGreaterThan(10);
      if (algorithm.usesHistory) {
        expect(algorithm.params).not.toBeNull();
        expect(algorithm.params!.alpha).toBeGreaterThan(0);
        expect(algorithm.params!.halfLife).toBeGreaterThan(0);
        expect(algorithm.params!.topCount).toBeGreaterThan(0);
      } else {
        expect(algorithm.params).toBeNull();
      }
    }
    expect(getAlgorithm('balanced').params!.beta).toBe(0.25);
    expect(getAlgorithm('long_term').params!.beta).toBe(0);
    expect(getAlgorithm('recent_hot').params!.halfLife).toBe(15);
    expect(getAlgorithm('recent_hot').params!.beta).toBe(0.7);
  });

  it('长期频率与近期热度会产生不同的位置权重', () => {
    const snapshot = makeSnapshot('ssq');
    const zone = getGame('ssq').zones[0]!;
    const draws = snapshot.draws.slice(0, 80);
    const longTerm = computeZoneStats(draws, zone, getAlgorithm('long_term').params!).scores;
    const recent = computeZoneStats(draws, zone, getAlgorithm('recent_hot').params!).scores;
    expect(longTerm).not.toEqual(recent);
  });
});

describe('复式号码规模', () => {
  it('双色球各规模的展开注数、金额和复式标记正确', () => {
    const expected: Record<string, number> = {
      '6+1': 1,
      '7+1': 7,
      '8+1': 28,
      '9+1': 84,
      '6+2': 2,
      '7+2': 14,
      '8+2': 56,
    };
    expect(TICKET_FORMATS.ssq.map((format) => format.label)).toEqual(Object.keys(expected));
    for (const format of getFormats('ssq')) {
      expect(format.betCount).toBe(expected[format.label]);
      expect(format.cost).toBe(format.betCount * 2);
      expect(format.isCompound).toBe(format.betCount > 1);
      expect(format.detail.length).toBeGreaterThan(5);
    }
  });

  it('大乐透各规模的展开注数、金额和复式标记正确', () => {
    const expected: Record<string, number> = {
      '5+2': 1,
      '6+2': 6,
      '7+2': 21,
      '8+2': 56,
      '5+3': 3,
      '6+3': 18,
      '7+3': 63,
    };
    expect(TICKET_FORMATS.dlt.map((format) => format.label)).toEqual(Object.keys(expected));
    for (const format of getFormats('dlt')) {
      expect(format.betCount).toBe(expected[format.label]);
      expect(format.cost).toBe(format.betCount * 2);
      expect(format.isCompound).toBe(format.betCount > 1);
    }
  });

  it('所有号码规模都在区域允许范围内，并且至少取到基础数量', () => {
    for (const gameId of ['ssq', 'dlt'] as const) {
      const game = getGame(gameId);
      for (const format of getFormats(gameId)) {
        for (const zone of game.zones) {
          const count = getZoneSelectCount(format, zone.id);
          expect(count).toBeGreaterThanOrEqual(zone.count);
          expect(count).toBeLessThanOrEqual(zone.max);
        }
      }
    }
    expect(() => getFormat('ssq', '5+2')).toThrow(/不存在/);
  });
});

describe('算法与号码规模组合生成', () => {
  for (const gameId of ['ssq', 'dlt'] as const) {
    it(`${gameId} 的全部算法和全部号码规模都生成合法、不重复的号码组`, () => {
      const snapshot = makeSnapshot(gameId);
      const game = getGame(gameId);
      for (const algorithm of ALGORITHMS) {
        for (const format of getFormats(gameId)) {
          for (let seed = 1; seed <= 2; seed += 1) {
            const groups = generateGroups(
              snapshot,
              gameId,
              {
                algorithm: algorithm.id,
                windowSize: 200,
                groupCount: 3,
                formatId: format.id,
              },
              createSeededRandom(seed * 97 + format.betCount * 13),
            );
            expect(groups).toHaveLength(3);
            const keys = new Set<string>();
            for (const group of groups) {
              for (const zone of game.zones) {
                const expectedCount = getZoneSelectCount(format, zone.id);
                const values = group.numbers[zone.id]!;
                expect(values).toHaveLength(expectedCount);
                expect(new Set(values).size).toBe(expectedCount);
                expect([...values].sort((a, b) => a - b)).toEqual(values);
                expect(values[0]).toBeGreaterThanOrEqual(1);
                expect(values[values.length - 1]).toBeLessThanOrEqual(zone.max);
              }
              keys.add(JSON.stringify(group.numbers));
            }
            expect(keys.size).toBe(3);
          }
        }
      }
    });
  }

  it('复式号码的单组与全部文本导出保留完整号码', () => {
    const groups = generateGroups(
      makeSnapshot('ssq'),
      'ssq',
      { algorithm: 'balanced', windowSize: 200, groupCount: 2, formatId: '7+1' },
      createSeededRandom(42),
    );
    const single = groupToText('ssq', groups[0]!, 1);
    const all = allGroupsToText('ssq', groups);
    expect(single).toMatch(/^第 1 组：红球(?: \d{2}){7}/);
    expect(single).toMatch(/\+  蓝球 \d{2}$/);
    expect(all.split('\n')).toHaveLength(2);
    expect(all).toContain('第 2 组：红球');
  });

  it('纯随机按复式规模等概率抽取同样合法', () => {
    const groups = generateGroups(
      makeSnapshot('dlt'),
      'dlt',
      { algorithm: 'random', windowSize: 200, groupCount: 2, formatId: '6+3' },
      createSeededRandom(7),
    );
    expect(groups).toHaveLength(2);
    for (const group of groups) {
      expect(group.numbers.front).toHaveLength(6);
      expect(group.numbers.back).toHaveLength(3);
    }
  });
});
