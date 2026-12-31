import { STAKE_PER_BET, getFormats } from '../domain/formats';
import type { GameConfig } from '../domain/games';

interface FormatPickerProps {
  game: GameConfig;
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
}

export function FormatPicker({ game, value, onChange, disabled }: FormatPickerProps) {
  const formats = getFormats(game.id);
  const selected = formats.find((format) => format.id === value) ?? formats[0]!;

  return (
    <div className="format-picker">
      <div className="format-grid" role="group" aria-label="选择号码规模">
        {formats.map((format) => (
          <button
            key={format.id}
            type="button"
            className="format-card"
            aria-pressed={selected.id === format.id}
            onClick={() => onChange(format.id)}
            disabled={disabled}
          >
            <strong>{format.label}</strong>
            <small>{format.isCompound ? `${format.betCount} 注` : '单式'}</small>
          </button>
        ))}
      </div>
      <p className="format-summary">
        <strong>{selected.label}</strong>
        <span>
          {selected.detail}，按每注 {STAKE_PER_BET} 元估算每组 {selected.cost} 元。
        </span>
      </p>
    </div>
  );
}
