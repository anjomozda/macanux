import type { Action } from '../../games/types.ts';
import css from './Arcade.module.css';

const BUTTONS: readonly (readonly [action: Action, label: string])[] = [
  ['up', '▲'],
  ['left', '◀'],
  ['right', '▶'],
  ['down', '▼'],
];

/** Arrow keys for thumbs. */
export function Pad({ onAction }: { onAction: (action: Action) => void }) {
  return (
    <div className={css.pad}>
      {BUTTONS.map(([action, label]) => (
        <button
          key={action}
          type="button"
          data-action={action}
          aria-label={action}
          onPointerDown={(event) => {
            // A game cannot wait until the finger is lifted.
            event.preventDefault();
            onAction(action);
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
