import { useEffect, useRef, useState, type RefObject } from 'react';
import { ANIMATIONS, GAZE, HEIGHT, WIDTH } from '../../mascot/sprites.ts';
import type { Pose } from '../../mascot/types.ts';
import { goWild, nextAct, type Act } from '../../mascot/wander.ts';
import type { Session } from '../../terminal/session.ts';
import { useMachine, useReducedMotion, useStore } from '../machine.ts';
import { Sprite } from '../Sprite.tsx';
import css from './MacanView.module.css';

const START: Act = { pose: 'idle', x: Number.MAX_SAFE_INTEGER, facing: 1, duration: 3000 };
/** Poses in which he has time to look at the pointer. */
const CALM: readonly Pose[] = ['idle', 'sitting'];
/** Poses in which he is on his way to somewhere else. */
const MOVING: readonly Pose[] = ['walking', 'running'];
const WILD: readonly Pose[] = ['running', 'rolling'];

/** Macan on the status bar. He walks around, sits, sleeps, and reacts to what happens. */
export function MacanView({ session }: { session: Session }) {
  const { system } = useMachine();
  const { macan: visible } = useStore(system.settings);
  const { app } = useStore(session.state);
  // Apps need the whole screen. He waits behind them.
  return visible && !app ? <Cat /> : null;
}

function Cat() {
  const { system } = useMachine();
  const { macan } = system;
  const { pose, asleep, mood } = useStore(macan.body);
  const reduced = useReducedMotion();
  const floor = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);
  const [act, setAct] = useState(START);
  const gaze = useGaze(floor, !reduced);
  // The room is small when a phone shows its keyboard. Then he makes himself small as well.
  const scale = room > 0 && room < 640 ? 2 : 3;

  useEffect(() => {
    const element = floor.current;
    if (!element) return;
    const measure = () => setRoom(element.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const space = Math.max(0, room - WIDTH * scale);
  const directed = pose !== undefined || asleep;
  const wild = mood === 'wild' && !reduced;
  useEffect(() => {
    if (directed || space === 0) return;
    // Catnip does not wait until he has finished what he was doing, and neither does its end.
    const wait = wild === WILD.includes(act.pose) ? act.duration : 0;
    const timer = setTimeout(
      () =>
        setAct((previous) =>
          wild
            ? goWild(previous, space, system.rng)
            : nextAct(previous, space, system.rng, reduced),
        ),
      wait,
    );
    return () => clearTimeout(timer);
  }, [act, directed, space, system, reduced, wild]);

  // Poses end by themselves, and his mood changes even when nobody types.
  useEffect(() => {
    const timer = setInterval(() => macan.tick(), 1000);
    return () => clearInterval(timer);
  }, [macan]);

  const shown: Pose = asleep ? 'sleeping' : (pose ?? act.pose);
  const moving = MOVING.includes(shown);
  const x = Math.min(act.x, space);
  return (
    <div ref={floor} className={css.floor}>
      <button
        type="button"
        className={css.cat}
        aria-label={`Macan, ${mood}. Poke him`}
        style={{
          width: WIDTH * scale,
          height: HEIGHT * scale,
          transform: `translateX(${x}px)`,
          transitionDuration: moving ? `${act.duration}ms` : '0ms',
        }}
        // The keyboard stays where it is, so that the next word is typed and not lost.
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => system.events.emit('attention', { kind: 'poke' })}
      >
        <Sprite
          animation={ANIMATIONS[shown]}
          still={CALM.includes(shown) ? gaze && GAZE[gaze] : undefined}
          scale={scale}
          className={act.facing === -1 && moving ? css.mirrored : undefined}
        />
      </button>
    </div>
  );
}

/** Where the pointer is, seen from the cat. Forgotten when it stops moving. */
function useGaze(floor: RefObject<HTMLDivElement | null>, enabled: boolean) {
  const [gaze, setGaze] = useState<'left' | 'right'>();
  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout>;
    const follow = (event: PointerEvent) => {
      const cat = floor.current?.firstElementChild?.getBoundingClientRect();
      if (!cat || event.pointerType === 'touch') return;
      const distance = event.clientX - (cat.left + cat.width / 2);
      setGaze(Math.abs(distance) < 70 ? undefined : distance < 0 ? 'left' : 'right');
      clearTimeout(timer);
      timer = setTimeout(() => setGaze(undefined), 2200);
    };
    window.addEventListener('pointermove', follow, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pointermove', follow);
    };
  }, [floor, enabled]);
  return gaze;
}
