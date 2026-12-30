import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { GAME_SPECS, validateSnapshot } from './lib/validate.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function main() {
  for (const gameId of Object.keys(GAME_SPECS)) {
    const file = path.join(ROOT, 'public', 'data', `${gameId}.json`);
    const snapshot = JSON.parse(await readFile(file, 'utf8'));
    validateSnapshot(snapshot, gameId);
    const latest = snapshot.draws[0];
    const oldest = snapshot.draws[snapshot.draws.length - 1];
    console.log(
      `✓ ${snapshot.displayName}：${snapshot.count} 期，` +
        `${oldest.issue}（${oldest.drawDate}）→ ${latest.issue}（${latest.drawDate}），` +
        `抓取于 ${snapshot.fetchedAt}`,
    );
  }
  console.log('全部快照通过结构与业务规则校验。');
}

main().catch((error) => {
  console.error('快照校验失败:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
