import { Component, useEffect, useLayoutEffect, type ReactNode } from 'react';
import { Asleep } from './power/Asleep.tsx';
import { Boot } from './power/Boot.tsx';
import { Off } from './power/Off.tsx';
import { Panic } from './power/Panic.tsx';
import { Monitor } from './Monitor.tsx';
import { Toasts } from './Toasts.tsx';
import { TerminalView } from './terminal/TerminalView.tsx';
import { useIdle } from './useIdle.ts';
import { useViewport } from './useViewport.ts';
import {
  Machine,
  useMachine,
  useReducedMotion,
  useStore,
  useTheme,
  type MachineContext,
} from './machine.ts';
import css from './App.module.css';

export function App({ machine }: { machine: MachineContext }) {
  return (
    <Safety>
      <Machine value={machine}>
        <Look />
        <Monitor>
          <Picture />
        </Monitor>
      </Machine>
    </Safety>
  );
}

function Picture() {
  const { system } = useMachine();
  const power = useStore(system.power);
  useIdle();
  return (
    <>
      {power !== 'booting' && (
        <div className={css.terminal} data-power={power} inert={power !== 'on'}>
          <TerminalView />
        </div>
      )}
      {power === 'booting' && <Boot />}
      {power === 'asleep' && <Asleep />}
      {power === 'off' && <Off />}
      {power !== 'off' && <Toasts />}
    </>
  );
}

/** Turns the settings into CSS variables. Styles never read the settings themselves. */
function Look() {
  const { system } = useMachine();
  const settings = useStore(system.settings);
  const theme = useTheme();
  const reduced = useReducedMotion();
  useViewport();

  useLayoutEffect(() => {
    const { style, dataset } = document.documentElement;
    for (const [name, color] of Object.entries(theme.colors)) style.setProperty(`--${name}`, color);
    // Rows are whole pixels. Otherwise there are gaps between box drawing characters.
    const row = Math.round(settings.fontSize * 1.32);
    style.setProperty('--row', `${row}px`);
    style.setProperty('--fs', String(row / 1.32));
    style.setProperty('--glow', String(settings.glow ? theme.glow : 0));
    style.setProperty('--scan', String(theme.scanlines));
    dataset['glow'] = settings.glow && theme.glow > 0 ? 'on' : 'off';
    dataset['motion'] = reduced ? 'reduced' : 'full';
    dataset['macan'] = settings.macan ? 'on' : 'off';
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme.colors.background);
  }, [settings, theme, reduced]);

  useEffect(() => {
    let id = settings.theme;
    return system.settings.subscribe(() => {
      const next = system.settings.get().theme;
      if (next === id) return;
      id = next;
      system.events.emit('theme', { id });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the first value matters
  }, [system]);
  return null;
}

/** Shows what went wrong instead of an empty page. */
class Safety extends Component<{ children: ReactNode }, { error: unknown }> {
  override state: { error: unknown } = { error: undefined };

  static getDerivedStateFromError(error: unknown) {
    return { error: error ?? new Error('unknown') };
  }

  override render(): ReactNode {
    const { error } = this.state;
    return error === undefined ? this.props.children : <Panic error={error} />;
  }
}
