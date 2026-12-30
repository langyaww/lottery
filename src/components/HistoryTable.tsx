import type { Snapshot } from '../data/types';
import type { GameConfig } from '../domain/games';
import { pad2 } from '../domain/format';
import { IconChevronDown, IconExternal } from './icons';
import { NumberBall } from './NumberBall';

interface HistoryTableProps {
  game: GameConfig;
  snapshot: Snapshot;
}

export function HistoryTable({ game, snapshot }: HistoryTableProps) {
  return (
    <details className="history-card">
      <summary>
        <span className="history-summary-title">
          <small>DRAW ARCHIVE</small>
          <strong>{snapshot.count} 期开奖记录</strong>
        </span>
        <span className="history-summary-meta">
          <span>最新第 {snapshot.latestIssue} 期</span>
          <IconChevronDown />
        </span>
      </summary>
      <div className="history-table-wrap">
        <table className="history-table">
          <caption className="sr-only">
            {game.name}最近 {snapshot.count} 期官方开奖记录
          </caption>
          <thead>
            <tr>
              <th scope="col">期号</th>
              <th scope="col">开奖日期</th>
              <th scope="col">开奖号码</th>
            </tr>
          </thead>
          <tbody>
            {snapshot.draws.map((draw) => (
              <tr key={draw.issue}>
                <td className="issue-cell">{draw.issue}</td>
                <td className="date-cell">{draw.drawDate}</td>
                <td>
                  <span className="sr-only">
                    {game.zones
                      .map(
                        (zone) =>
                          `${zone.label}：${(draw.numbers[zone.id] ?? [])
                            .map((value) => pad2(value))
                            .join('、')}`,
                      )
                      .join('；')}
                  </span>
                  <span className="history-balls" aria-hidden="true">
                    {game.zones.map((zone, zoneIndex) => (
                      <span className="history-zone-group" key={zone.id}>
                        {zoneIndex > 0 && <span className="history-plus">+</span>}
                        <span className="history-zone">
                          {(draw.numbers[zone.id] ?? []).map((value) => (
                            <NumberBall
                              key={value}
                              value={value}
                              tone={zone.tone}
                              size="xs"
                            />
                          ))}
                        </span>
                      </span>
                    ))}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="history-footer">
        <span>数据来自官网公开开奖信息，按最新一期在前排列。</span>
        <a href={snapshot.source} target="_blank" rel="noreferrer">
          打开官方历史开奖 <IconExternal />
        </a>
      </div>
    </details>
  );
}
