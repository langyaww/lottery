import { Fragment } from 'react';
import type { AlgorithmId } from '../data/types';
import type { GameConfig, WindowSize } from '../domain/games';
import { getAlgorithm } from '../domain/algorithms';
import { getFormat } from '../domain/formats';
import type { GeneratedGroup } from '../domain/selection';
import { groupToText } from '../domain/selection';
import { formatDateTime, pad2 } from '../domain/format';
import { IconCheck, IconCopy, IconInfo, IconSpark } from './icons';
import { NumberBall } from './NumberBall';

export type CopyFeedback =
  | { status: 'copied' | 'failed'; target: 'all' | number }
  | null;

export interface ResultMeta {
  algorithm: AlgorithmId;
  formatId: string;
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
  feedback: CopyFeedback;
  onCopyAll: () => void;
  onCopyGroup: (index: number) => void;
}

function ResultGroups({
  game,
  groups,
  rolling,
  feedback,
  onCopyGroup,
}: {
  game: GameConfig;
  groups: GeneratedGroup[];
  rolling: boolean;
  feedback: CopyFeedback;
  onCopyGroup: (index: number) => void;
}) {
  return (
    <div
      className={`result-groups${rolling ? ' result-groups--rolling' : ''}`}
      role="list"
      aria-label={rolling ? '正在变化的模拟号码' : '模拟选号结果'}
    >
      {groups.map((group, index) => {
        const copied = feedback?.status === 'copied' && feedback.target === index;
        const failed = feedback?.status === 'failed' && feedback.target === index;
        return (
          <div
            className="result-group"
            key={index}
            role="listitem"
            aria-label={groupToText(game.id, group, index + 1)}
            style={rolling ? undefined : { animationDelay: `${index * 48}ms` }}
          >
            <span className="group-number">{pad2(index + 1)}</span>
            <div className="ticket-main">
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
              {!rolling && (
              <button
                type="button"
                className={`group-copy-button${copied ? ' is-copied' : ''}`}
                onClick={() => onCopyGroup(index)}
                disabled={copied}
                aria-label={`复制第 ${index + 1} 组`}
              >
                {copied ? <IconCheck /> : <IconCopy />}
                <span>{copied ? '已复制' : failed ? '重试' : '复制'}</span>
              </button>
              )}
            </div>
          </div>
        );
      })}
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
  feedback,
  onCopyAll,
  onCopyGroup,
}: ResultPanelProps) {
  const hasResult = Boolean(groups && meta && groups.length > 0);
  const copyAllCopied = feedback?.status === 'copied' && feedback.target === 'all';
  const copyAllFailed = feedback?.status === 'failed' && feedback.target === 'all';
  const copyLabel = copyAllCopied ? '已复制' : copyAllFailed ? '复制失败' : '复制全部';
  const algorithm = meta ? getAlgorithm(meta.algorithm) : null;
  const format = meta ? getFormat(game.id, meta.formatId) : null;
  const copyStatusMessage = !feedback
    ? ''
    : feedback.status === 'failed'
      ? '复制失败，请重试'
      : feedback.target === 'all'
        ? '已复制全部号码'
        : `已复制第 ${feedback.target + 1} 组`;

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
          onClick={onCopyAll}
          disabled={!hasResult || rolling || Boolean(error) || copyAllCopied}
        >
          {copyAllCopied ? <IconCheck /> : <IconCopy />}
          {copyLabel}
        </button>
      </div>

      <div className="result-body">
        <span className="sr-only" role="status" aria-live="polite">
          {rolling
            ? '正在模拟摇号'
            : copyStatusMessage ||
              (hasResult && groups ? `模拟摇号完成，共生成 ${groups.length} 组号码` : '')}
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
              <ResultGroups
                game={game}
                groups={previewGroups}
                rolling
                feedback={null}
                onCopyGroup={onCopyGroup}
              />
            ) : (
              <div className="rolling-placeholder" aria-hidden="true">
                <span className="rolling-bar" />
                <span className="rolling-bar" />
                <span className="rolling-bar" />
              </div>
            )}
          </div>
        ) : hasResult && groups && meta && algorithm && format ? (
          <>
            <div className="results-meta">
              <span className="result-chip result-chip--accent">{algorithm.label}</span>
              <span className="result-chip">
                {format.label} · {format.isCompound ? '复式' : '单式'} · 每组 {format.betCount} 注
              </span>
              {algorithm.usesHistory && (
                <span className="result-chip">参考最近 {meta.windowSize} 期</span>
              )}
              <span className="result-chip">基于第 {meta.latestIssue} 期数据</span>
              <span className="result-chip">{formatDateTime(meta.generatedAt)} 生成</span>
            </div>
            <ResultGroups
              game={game}
              groups={groups}
              rolling={false}
              feedback={feedback}
              onCopyGroup={onCopyGroup}
            />
            <p className="result-footnote">
              {algorithm.resultNote}
              {format.isCompound
                ? ` 本次为 ${format.label} 复式，每组包含 ${format.betCount} 注单式；覆盖组合更多，但投入也更高，单注中奖概率不变。`
                : ' 单式号码每注的客观中奖概率相同。'}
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
            <p>在左侧选择彩种、计算算法与号码规模，点击「开始模拟摇号」，这里会出现你的号码。</p>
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
