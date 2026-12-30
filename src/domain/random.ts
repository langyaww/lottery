export interface RandomSource {
  nextUint32(): number;
  nextFloat(): number;
}

const UINT32_RANGE = 0x1_0000_0000;

/**
 * 浏览器加密随机源。nextFloat 使用 53 位精度，返回 [0, 1)。
 */
export function createCryptoRandom(): RandomSource {
  const buffer = new Uint32Array(1);
  const nextUint32 = () => {
    crypto.getRandomValues(buffer);
    return buffer[0] ?? 0;
  };
  return {
    nextUint32,
    nextFloat: () => {
      const high = nextUint32() >>> 5;
      const low = nextUint32() >>> 6;
      return (high * 67_108_864 + low) / 9_007_199_254_740_992;
    },
  };
}

/**
 * 仅用于测试与回测的可复现随机源。页面正式摇号必须使用 createCryptoRandom。
 */
export function createSeededRandom(seed: number): RandomSource {
  let state = seed >>> 0;
  const nextUint32 = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return (value ^ (value >>> 14)) >>> 0;
  };
  return {
    nextUint32,
    nextFloat: () => {
      const high = nextUint32() >>> 5;
      const low = nextUint32() >>> 6;
      return (high * 67_108_864 + low) / 9_007_199_254_740_992;
    },
  };
}

/**
 * 无取模偏差的整数采样：拒绝落在末尾不完整区间里的随机值。
 */
export function randomInt(maxExclusive: number, rng: RandomSource): number {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0 || maxExclusive > UINT32_RANGE) {
    throw new RangeError('maxExclusive 必须是 1 到 2^32 之间的整数');
  }
  const limit = Math.floor(UINT32_RANGE / maxExclusive) * maxExclusive;
  for (;;) {
    const value = rng.nextUint32();
    if (value < limit) return value % maxExclusive;
  }
}
