import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
  GAME_SPECS,
  SNAPSHOT_COUNT,
  SNAPSHOT_SCHEMA_VERSION,
  validateSnapshot,
} from './lib/validate.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_DATA_DIR = path.join(ROOT, 'public', 'data');
const RAW_DATA_DIR = path.join(ROOT, 'data', 'raw');
const REQUEST_TIMEOUT_MS = 25_000;
const MAX_ATTEMPTS = 3;

const SSQ_URL =
  'https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice?' +
  new URLSearchParams({
    name: 'ssq',
    issueCount: String(SNAPSHOT_COUNT),
    pageNo: '1',
    pageSize: String(SNAPSHOT_COUNT),
    systemType: 'PC',
  }).toString();

const DLT_URL =
  'https://webapi.sporttery.cn/gateway/lottery/getHistoryPageListV1.qry?' +
  new URLSearchParams({
    gameNo: '85',
    provinceId: '0',
    pageSize: '100',
    isVerify: '1',
    pageNo: '1',
  }).toString();

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchJson(url, headers = {}) {
  let lastError;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: {
          Accept: 'application/json',
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126 Safari/537.36',
          ...headers,
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} ${response.statusText}`);
      }
      return await response.json();
    } catch (error) {
      lastError = error;
      if (attempt < MAX_ATTEMPTS) await sleep(700 * attempt);
    }
  }
  throw new Error(`请求失败（已重试 ${MAX_ATTEMPTS} 次）: ${lastError?.message ?? lastError}`);
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function parseNumberList(raw, separator) {
  return String(raw)
    .trim()
    .split(separator)
    .map((value) => Number(value.trim()));
}

function buildSnapshot(gameId, draws, fetchedAt) {
  const spec = GAME_SPECS[gameId];
  const sorted = [...draws].sort((a, b) => {
    if (a.drawDate !== b.drawDate) return a.drawDate < b.drawDate ? 1 : -1;
    return a.issue < b.issue ? 1 : -1;
  });
  const snapshot = {
    schemaVersion: SNAPSHOT_SCHEMA_VERSION,
    game: gameId,
    displayName: spec.displayName,
    source: spec.source,
    fetchedAt,
    latestIssue: sorted[0]?.issue,
    count: sorted.length,
    draws: sorted.slice(0, SNAPSHOT_COUNT),
  };
  validateSnapshot(snapshot, gameId);
  return snapshot;
}

async function fetchSsq(fetchedAt) {
  const payload = await fetchJson(SSQ_URL, {
    Referer: 'https://www.cwl.gov.cn/ygkj/wqkjgg/ssq/',
  });
  assert(payload?.state === 0, `双色球接口状态异常: ${payload?.message ?? 'unknown'}`);
  assert(Array.isArray(payload.result), '双色球接口缺少 result 数组');

  const draws = payload.result
    .map((row) => ({
      issue: String(row.code ?? '').trim(),
      drawDate: String(row.date ?? '').trim().slice(0, 10),
      numbers: {
        red: parseNumberList(row.red, ',').sort((a, b) => a - b),
        blue: parseNumberList(row.blue, ',').sort((a, b) => a - b),
      },
    }));
  assert(draws.length >= SNAPSHOT_COUNT, `双色球仅返回 ${draws.length} 期`);
  return { draws: draws.slice(0, SNAPSHOT_COUNT), raw: payload };
}

async function fetchDlt(fetchedAt) {
  const headers = {
    Referer: 'https://www.lottery.gov.cn/',
    Origin: 'https://www.lottery.gov.cn',
  };
  const firstUrl = new URL(DLT_URL);
  const first = await fetchJson(firstUrl, headers);
  assert(first?.success === true, `大乐透接口状态异常: ${first?.errorMessage ?? 'unknown'}`);
  const firstPage = first?.value?.list;
  assert(Array.isArray(firstPage), '大乐透接口缺少 value.list 数组');

  const secondUrl = new URL(DLT_URL);
  secondUrl.searchParams.set('pageNo', '2');
  const second = await fetchJson(secondUrl, headers);
  assert(second?.success === true, `大乐透第二页状态异常: ${second?.errorMessage ?? 'unknown'}`);
  const secondPage = second?.value?.list;
  assert(Array.isArray(secondPage), '大乐透第二页缺少 value.list 数组');

  const rows = [...firstPage, ...secondPage];
  const draws = rows.map((row) => {
    const values = String(row.lotteryDrawResult ?? '')
      .trim()
      .split(/\s+/)
      .map(Number);
    assert(values.length === 7, `大乐透开奖号码数量异常: ${row.lotteryDrawNum ?? 'unknown'}`);
    return {
      issue: String(row.lotteryDrawNum ?? '').trim(),
      drawDate: String(row.lotteryDrawTime ?? '').trim().slice(0, 10),
      numbers: {
        front: values.slice(0, 5).sort((a, b) => a - b),
        back: values.slice(5).sort((a, b) => a - b),
      },
    };
  });
  assert(draws.length >= SNAPSHOT_COUNT, `大乐透仅返回 ${draws.length} 期`);
  return { draws: draws.slice(0, SNAPSHOT_COUNT), raw: { first, second } };
}

async function main() {
  const fetchedAt = new Date().toISOString();
  await mkdir(PUBLIC_DATA_DIR, { recursive: true });
  await mkdir(RAW_DATA_DIR, { recursive: true });

  const jobs = [
    { gameId: 'ssq', label: '双色球', run: fetchSsq },
    { gameId: 'dlt', label: '超级大乐透', run: fetchDlt },
  ];

  for (const job of jobs) {
    process.stdout.write(`正在获取${job.label}最近 ${SNAPSHOT_COUNT} 期… `);
    try {
      const { draws, raw } = await job.run(fetchedAt);
      const snapshot = buildSnapshot(job.gameId, draws, fetchedAt);
      await writeFile(
        path.join(RAW_DATA_DIR, `${job.gameId}-latest.json`),
        `${JSON.stringify(raw, null, 2)}\n`,
        'utf8',
      );
      await writeFile(
        path.join(PUBLIC_DATA_DIR, `${job.gameId}.json`),
        `${JSON.stringify(snapshot, null, 2)}\n`,
        'utf8',
      );
      const latest = snapshot.draws[0];
      console.log(
        `完成：${snapshot.count} 期，最新第 ${latest.issue} 期（${latest.drawDate}）`,
      );
    } catch (error) {
      console.error(`失败：${error instanceof Error ? error.message : error}`);
      console.error('已有快照没有被修改，请检查网络后重试。');
      process.exitCode = 1;
      return;
    }
  }
  console.log('两期快照均通过校验，已写入 public/data/。');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
