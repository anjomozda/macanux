import { Fragment, useRef, type KeyboardEvent } from 'react';
import {
  DEFAULT_SETTINGS,
  SETTINGS,
  SETTING_KEYS,
  type SettingKey,
  type SettingSpec,
} from '../../core/settings.ts';
import { themeById } from '../../themes/index.ts';
import { useMachine, useStore } from '../../ui/machine.ts';
import { Hints } from '../Hints.tsx';
import type { AppProps } from '../types.ts';
import { useKeys } from '../useKeys.ts';
import app from '../app.module.css';
import css from './Settings.module.css';

const GROUPS = [...new Set(SETTING_KEYS.map((key) => SETTINGS[key].group))];

/** Every change is visible at once, because the terminal around it uses the same settings. */
export default function Settings({ active, close }: AppProps<unknown>) {
  const list = useRef<HTMLDivElement>(null);
  const { system } = useMachine();

  useKeys(active, (event) => {
    if (event.key === 'Escape' || event.key === 'q') {
      close();
      return true;
    }
    return false;
  });

  /** Up and down walk from one setting to the next. Left and right change it. */
  const walk = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const rows = [...list.current!.querySelectorAll<HTMLElement>('[data-row]')];
    const current = rows.findIndex((row) => row.contains(document.activeElement));
    const next = rows[Math.min(rows.length - 1, Math.max(0, current + step))];
    next?.querySelector<HTMLElement>('input:checked, input[type=range], button')?.focus();
  };

  return (
    <>
      <div className={app.title}>
        <h1>Settings</h1>
        <span>saved as you go</span>
      </div>
      {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions -- shortcuts for the controls inside */}
      <div
        ref={(element) => {
          list.current = element;
          element?.querySelector<HTMLElement>('input:checked')?.focus({ preventScroll: true });
        }}
        className={css.list}
        onKeyDown={walk}
      >
        {GROUPS.map((group) => (
          <Fragment key={group}>
            <h2 className={css.group}>{group}</h2>
            {SETTING_KEYS.filter((key) => SETTINGS[key].group === group).map((key) => (
              <Row key={key} name={key} />
            ))}
          </Fragment>
        ))}
      </div>
      <Hints
        hints={[
          { keys: 'esc', label: 'close', run: close },
          {
            label: 'reset everything',
            run: () => system.settings.set({ ...DEFAULT_SETTINGS }),
          },
        ]}
      />
    </>
  );
}

function Row({ name }: { name: SettingKey }) {
  const { system } = useMachine();
  const settings = useStore(system.settings);
  const spec: SettingSpec = SETTINGS[name];
  const value = settings[name];
  const change = (next: string | number | boolean) =>
    system.settings.set((current) => ({ ...current, [name]: next }));
  const id = `setting-${name}`;

  return (
    <div className={css.row} data-row="">
      <span id={id} className={css.title}>
        {spec.title}
      </span>
      {spec.type === 'toggle' && (
        <button
          type="button"
          role="switch"
          aria-checked={value === true}
          aria-labelledby={id}
          className={css.switch}
          onClick={() => change(!value)}
          onKeyDown={(event) => {
            if (event.key === 'ArrowRight') change(true);
            if (event.key === 'ArrowLeft') change(false);
          }}
        >
          <span data-on={value === false}>off</span>
          <span data-on={value === true}>on</span>
        </button>
      )}
      {spec.type === 'choice' && (
        <span className={css.choices} role="radiogroup" aria-labelledby={id}>
          {spec.choices.map((choice) => (
            <label key={choice} data-on={value === choice}>
              <input
                type="radio"
                name={id}
                value={choice}
                checked={value === choice}
                onChange={() => change(choice)}
              />
              {name === 'theme' ? themeById(choice).title.toLowerCase() : choice}
            </label>
          ))}
        </span>
      )}
      {spec.type === 'number' && (
        <span className={css.number}>
          <input
            type="range"
            aria-labelledby={id}
            min={spec.min}
            max={spec.max}
            step={spec.step}
            value={Number(value)}
            onChange={(event) => change(event.target.valueAsNumber)}
          />
          <output>{value}</output>
        </span>
      )}
      <span className={css.summary}>{spec.summary}</span>
    </div>
  );
}
