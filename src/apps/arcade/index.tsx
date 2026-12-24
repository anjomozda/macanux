import { useEffect, useRef, useState, type RefObject } from 'react';
import { games, type GameDefinition } from '../../games/index.ts';
import type { Action, Game } from '../../games/types.ts';
import { useMachine, useReducedMotion, useTheme, useTouch } from '../../ui/machine.ts';
import { Hints } from '../Hints.tsx';
import type { AppProps } from '../types.ts';
import { useKeys } from '../useKeys.ts';
import app from '../app.module.css';
import css from './Arcade.module.css';
import { Pad } from './Pad.tsx';
import { useSwipe } from './useSwipe.ts';

const KEYS: Record<string, Action | undefined> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
  Space: 'a',
  Enter: 'a',
};

type Phase = 'ready' | 'playing' | 'paused' | 'over';

/** The cabinet every game runs in: start screen, score, pause, controls and the end. */
export default function Arcade({ params, active, close }: AppProps<{ id: string; level: number }>) {
  const definition = games.find((game) => game.id === params.id);
  if (!definition) throw new Error(`There is no game called ${params.id}`);
  return <Cabinet definition={definition} first={params.level} active={active} close={close} />;
}

function Cabinet({
  definition,
  first,
  active,
  close,
}: {
  definition: GameDefinition;
  first: number;
  active: boolean;
  close: () => void;
}) {
  const { system } = useMachine();
  const theme = useTheme();
  const reduced = useReducedMotion();
  const touch = useTouch();
  const [game, setGame] = useState<Game>();
  const [phase, setPhase] = useState<Phase>('ready');
  const [level, setLevel] = useState(first);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(() => system.stats.get(`game.${definition.id}.best`));
  const [record, setRecord] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let gone = false;
    void definition.load().then(({ default: create }) => {
      if (gone) return;
      const fresh = create();
      // Something to look at behind the start screen.
      fresh.start(first, system.rng);
      setGame(fresh);
    });
    return () => {
      gone = true;
    };
  }, [definition, first, system]);

  const play = () => {
    if (!game) return;
    game.start(level, system.rng);
    setScore(0);
    setRecord(false);
    setPhase('playing');
  };

  const act = (action: Action) => {
    if (phase === 'playing') game?.input(action);
    else if (action === 'a' && phase === 'paused') setPhase('playing');
    else if (action === 'a') play();
    else if (phase !== 'paused' && (action === 'left' || action === 'right')) {
      const step = action === 'left' ? -1 : 1;
      setLevel(Math.min(definition.levels.length - 1, Math.max(0, level + step)));
    }
  };

  const pause = () =>
    setPhase((now) => (now === 'playing' ? 'paused' : now === 'paused' ? 'playing' : now));

  useKeys(active, (event) => {
    if (event.ctrlKey || event.altKey || event.metaKey) return false;
    if (event.key === 'Escape' || event.key === 'q') {
      close();
      return true;
    }
    if (event.key === 'p') {
      pause();
      return true;
    }
    const action = KEYS[event.code];
    if (!action || (event.repeat && action === 'a')) return action !== undefined;
    // A focused button is pressed with the same keys.
    if (action === 'a' && event.target instanceof HTMLButtonElement) return false;
    act(action);
    return true;
  });
  useSwipe(stage, act);

  // Nobody can play in a tab they cannot see.
  useEffect(() => {
    const stop = () => setPhase((now) => (now === 'playing' ? 'paused' : now));
    if (!active) stop();
    window.addEventListener('blur', stop);
    document.addEventListener('visibilitychange', stop);
    return () => {
      window.removeEventListener('blur', stop);
      document.removeEventListener('visibilitychange', stop);
    };
  }, [active]);

  useEffect(() => {
    if (!game) return;
    const context = canvas.current!.getContext('2d')!;
    const colors = theme.colors as Record<string, string | undefined>;
    const opened = performance.now();
    let last = opened;
    let frame = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (phase === 'playing') {
        game.update(dt);
        setScore(game.score);
        if (game.over) {
          const before = system.stats.get(`game.${definition.id}.best`);
          const isRecord = game.score > before;
          system.events.emit('game', {
            id: definition.id,
            score: game.score,
            record: isRecord && before > 0,
          });
          setRecord(isRecord);
          setBest(Math.max(before, game.score));
          setPhase('over');
        }
      }
      game.draw({
        context,
        width: game.width,
        height: game.height,
        color: (name) => colors[name] ?? colors['green']!,
        time: (now - opened) / 1000,
        reducedMotion: reduced,
      });
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [game, phase, theme, reduced, system, definition]);

  const scale = useScale(stage, game);

  return (
    <>
      <div className={app.title}>
        <h1>{definition.title}</h1>
        <span aria-live="off">
          score {score} best {Math.max(best, score)}
        </span>
      </div>
      <div className={css.table}>
        <div ref={stage} className={css.stage}>
          <canvas
            ref={canvas}
            className={css.screen}
            width={game?.width ?? 1}
            height={game?.height ?? 1}
            style={{ width: (game?.width ?? 1) * scale, height: (game?.height ?? 1) * scale }}
            role="img"
            aria-label={`${definition.title}, score ${score}`}
          />
          {phase !== 'playing' && (
            <div className={css.panel}>
              {phase === 'paused' && <p className={css.big}>Paused</p>}
              {phase === 'over' && (
                <div role="status">
                  <p className={css.big}>{record ? 'New record' : 'Game over'}</p>
                  <p>
                    {score} {score === 1 ? 'point' : 'points'}
                  </p>
                </div>
              )}
              {phase === 'ready' && (
                <>
                  <p className={css.big}>{definition.title}</p>
                  <p>{definition.rules}</p>
                  {!touch && (
                    <dl className={css.controls}>
                      {definition.controls.map(([keys, action]) => (
                        <div key={keys}>
                          <dt>{keys}</dt>
                          <dd>{action}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </>
              )}
              {phase !== 'paused' && definition.levels.length > 1 && (
                <div className={css.levels} role="radiogroup" aria-label="Level">
                  {definition.levels.map((name, index) => (
                    <button
                      key={name}
                      type="button"
                      role="radio"
                      aria-checked={index === level}
                      onClick={() => setLevel(index)}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              )}
              <button
                type="button"
                className={css.start}
                disabled={!game}
                onClick={() => (phase === 'paused' ? setPhase('playing') : play())}
              >
                {phase === 'paused' ? 'Go on' : phase === 'over' ? 'Again' : 'Play'}
                {!touch && <span> [enter]</span>}
              </button>
            </div>
          )}
        </div>
        {touch && definition.touch === 'dpad' && phase === 'playing' && <Pad onAction={act} />}
      </div>
      <Hints
        hints={[
          { keys: 'esc', label: 'leave', run: close },
          { keys: 'p', label: phase === 'paused' ? 'go on' : 'pause', run: pause },
        ]}
      />
    </>
  );
}

/** As large as possible, but only in whole pixels, so that every pixel of a game is square. */
function useScale(stage: RefObject<HTMLDivElement | null>, game: Game | undefined): number {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const element = stage.current;
    if (!element || !game) return;
    const fit = () => {
      const { clientWidth, clientHeight } = element;
      const room = Math.min(clientWidth / game.width, clientHeight / game.height);
      const density = window.devicePixelRatio || 1;
      setScale(Math.max(1, Math.floor(room * density)) / density);
    };
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    return () => observer.disconnect();
  }, [stage, game]);
  return scale;
}
