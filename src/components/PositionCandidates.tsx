import type { ZoneStats } from '../domain/stats';
import { formatPercent } from '../domain/format';
import { positionLabel } from '../domain/games';
import { NumberBall } from './NumberBall';

interface PositionCandidatesProps {
  stats: ZoneStats;
  variant?: 'list' | 'grid';
}

export function PositionCandidates({ stats, variant = 'list' }: PositionCandidatesProps) {
  const { zone, topCandidates } = stats;

  if (variant === 'grid') {
    return (
      <div className="candidate-grid" role="list">
        {topCandidates.map((candidates, position) => {
          const topScore = candidates[0]?.score ?? 1;
          return (
            <div
              className={`candidate-card candidate-card--${zone.tone}`}
              key={position}
              role="listitem"
            >
              <div className="candidate-card-head">
                <strong>{positionLabel(position + 1)}</strong>
                <small>权重前三</small>
              </div>
              {candidates.map((candidate, index) => (
                <div
                  className="candidate-rank"
                  key={candidate.number}
                  title={`号码 ${String(candidate.number).padStart(2, '0')}：权重 ${formatPercent(candidate.score)}，窗口内该位置出现 ${candidate.count} 次`}
                >
                  <span className="candidate-rank-index">{String(index + 1).padStart(2, '0')}</span>
                  <NumberBall value={candidate.number} tone={zone.tone} size="sm" />
                  <span className="candidate-rank-info">
                    <span className="candidate-rank-bar">
                      <span style={{ width: `${Math.max(8, (candidate.score / topScore) * 100)}%` }} />
                    </span>
                    <span className="candidate-weight">{formatPercent(candidate.score)}</span>
                  </span>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="candidate-list">
      {topCandidates.map((candidates, position) => (
        <div className="candidate-row" key={position}>
          <span className="candidate-position">{positionLabel(position + 1)}</span>
          <span className="candidate-items">
            {candidates.map((candidate, index) => (
              <span
                className={`candidate-mini${index === 0 ? ' is-top' : ''}`}
                key={candidate.number}
                title={`窗口内该位置出现 ${candidate.count} 次，理论概率 ${formatPercent(candidate.theoretical, 2)}`}
              >
                <NumberBall value={candidate.number} tone={zone.tone} size="xs" />
                <span className="candidate-weight">{formatPercent(candidate.score)}</span>
              </span>
            ))}
          </span>
        </div>
      ))}
    </div>
  );
}
