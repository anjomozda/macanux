import css from './app.module.css';

export interface Hint {
  keys?: string;
  label: string;
  run: () => void;
}

/** The keys an app knows. They are buttons too, for hands without a keyboard. */
export function Hints({ hints }: { hints: readonly Hint[] }) {
  return (
    <div className={css.hints} role="toolbar" aria-label="Actions">
      {hints.map(({ keys, label, run }) => (
        <button
          key={label || keys}
          type="button"
          // Keeps the focus, and with it the keyboard of a phone, where it is.
          onPointerDown={(event) => event.preventDefault()}
          onClick={run}
        >
          {keys && <kbd>{keys}</kbd>}
          {label && <span>{label}</span>}
        </button>
      ))}
    </div>
  );
}
