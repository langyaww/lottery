import { useMemo, useState } from 'react';
import type { GameId, Snapshot, ZoneId } from '../data/types';
import {
  GAMES,
  WINDOW_OPTIONS,
  getGame,
  getZone,
  type WindowSize,
} from '../domain/games';
import { computeZoneStats } from '../domain/stats';
import { formatDateTime, pad2 } from '../domain/format';
import { GameSwitch } from '../components/GameSwitch';
import { SegmentedControl } from '../components/SegmentedControl';
import { LatestDrawCard } from '../components/LatestDrawCard';
import { FrequencyChart } from '../components/FrequencyChart';
import { PositionHeatmap } from '../components/PositionHeatmap';
import { PositionCandidates } from '../components/PositionCandidates';
import { HistoryTable } from '../components/HistoryTable';
import { IconInfo } from '../components/icons';

interface StatsPageProps {
  snapshots: Record<GameId, Snapshot>;
}

const WINDOW_SEGMENTS = WINDOW_OPTIONS.map((value) => ({
  value,
  label: `${value} 期`,
}));

export function StatsPage({ snapshots }: StatsPageProps) {
  const [gameId, setGameId] = useState<GameId>('ssq');
  const [zoneId, setZoneId] = useState<ZoneId>('red');
  const [windowSize, setWindowSize] = useState<WindowSize>(200);

  const game = GAMES[gameId];
  const snapshot = snapshots[gameId];
  const zone = getZone(gameId, zoneId);
  const windowedDraws = useMemo(
    () => snapshot.draws.slice(0, windowSize),
    [snapshot, windowSize],
  );
  const stats = useMemo(
    () => computeZoneStats(windowedDraws, zone),
    [windowedDraws, zone],
  );

  const handleGameChange = (nextGame: GameId) => {
    setGameId(nextGame);
    setZoneId(getGame(nextGame).zones[0]?.id ?? 'red');
  };

  const positionRange =
    zone.count === 1 ? '第 1 位' : `第 1–${zone.count} 位`;
  const hotRate = (stats.highestOverallCount / stats.drawCount) * 100;

  return (
    <main id="main" className="page">
      <div className="container">
        <section className="page-intro">
          <div className="intro-main">
            <span className="eyebrow">LOTTERY DATA NOTES · 01</span>
            <h1>
              把随机，<span>看得更清楚。</span>
            </h1>
            <p>
              最近 200 期开奖数据、号码频率与位置分布。每张图都给出纯随机开奖下的理论基线，
              帮你分辨哪些是规律，哪些只是正常的波动。
            </p>
          </div>
          <aside className="intro-note" aria-label="阅读提示">
            <span className="intro-note-label">阅读之前</span>
            <p>
              频率描述过去，
              <br />
              <em>随机</em>决定下一期。
            </p>
            <span>历史数据不能预测开奖结果。</span>
          </aside>
        </section>

        <div className="game-bar">
          <GameSwitch value={gameId} onChange={handleGameChange} />
          <div className="data-stamp" title={`数据抓取时间：${snapshot.fetchedAt}`}>
            <span className="status-dot" aria-hidden="true" />
            数据快照 · 更新于 {formatDateTime(snapshot.fetchedAt)}
          </div>
        </div>

        <LatestDrawCard game={game} snapshot={snapshot} />

        <section className="analysis-section" aria-labelledby="analysis-title">
          <div className="section-head">
            <div>
              <span className="eyebrow">NUMBER STUDIO</span>
              <h2 id="analysis-title">位置与号码</h2>
              <p>同一个号码，出现在不同位置的机会并不相同。先看整体冷热，再看它通常排在什么位置。</p>
            </div>
            <div className="analysis-controls">
              <span className="control-label">统计窗口</span>
              <SegmentedControl<WindowSize>
                options={WINDOW_SEGMENTS}
                value={windowSize}
                onChange={setWindowSize}
                ariaLabel="选择统计窗口"
              />
            </div>
          </div>

          <div className="zone-toolbar">
            <div className="zone-tabs" role="group" aria-label="选择统计区域">
              {game.zones.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="zone-tab"
                  aria-pressed={zoneId === item.id}
                  onClick={() => setZoneId(item.id)}
                >
                  <span className={`zone-dot zone-dot--${item.tone}`} aria-hidden="true" />
                  {item.label}
                  <small>{item.count} 位</small>
                </button>
              ))}
            </div>
            <p className="zone-summary" aria-live="polite">
              最近 {windowSize} 期，{zone.label}共出现 {stats.totalNumbers} 次；
              每个位置每期恰好出现 1 个号码。
            </p>
          </div>

          <article className="panel chart-card" aria-labelledby="frequency-title">
            <header className="panel-head">
              <div>
                <span className="eyebrow">FREQUENCY</span>
                <h3 id="frequency-title">{zone.label}号码出现次数</h3>
              </div>
              <div className="panel-meta">
                <span className="meta-pill">
                  出现最多 {pad2(stats.highestOverallNumber)} 号 · {stats.highestOverallCount} 次
                </span>
              </div>
            </header>
            <p className="panel-desc">
              柱形为号码在最近 {windowSize} 期中的实际出现次数。虚线是理论均值，
              浅色带是纯随机开奖下 95% 的正常波动区间。
            </p>
            <FrequencyChart stats={stats} />
            <div className="chart-legend">
              <span>
                <i className={`legend-bar legend-bar--${zone.tone}`} aria-hidden="true" />
                实际次数（最多 {pad2(stats.highestOverallNumber)} 号 {stats.highestOverallCount} 次，{hotRate.toFixed(1)}%）
              </span>
              <span>
                <i className="legend-line" aria-hidden="true" />
                理论均值 {stats.expectedCountPerNumber.toFixed(1)} 次
              </span>
              <span>
                <i className="legend-band" aria-hidden="true" />
                95% 波动区间 {stats.overallBand.low}–{stats.overallBand.high} 次
              </span>
            </div>
          </article>

          <div className="analysis-grid">
            <article className="panel chart-card heatmap-card" aria-labelledby="heatmap-title">
              <header className="panel-head">
                <div>
                  <span className="eyebrow">POSITION MAP</span>
                  <h3 id="heatmap-title">{zone.label}位置热力图</h3>
                </div>
                <div className="panel-meta">
                  <span className="meta-pill">{positionRange}</span>
                </div>
              </header>
              <p className="panel-desc">
                每一行是一个排序位置，每一格是号码在该位置出现的次数；颜色越深表示次数越多。
                悬停或轻触格子可查看频率与理论位置概率。
              </p>
              <div className="heatmap-scroll">
                <PositionHeatmap stats={stats} />
              </div>
              <p className="chart-footnote">
                位置按开奖号码升序排列，不是出球顺序。空白格表示该位置不可能出现该号码，
                0 表示可以出现但最近 {windowSize} 期尚未出现。
                <span className="scroll-hint"> · 左右滑动查看完整图表</span>
              </p>
            </article>

            <div className="side-stack">
              <article className="panel candidate-panel" aria-labelledby="candidate-title">
                <header className="panel-head">
                  <div>
                    <span className="eyebrow">POSITION WEIGHTS</span>
                    <h3 id="candidate-title">各位置权重前三</h3>
                  </div>
                </header>
                <p className="panel-desc">
                  经理论分布平滑与近期加权后的抽样权重。权重越高越容易被摇到，但不是中奖概率。
                </p>
                <PositionCandidates stats={stats} variant="list" />
                <div className="formula-chips" aria-label="模型初始参数">
                  <span>平滑 α 10</span>
                  <span>近期占比 β 0.25</span>
                  <span>半衰期 30 期</span>
                </div>
              </article>

              <aside className="method-note">
                <IconInfo />
                <div>
                  <h4>怎样理解“位置”？</h4>
                  <p>
                    号码开奖后按升序排列，越靠前的位置天然偏向小号。各位置的理论分布本来就不同，
                    所以要对照理论值来看频率。位置不是出球顺序，也不影响是否中奖。
                  </p>
                </div>
              </aside>
            </div>
          </div>
        </section>

        <HistoryTable game={game} snapshot={snapshot} />
      </div>
    </main>
  );
}
