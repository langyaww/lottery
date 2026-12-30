import type { ZoneTone } from '../data/types';
import { pad2 } from '../domain/format';

export type BallSize = 'xs' | 'sm' | 'md' | 'lg';

interface NumberBallProps {
  value: number;
  tone: ZoneTone;
  size?: BallSize;
  ghost?: boolean;
}

export function NumberBall({ value, tone, size = 'md', ghost = false }: NumberBallProps) {
  return (
    <span
      className={`ball ball--${tone} ball--${size}${ghost ? ' ball--ghost' : ''}`}
      aria-hidden="true"
    >
      {pad2(value)}
    </span>
  );
}
