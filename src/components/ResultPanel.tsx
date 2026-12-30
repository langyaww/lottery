import { Fragment } from 'react';
import type { GameConfig, WindowSize } from '../domain/games';
import type { SelectionMode } from '../data/types';
import type { GeneratedGroup } from '../domain/selection';
import { groupToText } from '../domain/selection';
import { formatDateTime, pad2 } from '../domain/format';
import { IconCheck, IconCopy, IconInfo, IconSpark } from './icons';
import { NumberBall } from './NumberBall';

export type CopyState = 'idle' | 'copied' | 'failed';

export interface ResultMeta {
  mode: SelectionMode;
  windowSize: WindowSize;
  groupCount: number;
  generatedAt: string;
  latestIssue: string;
}

interface ResultPanelProps {
  game: GameConfig;
  groups: GeneratedGroup[] | null;
  previewGroups: GeneratedGroup[] | null;
  rolling: boolean;
  error: string | null;
  meta: ResultMeta | null;
  copyState: CopyState;
  onCopy: () => void;
}

function ResultGroups({
  game,
  groups,
  rolling,
}: {
  game: GameConfig;
  groups: GeneratedGroup[];
  rolling: boolean;
}) {
  return (
    <div
      className={`result-groups${rolling ? ' result-groups--rolling' : ''}`}
      role="list"
      aria-label={rolling ? '正在变化的模拟号码' : '模拟选号结果'}
    >
      {groups.map((group, index) => (
        <div
          className="result-group"
          key={index}
          role="listitem"
          aria-label={groupToText(game.id, group, index + 1)}
          style={rolling ? undefined : { animationDelay: `${index * 48}ms` }}
        >
          <span className="group-number">{pad2(index + 1)}</span>
          <div className="ticket-balls" aria-hidden="true">
            {game.zones.map((zone, zoneIndex) => (
              <Fragment key={zone.id}>
                {zoneIndex > 0 && <span className="ticket-plus">+</span>}
                <span className="ticket-zone">
                  {(group.numbers[zone.id] ?? []).map((value) => (
                    <NumberBall key={value} value={value} tone={zone.tone} size="md" />
                  ))}
                </span>
              </Fragment>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function ResultPanel({
  game,
  groups,
  previewGroups,
  rolling,
  error,
  meta,
  copyState,
  onCopy,
}: ResultPanelProps) {
  const hasResult = Boolean(groups && meta && groups.length > 0);
  const copyLabel =
    copyState === 'copied' ? '已复制' : copyState === 'failed' ? '复制失败' : '复制全部';

  return (
    <section className="panel result-panel" aria-labelledby="result-title">
      <div className="results-head">
        <div>
          <span className="eyebrow">SIMULATION RESULT</span>
          <h2 id="result-title">摇号结果</h2>
        </div>
        <button
          type="button"
          className="ghost-button"
          onClick={onCopy}
          disabled={!hasResult || rolling || Boolean(error) || copyState === 'copied'}
        >
          {copyState === 'copied' ? <IconCheck /> : <IconCopy />}
          {copyLabel}
        </button>
      </div>

      <div className="result-body">
        <span className="sr-only" role="status" aria-live="polite">
          {rolling
            ? '正在模拟摇号'
            : hasResult && groups
              ? `模拟摇号完成，共生成 ${groups.length} 组号码`
              : ''}
        </span>

        {error ? (
          <div className="results-message results-error" role="alert">
            <span className="results-message-icon">
              <IconInfo />
            </span>
            <h3>这次没有摇出来</h3>
            <p>{error}</p>
            <span className="results-message-note">不会展示不完整或不合法的号码。</span>
          </div>
        ) : rolling ? (
          <div className="rolling-state">
            <div className="rolling-banner">
              <span className="rolling-dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              正在模拟摇号，号码马上揭晓…
            </div>
            {previewGroups && previewGroups.length > 0 ? (
              <ResultGroups game={game} groups={previewGroups} rolling />
            ) : (
              <div className="rolling-placeholder" aria-hidden="true">
                <span className="rolling-bar" />
                <span className="rolling-bar" />
                <span className="rolling-bar" />
              </div>
            )}
          </div>
        ) : hasResult && groups && meta ? (
          <>
            <div className="results-meta">
              <span className="result-chip result-chip--accent">
                {meta.mode === 'weighted' ? '统计加权' : '纯随机'}
              </span>
              {meta.mode === 'weighted' && (
                <span className="result-chip">参考最近 {meta.windowSize} 期</span>
              )}
              <span className="result-chip">基于第 {meta.latestIssue} 期数据</span>
              <span className="result-chip">{formatDateTime(meta.generatedAt)} 生成</span>
            </div>
            <ResultGroups game={game} groups={groups} rolling={false} />
            <p className="result-footnote">
              {meta.mode === 'weighted'
                ? '由位置权重经动态规划加权抽样生成。模型分数不是中奖概率，这组号码也不会比其他号码更可能出现。'
                : '由本机加密随机数等概率抽取生成，与统计加权方法的中奖概率完全相同。'}
            </p>
          </>
        ) : (
          <div className="empty-results">
            <div className="empty-balls" aria-hidden="true">
              <span className="empty-ball empty-ball--red">?</span>
              <span className="empty-ball empty-ball--blue">?</span>
              <span className="empty-ball empty-ball--plain">?</span>
            </div>
            <h3>还没有号码</h3>
            <p>在左侧选择彩种与摇号方式，点击「开始模拟摇号」，这里会出现你的号码。</p>
            <span className="empty-hint">
              <IconSpark />
              最多一次生成 10 组，全部在本机完成
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
