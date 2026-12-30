import { describe, expect, it } from 'vitest';
import { makeSnapshot } from './helpers';
import { assertValidSnapshot } from '../src/domain/validate';

describe('快照校验', () => {
  it('接受结构完整的 200 期快照', () => {
    expect(() => assertValidSnapshot(makeSnapshot('ssq'), 'ssq')).not.toThrow();
    expect(() => assertValidSnapshot(makeSnapshot('dlt'), 'dlt')).not.toThrow();
  });

  it('拒绝期数不足、彩种不符或号码重复的快照', () => {
    const short = makeSnapshot('ssq', 199);
    expect(() => assertValidSnapshot(short, 'ssq')).toThrow(/200 期/);

    const wrongGame = makeSnapshot('dlt');
    expect(() => assertValidSnapshot(wrongGame, 'ssq')).toThrow(/彩种/);

    const broken = makeSnapshot('ssq');
    broken.draws[0]!.numbers.red = [1, 2, 3, 4, 5, 5];
    expect(() => assertValidSnapshot(broken, 'ssq')).toThrow(/递增/);
  });

  it('拒绝日期不是严格倒序的快照', () => {
    const snapshot = makeSnapshot('ssq');
    snapshot.draws[1]!.drawDate = snapshot.draws[0]!.drawDate;
    expect(() => assertValidSnapshot(snapshot, 'ssq')).toThrow(/日期顺序/);
  });
});
