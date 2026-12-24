import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { bootMode, bootSteps, countFiles, type BootStep } from '../../boot/script.ts';
import { greeting, SLOGAN } from '../../boot/greeting.ts';
import type { System } from '../../core/system.ts';
import { plural } from '../../core/text.ts';
import { ANIMATIONS, eyesOnly, PORTRAIT, type Animation } from '../../mascot/sprites.ts';
import { useMachine, useMediaQuery, useReducedMotion } from '../machine.ts';
import { Sprite } from '../Sprite.tsx';
import { isTouch } from '../terminal/focus.ts';
import { measure } from '../terminal/measure.ts';
import { useAnyKey } from './useAnyKey.ts';
import { Wordmark } from './Wordmark.tsx';
import css from './Boot.module.css';

/** The screen stays black for a moment. Something is about to happen. */
const DARKNESS = 350;
const WARM_UP = 480;

const EYES_OPEN: Animation = {
  frames: [
    eyesOnly(ANIMATIONS.blinking.frames[1]!),
    eyesOnly(ANIMATIONS.blinking.frames[0]!),
    eyesOnly(PORTRAIT),
    eyesOnly(ANIMATIONS.blinking.frames[0]!),
    eyesOnly(PORTRAIT),
  ],
  timing: [160, 110, 420, 90, 600_000],
};

/** Like the lights on the front of a tape drive. */
function Progress({ done }: { done: number }) {
  const width = 24;
  const filled = Math.round(done * width);
  return (
    <p aria-hidden="true">
      <span>{'▄'.repeat(filled)}</span>
      <span className={css.unlit}>{'▄'.repeat(width - filled)}</span> {Math.round(done * 100)}%
    </p>
  );
}

const fastSteps = (system: System): BootStep[] => [
  {
    text: `${plural(system.commands.list().length, 'command')}, ${plural(countFiles(system), 'file')}, 1 cat`,
    detail: '',
    wait: 420,
    shows: 'body',
  },
];

/** Everything between a dark screen and the first prompt. */
export function Boot() {
  const { system, sessions } = useMachine();
  const root = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const large = useMediaQuery('(min-width: 900px) and (min-height: 600px)');
  const [mode] = useState(() => bootMode(system));
  const [steps] = useState(() =>
    mode === 'full' ? bootSteps(system, isTouch() ? 'fingers' : 'a keyboard') : fastSteps(system),
  );
  /** -1 while the screen is dark, then the number of the step that is running. */
  const [at, setAt] = useState(-1);
  const finished = useRef(false);

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    const columns = measure(root.current!)?.columns ?? 80;
    sessions.closeAll();
    sessions.open(greeting(system, columns));
    // From here on he may say something, and there is a screen to say it on.
    system.ready();
  };
  const onEnd = useEffectEvent(finish);

  useEffect(() => {
    const warmUp = mode === 'full' ? DARKNESS + WARM_UP : WARM_UP / 2;
    const wait = mode === 'off' ? 0 : at === -1 ? (reduced ? 120 : warmUp) : steps[at]?.wait;
    const timer = setTimeout(
      () => (wait === undefined || mode === 'off' ? onEnd() : setAt(at + 1)),
      wait,
    );
    return () => clearTimeout(timer);
  }, [at, mode, steps, reduced]);

  useAnyKey(finish);

  const done = steps.slice(0, Math.max(0, at));
  const eyes = done.some((step) => step.shows);
  const body = done.some((step) => step.shows === 'body');
  const scale = large ? 8 : 5;
  if (mode === 'off') return <div ref={root} className={css.screen} />;

  return (
    <div ref={root} className={css.screen} data-mode={mode}>
      <div className={css.tube} data-lit={at >= 0}>
        {at >= 0 && (
          <>
            <header className={css.header}>
              <p>
                MACANUX BIOS v{system.version}
                <br />
                <span className={css.faint}>build {__BUILD_ID__}</span>
              </p>
              {mode === 'full' && large && <Wordmark scale={6} />}
            </header>
            <div role="status" aria-label="Starting">
              {mode === 'full' && <p>Initializing system...</p>}
              <ul className={css.steps}>
                {steps.slice(0, at + 1).map((step, index) => (
                  <Step key={step.text} step={step} done={index < at} />
                ))}
              </ul>
            </div>
            {mode === 'full' && (
              <footer className={css.footer}>
                <p className={css.slogan} data-shown={at >= steps.length - 1}>
                  {SLOGAN}
                </p>
                <Progress done={Math.min(1, at / (steps.length - 1))} />
                <p className={css.faint}>{isTouch() ? 'tap to skip' : 'any key skips this'}</p>
              </footer>
            )}
            <div className={css.cat} style={{ width: 34 * scale, height: 22 * scale }}>
              {eyes && (
                <>
                  <Sprite animation={EYES_OPEN} scale={scale} className={css.layer} />
                  <Sprite
                    animation={ANIMATIONS.sitting}
                    scale={scale}
                    className={`${css.layer} ${css.body} ${body ? css.visible : ''}`}
                  />
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Step({ step, done }: { step: BootStep; done: boolean }) {
  const label = !done ? ' .. ' : step.warning ? 'WARN' : ' OK ';
  return (
    <li className={css.step}>
      <span className={css.state} data-state={!done ? 'running' : step.warning ? 'warning' : 'ok'}>
        [{label}]
      </span>
      <span>{step.text}</span>
      <span className={css.detail}>{done && step.detail}</span>
    </li>
  );
}
