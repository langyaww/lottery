import { useEffect, useMemo, useRef, useState } from 'react';
import type { GameId, SelectionMode, Snapshot } from '../data/types';
import {
  DEFAULT_GROUP_COUNT,
  GAME_LIST,
  GAMES,
  MAX_GROUP_COUNT,
  MIN_GROUP_COUNT,
  WINDOW_OPTIONS,
  type WindowSize,
} from '../domain/games';
import { computeZoneStats } from '../domain/stats';
import { createCryptoRandom } from '../domain/random';
import {
  allGroupsToText,
  generateGroups,
  type GeneratedGroup,
} from '../domain/selection';
import { formatDateTime } from '../domain/format';
import { GameSwitch } from '../components/GameSwitch';
import { SegmentedControl } from '../components/SegmentedControl';
import { PositionCandidates } from '../components/PositionCandidates';
import { ResultPanel, type CopyState, type ResultMeta } from '../components/ResultPanel';
import {
  IconChart,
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
  const [mode, setMode] = useState<SelectionMode>('weighted');
  const [windowSize, setWindowSize] = useState<WindowSize>(200);
  const [groupCount, setGroupCount] = useState(DEFAULT_GROUP_COUNT);
  const [groups, setGroups] = useState<GeneratedGroup[] | null>(null);
  const [previewGroups, setPreviewGroups] = useState<GeneratedGroup[] | null>(null);
  const [meta, setMeta] = useState<ResultMeta | null>(null);
  const [rolling, setRolling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copyState, setCopyState] = useState<CopyState>('idle');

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
  const windowedDraws = useMemo(
    () => snapshot.draws.slice(0, windowSize),
    [snapshot, windowSize],
  );
  const zoneStats = useMemo(
    () => game.zones.map((zone) => computeZoneStats(windowedDraws, zone)),
    [game, windowedDraws],
  );

  const clearResult = () => {
    sessionRef.current += 1;
    stopTimer();
    setPreviewGroups(null);
    setGroups(null);
    setMeta(null);
    setRolling(false);
    setError(null);
    setCopyState('idle');
  };

  const handleGameChange = (nextGame: GameId) => {
    if (rolling) return;
    clearResult();
    setGameId(nextGame);
  };

  const handleModeChange = (nextMode: SelectionMode) => {
    if (rolling) return;
    clearResult();
    setMode(nextMode);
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
    setCopyState('idle');
    setGroups(null);
    setMeta(null);
    setPreviewGroups(null);

    const options = { mode, windowSize, groupCount };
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
      mode,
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

  const handleCopy = async () => {
    if (!groups || !meta) return;
    const text = [
      `彩数笔记 · 模拟选号（${game.name}）`,
      allGroupsToText(gameId, groups),
      `生成时间：${formatDateTime(meta.generatedAt)}`,
      '仅供娱乐参考，不构成投注建议。',
    ].join('\n');
    try {
      await copyText(text);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
  };

  return (
    <main id="main" className="page">
      <div className="container">
        <section className="page-intro">
          <div className="intro-main">
            <span className="eyebrow">SIMULATION STUDIO · 02</span>
            <h1>
              从数据里，<span>取一点灵感。</span>
            </h1>
            <p>
              以每个位置的统计权重生成几组号码，也可以切到纯随机做对照。
              它们的中奖概率完全相同，这里只是换一种更可解释的玩法。
            </p>
          </div>
          <aside className="intro-note intro-note--blue" aria-label="模拟摇号提示">
            <span className="intro-note-label">模拟摇号</span>
            <p>
              本机随机，
              <br />
              <em>非官方开奖</em>。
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
              <span className="field-label" id="mode-label">
                选号方式
              </span>
              <div className="mode-options" role="group" aria-labelledby="mode-label">
                <button
                  type="button"
                  className="mode-card"
                  aria-pressed={mode === 'weighted'}
                  onClick={() => handleModeChange('weighted')}
                  disabled={rolling}
                >
                  <span className="mode-icon">
                    <IconChart />
                  </span>
                  <span className="mode-copy">
                    <strong>统计加权</strong>
                    <small>按位置权重进行合法组合抽样</small>
                  </span>
                  <span className="mode-radio" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="mode-card"
                  aria-pressed={mode === 'random'}
                  onClick={() => handleModeChange('random')}
                  disabled={rolling}
                >
                  <span className="mode-icon">
                    <IconDice />
                  </span>
                  <span className="mode-copy">
                    <strong>纯随机对照</strong>
                    <small>每个合法组合等概率抽取</small>
                  </span>
                  <span className="mode-radio" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="field">
              <span className="field-label">
                参考期数
                <span className="field-hint">
                  {mode === 'random' ? '纯随机模式不读取历史窗口' : '截至最新一期'}
                </span>
              </span>
              <SegmentedControl<WindowSize>
                options={WINDOW_SEGMENTS}
                value={windowSize}
                onChange={handleWindowChange}
                ariaLabel="选择参考期数"
                disabled={mode === 'random' || rolling}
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
            copyState={copyState}
            onCopy={handleCopy}
          />
        </div>

        <section className="panel model-panel" aria-labelledby="model-title">
          <header className="panel-head">
            <div>
              <span className="eyebrow">MODEL SNAPSHOT</span>
              <h2 id="model-title" className="panel-title-large">
                位置权重速览
              </h2>
            </div>
            <div className="model-badges">
              <span className="meta-pill">
                {mode === 'weighted' ? '统计加权模式' : '纯随机模式'}
              </span>
              <span className="meta-pill">参考最近 {windowSize} 期</span>
            </div>
          </header>
          <p className="panel-desc">
            每个位置的权重由长期位置频率、近期衰减频率和理论位置分布共同得到。
            权重越高，在加权摇号中被抽中的机会越大，但不代表更可能中奖。
          </p>
          {mode === 'random' && (
            <div className="model-random-note">
              <IconInfo />
              当前按纯随机方式摇号，下面的位置权重不会参与本次抽取，仅作为统计参考。
            </div>
          )}

          {zoneStats.map((stats) => (
            <div className="model-zone" key={stats.zone.id}>
              <div className="model-zone-head">
                <span
                  className={`zone-dot zone-dot--${stats.zone.tone}`}
                  aria-hidden="true"
                />
                <strong>{stats.zone.label}</strong>
                <small>
                  {stats.zone.max} 个号码中开出 {stats.zone.count} 个 · {stats.zone.count} 个位置
                </small>
              </div>
              <PositionCandidates stats={stats} variant="grid" />
            </div>
          ))}

          <div className="model-formula">
            <IconInfo />
            <p>
              <strong>怎么算的：</strong>
              以理论位置分布做平滑先验（α = 10），融合长期位置频率与半衰期 30
              期的近期加权频率（β = 0.25），再用动态规划在合法递增组合上按权重随机抽样。
              模型权重不是中奖概率，仅用于生成一组可解释的参考号码。
            </p>
          </div>
        </section>

        <section className="probability-note" aria-labelledby="probability-title">
          <div>
            <span className="eyebrow">PROBABILITY NOTE</span>
            <h3 id="probability-title">
              选号方式不同，
              <br />
              单注头奖概率相同。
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
