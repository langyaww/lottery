import { useEffect, useMemo, useRef, useState } from 'react';
import type { AlgorithmId, GameId, Snapshot } from '../data/types';
import {
  DEFAULT_GROUP_COUNT,
  GAME_LIST,
  GAMES,
  MAX_GROUP_COUNT,
  MIN_GROUP_COUNT,
  WINDOW_OPTIONS,
  type WindowSize,
} from '../domain/games';
import { DEFAULT_ALGORITHM_ID, getAlgorithm } from '../domain/algorithms';
import {
  STAKE_PER_BET,
  getDefaultFormat,
  getFormat,
  getFormats,
  getZoneSelectCount,
} from '../domain/formats';
import { computeZoneStats } from '../domain/stats';
import { createCryptoRandom } from '../domain/random';
import {
  allGroupsToText,
  generateGroups,
  groupToText,
  type GeneratedGroup,
} from '../domain/selection';
import { formatDateTime } from '../domain/format';
import { AlgorithmPicker } from '../components/AlgorithmPicker';
import { FormatPicker } from '../components/FormatPicker';
import { GameSwitch } from '../components/GameSwitch';
import { SegmentedControl } from '../components/SegmentedControl';
import { PositionCandidates } from '../components/PositionCandidates';
import {
  ResultPanel,
  type CopyFeedback,
  type ResultMeta,
} from '../components/ResultPanel';
import {
  IconDice,
  IconInfo,
  IconMinus,
  IconPlus,
  IconShuffle,
} from '../components/icons';

interface PickerPageProps {
  snapshots: Record<GameId, Snapshot>;
}

const WINDOW_SEGMENTS = WINDOW_OPTIONS.map((value) => ({
  value,
  label: `${value} 期`,
}));

async function copyText(text: string): Promise<void> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
  } catch {
    // 某些浏览器在非安全上下文会拒绝 Clipboard API，继续尝试兼容方式。
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '-1000px';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const succeeded = document.execCommand('copy');
  textarea.remove();
  if (!succeeded) throw new Error('复制失败');
}

export function PickerPage({ snapshots }: PickerPageProps) {
  const [gameId, setGameId] = useState<GameId>('ssq');
  const [algorithmId, setAlgorithmId] = useState<AlgorithmId>(DEFAULT_ALGORITHM_ID);
  const [formatId, setFormatId] = useState(() => getDefaultFormat('ssq').id);
  const [windowSize, setWindowSize] = useState<WindowSize>(200);
  const [groupCount, setGroupCount] = useState(DEFAULT_GROUP_COUNT);
  const [groups, setGroups] = useState<GeneratedGroup[] | null>(null);
  const [previewGroups, setPreviewGroups] = useState<GeneratedGroup[] | null>(null);
  const [meta, setMeta] = useState<ResultMeta | null>(null);
  const [rolling, setRolling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<CopyFeedback>(null);

  const timerRef = useRef<number | null>(null);
  const sessionRef = useRef(0);

  const stopTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(
    () => () => {
      sessionRef.current += 1;
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
    },
    [],
  );

  const game = GAMES[gameId];
  const snapshot = snapshots[gameId];
  const algorithm = getAlgorithm(algorithmId);
  const format =
    getFormats(gameId).find((item) => item.id === formatId) ?? getDefaultFormat(gameId);
  const windowedDraws = useMemo(
    () => snapshot.draws.slice(0, windowSize),
    [snapshot, windowSize],
  );
  const zoneStats = useMemo(() => {
    if (!algorithm.usesHistory || !algorithm.params) return [];
    return game.zones.map((zone) => computeZoneStats(windowedDraws, zone, algorithm.params!));
  }, [algorithm, game, windowedDraws]);
  const totalBets = format.betCount * groupCount;
  const totalCost = totalBets * STAKE_PER_BET;

  const clearResult = () => {
    sessionRef.current += 1;
    stopTimer();
    setPreviewGroups(null);
    setGroups(null);
    setMeta(null);
    setRolling(false);
    setError(null);
    setFeedback(null);
  };

  const handleGameChange = (nextGame: GameId) => {
    if (rolling) return;
    clearResult();
    setGameId(nextGame);
    setFormatId(getDefaultFormat(nextGame).id);
  };

  const handleAlgorithmChange = (nextAlgorithm: AlgorithmId) => {
    if (rolling) return;
    clearResult();
    setAlgorithmId(nextAlgorithm);
  };

  const handleFormatChange = (nextFormatId: string) => {
    if (rolling) return;
    clearResult();
    setFormatId(nextFormatId);
  };

  const handleWindowChange = (nextWindow: WindowSize) => {
    if (rolling) return;
    clearResult();
    setWindowSize(nextWindow);
  };

  const handleGroupCountChange = (nextCount: number) => {
    if (rolling) return;
    clearResult();
    setGroupCount(Math.min(MAX_GROUP_COUNT, Math.max(MIN_GROUP_COUNT, nextCount)));
  };

  const handleDraw = () => {
    if (rolling) return;
    stopTimer();
    setError(null);
    setFeedback(null);
    setGroups(null);
    setMeta(null);
    setPreviewGroups(null);

    const options = {
      algorithm: algorithmId,
      windowSize,
      groupCount,
      formatId: format.id,
    };
    let finalGroups: GeneratedGroup[];
    try {
      finalGroups = generateGroups(snapshot, gameId, options, createCryptoRandom());
    } catch (drawError) {
      setError(
        drawError instanceof Error ? drawError.message : '摇号失败，请稍后重试。',
      );
      return;
    }

    const nextMeta: ResultMeta = {
      algorithm: algorithmId,
      formatId: format.id,
      windowSize,
      groupCount,
      generatedAt: new Date().toISOString(),
      latestIssue: snapshot.latestIssue,
    };
    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) {
      setGroups(finalGroups);
      setMeta(nextMeta);
      return;
    }

    const session = sessionRef.current + 1;
    sessionRef.current = session;
    setRolling(true);
    const totalFrames = 13;
    let frame = 0;

    const tick = () => {
      if (session !== sessionRef.current) return;
      frame += 1;
      if (frame >= totalFrames) {
        stopTimer();
        setPreviewGroups(null);
        setGroups(finalGroups);
        setMeta(nextMeta);
        setRolling(false);
        return;
      }
      try {
        setPreviewGroups(
          generateGroups(snapshot, gameId, options, createCryptoRandom()),
        );
      } catch (drawError) {
        stopTimer();
        setPreviewGroups(null);
        setRolling(false);
        setError(
          drawError instanceof Error ? drawError.message : '摇号失败，请稍后重试。',
        );
      }
    };

    tick();
    if (session === sessionRef.current) {
      timerRef.current = window.setInterval(tick, 78);
    }
  };

  const handleCopyAll = async () => {
    if (!groups || !meta) return;
    const resultAlgorithm = getAlgorithm(meta.algorithm);
    const resultFormat = getFormat(gameId, meta.formatId);
    const text = [
      `彩数笔记 · 模拟选号（${game.name}）`,
      `算法：${resultAlgorithm.label} · 号码规模：${resultFormat.label}${resultFormat.isCompound ? ' 复式' : ' 单式'}（每组 ${resultFormat.betCount} 注）`,
      allGroupsToText(gameId, groups),
      `生成时间：${formatDateTime(meta.generatedAt)}`,
      '仅供娱乐参考，不构成投注建议。',
    ].join('\n');
    try {
      await copyText(text);
      setFeedback({ status: 'copied', target: 'all' });
    } catch {
      setFeedback({ status: 'failed', target: 'all' });
    }
  };

  const handleCopyGroup = async (index: number) => {
    if (!groups || !meta) return;
    const group = groups[index];
    if (!group) return;
    try {
      await copyText(groupToText(gameId, group, index + 1));
      setFeedback({ status: 'copied', target: index });
    } catch {
      setFeedback({ status: 'failed', target: index });
    }
  };

  return (
    <main id="main" className="page">
      <div className="container">
        <section className="page-intro">
          <div className="intro-main">
            <span className="eyebrow">SIMULATION STUDIO · 02</span>
            <h1>
              从数据里<span>取一点灵感</span>
            </h1>
            <p>
              换一种算法，或换一种号码规模，看看位置统计会给出怎样的参考号码。
              无论怎么选择，它们的中奖概率完全相同，这里只是换一种更可解释的玩法。
            </p>
          </div>
          <aside className="intro-note intro-note--blue" aria-label="模拟摇号提示">
            <span className="intro-note-label">模拟摇号</span>
            <p>
              本机随机
              <br />
              <em>非官方开奖</em>
            </p>
            <span>仅供娱乐参考，不构成投注建议。</span>
          </aside>
        </section>

        <div className="picker-layout">
          <aside className="panel control-panel" aria-labelledby="setup-title">
            <div className="control-head">
              <span className="eyebrow">SETUP</span>
              <h2 id="setup-title">摇号设置</h2>
            </div>

            <div className="field">
              <span className="field-label">彩种</span>
              <GameSwitch
                value={gameId}
                onChange={handleGameChange}
                variant="compact"
                disabled={rolling}
              />
            </div>

            <div className="field">
              <span className="field-label">计算算法</span>
              <AlgorithmPicker
                value={algorithmId}
                onChange={handleAlgorithmChange}
                disabled={rolling}
              />
            </div>

            <div className="field">
              <span className="field-label">
                参考期数
                <span className="field-hint">
                  {algorithm.usesHistory ? '截至最新一期' : '纯随机模式不读取历史窗口'}
                </span>
              </span>
              <SegmentedControl<WindowSize>
                options={WINDOW_SEGMENTS}
                value={windowSize}
                onChange={handleWindowChange}
                ariaLabel="选择参考期数"
                disabled={!algorithm.usesHistory || rolling}
              />
            </div>

            <div className="field">
              <span className="field-label">
                号码规模
                <span className="field-hint">{game.zones.map((zone) => zone.label).join(' + ')}</span>
              </span>
              <FormatPicker
                game={game}
                value={format.id}
                onChange={handleFormatChange}
                disabled={rolling}
              />
            </div>

            <div className="field field--inline">
              <span className="field-label">
                生成组数
                <span className="field-hint">
                  {MIN_GROUP_COUNT}–{MAX_GROUP_COUNT} 组
                </span>
              </span>
              <div className="stepper">
                <button
                  type="button"
                  onClick={() => handleGroupCountChange(groupCount - 1)}
                  disabled={groupCount <= MIN_GROUP_COUNT || rolling}
                  aria-label="减少一组"
                >
                  <IconMinus />
                </button>
                <output aria-live="polite">
                  {groupCount}
                  <small>组</small>
                </output>
                <button
                  type="button"
                  onClick={() => handleGroupCountChange(groupCount + 1)}
                  disabled={groupCount >= MAX_GROUP_COUNT || rolling}
                  aria-label="增加一组"
                >
                  <IconPlus />
                </button>
              </div>
            </div>

            <p className="bet-summary" aria-live="polite">
              <strong>
                {groupCount} 组 × 每组 {format.betCount} 注 = {totalBets} 注
              </strong>
              <span>
                按每注 {STAKE_PER_BET} 元估算参考金额 {totalCost} 元
                {gameId === 'dlt' ? '，不含追加投注' : ''}；仅为注数换算，不构成购买建议。
              </span>
            </p>

            <button
              type="button"
              className="draw-button"
              onClick={handleDraw}
              disabled={rolling}
            >
              {rolling ? <span className="spinner" aria-hidden="true" /> : <IconShuffle />}
              {rolling ? '正在模拟摇号…' : '开始模拟摇号'}
            </button>
            <p className="control-note">
              <IconInfo />
              号码只在当前浏览器中随机生成，不会上传或保存。摇号过程为模拟动画，与官方摇奖无关。
            </p>
          </aside>

          <ResultPanel
            game={game}
            groups={groups}
            previewGroups={previewGroups}
            rolling={rolling}
            error={error}
            meta={meta}
            feedback={feedback}
            onCopyAll={handleCopyAll}
            onCopyGroup={handleCopyGroup}
          />
        </div>

        <section className="panel model-panel" aria-labelledby="model-title">
          <header className="panel-head">
            <div>
              <span className="eyebrow">ALGORITHM SNAPSHOT</span>
              <h2 id="model-title" className="panel-title-large">
                {algorithm.usesHistory ? '位置权重速览' : '等概率随机'}
              </h2>
            </div>
            <div className="model-badges">
              <span className="meta-pill">{algorithm.label}</span>
              {algorithm.usesHistory ? (
                <span className="meta-pill">参考最近 {windowSize} 期</span>
              ) : (
                <span className="meta-pill">不读取历史窗口</span>
              )}
              <span className="meta-pill">号码规模 {format.label}</span>
            </div>
          </header>
          <p className="panel-desc">
            {algorithm.description}
            {algorithm.usesHistory
              ? ' 权重越高，在所选算法下被抽中的机会越大，但不代表更可能中奖。'
              : ' 每个合法组合机会相同，中奖概率与其他算法完全一致。'}
          </p>

          {algorithm.usesHistory ? (
            <>
              <div className="model-param-row">
                {algorithm.paramNotes.map((note) => (
                  <span key={note}>{note}</span>
                ))}
                <span>{format.isCompound ? '复式按号码合并权重' : '单式按位置权重'}</span>
              </div>

              {zoneStats.map((stats) => (
                <div className="model-zone" key={stats.zone.id}>
                  <div className="model-zone-head">
                    <span
                      className={`zone-dot zone-dot--${stats.zone.tone}`}
                      aria-hidden="true"
                    />
                    <strong>{stats.zone.label}</strong>
                    <small>
                      {stats.zone.max} 个号码 · 基础位置 {stats.zone.count} 个 · 本次选{' '}
                      {getZoneSelectCount(format, stats.zone.id)} 个
                    </small>
                  </div>
                  <PositionCandidates stats={stats} variant="grid" />
                </div>
              ))}

              <div className="model-formula">
                <IconInfo />
                <p>
                  <strong>抽样方式：</strong>
                  单式号码以各位置权重通过动态规划在合法递增组合上抽样；复式号码把各位置权重合并为号码权重后不放回抽取所需数量。
                  模型权重不是中奖概率。
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="model-random-card">
                <span className="model-random-icon" aria-hidden="true">
                  <IconDice />
                </span>
                <div>
                  <h3>在全部合法组合中等概率抽取</h3>
                  <p>
                    纯随机不读取历史数据，也不使用位置权重。无论是单式还是 {format.label}{' '}
                    复式，每个合法单式组合的概率完全相同。
                  </p>
                </div>
              </div>
              <div className="model-formula">
                <IconInfo />
                <p>
                  <strong>抽样方式：</strong>
                  使用浏览器加密随机源，在当前号码规模对应的号码池中不放回抽取所需数量。客观中奖概率与其他算法相同。
                </p>
              </div>
            </>
          )}
        </section>

        <section className="probability-note" aria-labelledby="probability-title">
          <div>
            <span className="eyebrow">PROBABILITY NOTE</span>
            <h3 id="probability-title">
              选号方式不同
              <br />
              单注头奖概率相同
            </h3>
          </div>
          <div className="odds-list">
            {GAME_LIST.map((item) => (
              <div
                className={`odds-item${item.id === gameId ? ' is-current' : ''}`}
                key={item.id}
              >
                <span>{item.name}单注一等奖</span>
                <strong>1 / {item.jackpotOdds.toLocaleString('en-US')}</strong>
              </div>
            ))}
          </div>
          <p>
            中奖概率由游戏规则决定，统计加权、随机选号或任何其他方法都无法改变它。
            请理性购彩、量力而行；未成年人不得购买彩票或兑奖。以上内容仅为娱乐参考。
          </p>
        </section>
      </div>
    </main>
  );
}
