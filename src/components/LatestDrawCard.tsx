import type { GameConfig } from '../domain/games';
import type { Snapshot } from '../data/types';
import { formatDateTime, formatDateDot } from '../domain/format';
import { IconCalendar, IconExternal } from './icons';
import { NumberBall } from './NumberBall';

interface LatestDrawCardProps {
  game: GameConfig;
  snapshot: Snapshot;
}

export function LatestDrawCard({ game, snapshot }: LatestDrawCardProps) {
  const latest = snapshot.draws[0];
  if (!latest) return null;

  return (
    <section className="latest-card" aria-label={`${game.name}最新开奖`}>
      <div className="latest-main">
        <div className="latest-eyebrow">
          <span>{game.category}</span>
          <span className="latest-badge">最新开奖</span>
        </div>
        <h2>
          第 <span>{latest.issue}</span> 期
        </h2>
        <div className="latest-date">
          <IconCalendar />
          <span>{formatDateDot(latest.drawDate)}</span>
          <span className="latest-date__sep">·</span>
          <span>{game.schedule}</span>
        </div>
        <div className="latest-numbers">
          {game.zones.map((zone) => {
            const values = latest.numbers[zone.id] ?? [];
            return (
              <div
                className="lottery-zone"
                key={zone.id}
                aria-label={`${zone.label}：${values.join(' ')}`}
              >
                <span className="lottery-zone__label">{zone.label}</span>
                <div className="lottery-zone__balls">
                  {values.map((value) => (
                    <NumberBall key={value} value={value} tone={zone.tone} size="lg" />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="latest-side">
        <div className="latest-fact">
          <span>样本窗口</span>
          <strong>最近 {snapshot.count} 期</strong>
        </div>
        <div className="latest-fact">
          <span>数据更新</span>
          <strong>{formatDateTime(snapshot.fetchedAt)}</strong>
        </div>
        <div className="latest-fact">
          <span>官方来源</span>
          <a href={snapshot.source} target="_blank" rel="noreferrer">
            查看官网开奖页面 <IconExternal />
          </a>
        </div>
      </div>
    </section>
  );
}
