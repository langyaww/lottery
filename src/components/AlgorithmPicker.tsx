import type { AlgorithmId } from '../data/types';
import { ALGORITHMS } from '../domain/algorithms';
import { IconCalendar, IconChart, IconDice, IconSpark } from './icons';

const ALGORITHM_ICONS: Record<AlgorithmId, typeof IconChart> = {
  balanced: IconChart,
  long_term: IconCalendar,
  recent_hot: IconSpark,
  random: IconDice,
};

interface AlgorithmPickerProps {
  value: AlgorithmId;
  onChange: (id: AlgorithmId) => void;
  disabled?: boolean;
}

export function AlgorithmPicker({ value, onChange, disabled }: AlgorithmPickerProps) {
  const selected = ALGORITHMS.find((algorithm) => algorithm.id === value) ?? ALGORITHMS[0]!;

  return (
    <div className="algorithm-picker">
      <div className="algorithm-grid" role="group" aria-label="选择计算算法">
        {ALGORITHMS.map((algorithm) => {
          const Icon = ALGORITHM_ICONS[algorithm.id];
          return (
            <button
              key={algorithm.id}
              type="button"
              className="algorithm-card"
              aria-pressed={value === algorithm.id}
              onClick={() => onChange(algorithm.id)}
              disabled={disabled}
            >
              <span className="algorithm-card-top">
                <span className="algorithm-icon" aria-hidden="true">
                  <Icon />
                </span>
                <span className="algorithm-tag">{algorithm.badge}</span>
              </span>
              <strong>{algorithm.label}</strong>
              <small>{algorithm.tagline}</small>
            </button>
          );
        })}
      </div>
      <div className="algorithm-explainer" aria-live="polite">
        <div className="algorithm-explainer-head">
          <span>当前算法</span>
          <strong>{selected.label}</strong>
        </div>
        <p>{selected.description}</p>
        <div className="algorithm-params">
          {selected.paramNotes.map((note) => (
            <span key={note}>{note}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
