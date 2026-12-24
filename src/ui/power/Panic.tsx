import { useEffect } from 'react';
import css from './Panic.module.css';

/** The last screen. It works without the rest of the system, because that is what failed. */
export function Panic({ error }: { error: unknown }) {
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  useEffect(() => console.error('[macanux] kernel panic', error), [error]);
  return (
    <div className={css.panic} role="alert">
      <p>Kernel panic - not syncing: the cat walked over something important</p>
      <p className={css.message}>{message}</p>
      <p>
        Your files are safe on the disk. If a restart does not help, please report the line above.
      </p>
      <p className={css.actions}>
        <button type="button" onClick={() => location.reload()}>
          [ restart ]
        </button>
        <a href="https://github.com/anjomozda/macanux/issues" target="_blank" rel="noreferrer">
          [ report ]
        </a>
      </p>
    </div>
  );
}
