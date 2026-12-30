import type { GameId } from '../data/types';
import { GAME_LIST } from '../domain/games';

interface GameSwitchProps {
  value: GameId;
  onChange: (gameId: GameId) => void;
  variant?: 'default' | 'compact';
  disabled?: boolean;
}

export function GameSwitch({
  value,
  onChange,
  variant = 'default',
  disabled = false,
}: GameSwitchProps) {
  return (
    <div
      className={`game-switch game-switch--${variant}`}
      role="group"
      aria-label="选择彩种"
    >
      {GAME_LIST.map((game) => (
        <button
          key={game.id}
          type="button"
          aria-pressed={value === game.id}
          onClick={() => onChange(game.id)}
          disabled={disabled}
        >
          <span className="game-switch__category">{game.category}</span>
          <span className="game-switch__name">{game.name}</span>
          <span className="game-switch__schedule">{game.schedule}</span>
        </button>
      ))}
    </div>
  );
}
