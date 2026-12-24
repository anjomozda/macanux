import { useEffect, useState, type ReactNode } from 'react';
import css from './Monitor.module.css';
import { useMachine, useReducedMotion, useStore, useTheme } from './machine.ts';
import { useSlowScreen } from './useSlowScreen.ts';

/** Bezel, glass and everything that happens on it. */
export function Monitor({ children }: { children: ReactNode }) {
  const { system } = useMachine();
  const settings = useStore(system.settings);
  const power = useStore(system.power);
  const theme = useTheme();
  const reduced = useReducedMotion();
  const slow = useSlowScreen();
  const moving = settings.flicker && !reduced && !slow && power !== 'off';

  return (
    <main className={`${css.room} ${settings.curvature ? css.curved : ''}`} data-power={power}>
      <div className={css.glass}>
        <div className={css.picture}>{children}</div>
        {settings.scanlines && !slow && theme.scanlines > 0 && (
          <div className={`${css.overlay} ${css.scanlines}`} />
        )}
        {moving && theme.glow > 0 && <div className={`${css.overlay} ${css.roll}`} />}
        {moving && theme.scanlines > 0 && <div className={`${css.overlay} ${css.flicker}`} />}
        {!slow && <div className={`${css.overlay} ${css.shade}`} />}
      </div>
      <div className={css.chin}>
        <span aria-hidden="true">MACANUX</span>
        <PowerButton />
      </div>
    </main>
  );
}

/** The light blinks when something is written to the disk, like it used to. */
function PowerButton() {
  const { system } = useMachine();
  const power = useStore(system.power);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const blink = () => {
      setBusy(true);
      clearTimeout(timer);
      timer = setTimeout(() => setBusy(false), 90);
    };
    const offs = [system.fs.events.on('put', blink), system.fs.events.on('remove', blink)];
    return () => {
      clearTimeout(timer);
      for (const off of offs) off();
    };
  }, [system]);

  const on = power === 'on' || power === 'booting';
  return (
    <button
      type="button"
      className={css.led}
      data-power={on ? 'on' : 'off'}
      data-busy={busy}
      aria-label={on ? 'PWR, switch the machine off' : 'PWR, switch the machine on'}
      disabled={power === 'booting'}
      onClick={() => (on ? void system.shutdown() : system.wake())}
    >
      PWR <i />
    </button>
  );
}
