export const SNAPSHOT_COUNT = 200;
export const SNAPSHOT_SCHEMA_VERSION = 1;

export const GAME_SPECS = {
  ssq: {
    displayName: '双色球',
    source: 'https://www.cwl.gov.cn/ygkj/wqkjgg/ssq/',
    zones: {
      red: { min: 1, max: 33, count: 6 },
      blue: { min: 1, max: 16, count: 1 },
    },
  },
  dlt: {
    displayName: '超级大乐透',
    source: 'https://www.lottery.gov.cn/kj/kjlb.html?dlt',
    zones: {
      front: { min: 1, max: 35, count: 5 },
      back: { min: 1, max: 12, count: 2 },
    },
  },
};

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function assertDate(value, context) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(`${context}: 开奖日期格式错误`);
  }
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error(`${context}: 开奖日期不是有效日期`);
  }
}

export function validateDraw(gameId, draw, index = 0) {
  const spec = GAME_SPECS[gameId];
  if (!spec) throw new Error(`未知彩种: ${gameId}`);

  const context = `${spec.displayName}第 ${index + 1} 条记录`;
  if (!isPlainObject(draw)) throw new Error(`${context}: 不是对象`);
  if (typeof draw.issue !== 'string' || !/^\d+$/.test(draw.issue)) {
    throw new Error(`${context}: 期号格式错误`);
  }
  assertDate(draw.drawDate, context);
  if (!isPlainObject(draw.numbers)) throw new Error(`${context}: 缺少 numbers`);

  for (const [zoneName, zone] of Object.entries(spec.zones)) {
    const values = draw.numbers[zoneName];
    if (!Array.isArray(values) || values.length !== zone.count) {
      throw new Error(`${context}: ${zoneName} 应有 ${zone.count} 个号码`);
    }
    for (let i = 0; i < values.length; i += 1) {
      const value = values[i];
      if (!Number.isInteger(value) || value < zone.min || value > zone.max) {
        throw new Error(`${context}: ${zoneName} 号码超出范围 ${zone.min}-${zone.max}`);
      }
      if (i > 0 && value <= values[i - 1]) {
        throw new Error(`${context}: ${zoneName} 号码没有严格递增`);
      }
    }
  }
}

export function validateSnapshot(snapshot, expectedGame) {
  const spec = GAME_SPECS[expectedGame];
  if (!spec) throw new Error(`未知彩种: ${expectedGame}`);
  if (!isPlainObject(snapshot)) throw new Error(`${expectedGame}: 快照不是对象`);
  if (snapshot.schemaVersion !== SNAPSHOT_SCHEMA_VERSION) {
    throw new Error(`${expectedGame}: schemaVersion 应为 ${SNAPSHOT_SCHEMA_VERSION}`);
  }
  if (snapshot.game !== expectedGame) throw new Error(`${expectedGame}: game 字段不匹配`);
  if (typeof snapshot.fetchedAt !== 'string' || Number.isNaN(Date.parse(snapshot.fetchedAt))) {
    throw new Error(`${expectedGame}: fetchedAt 不是有效时间`);
  }
  if (typeof snapshot.source !== 'string' || !snapshot.source.startsWith('https://')) {
    throw new Error(`${expectedGame}: source 无效`);
  }
  if (snapshot.count !== SNAPSHOT_COUNT) {
    throw new Error(`${expectedGame}: count 应为 ${SNAPSHOT_COUNT}`);
  }
  if (!Array.isArray(snapshot.draws) || snapshot.draws.length !== SNAPSHOT_COUNT) {
    throw new Error(`${expectedGame}: draws 应恰好包含 ${SNAPSHOT_COUNT} 期`);
  }

  const seenIssues = new Set();
  for (let i = 0; i < snapshot.draws.length; i += 1) {
    const draw = snapshot.draws[i];
    validateDraw(expectedGame, draw, i);
    if (seenIssues.has(draw.issue)) {
      throw new Error(`${expectedGame}: 期号重复 ${draw.issue}`);
    }
    seenIssues.add(draw.issue);
    if (i > 0 && draw.drawDate >= snapshot.draws[i - 1].drawDate) {
      throw new Error(`${expectedGame}: 开奖日期没有严格倒序`);
    }
  }
  if (snapshot.latestIssue !== snapshot.draws[0].issue) {
    throw new Error(`${expectedGame}: latestIssue 与首条记录不一致`);
  }
}
