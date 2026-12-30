import { useCallback, useEffect, useRef, useState } from 'react';
import { FACE } from '../mascot/sprites.ts';
import { paint, paletteOf } from '../mascot/paint.ts';
import { useMachine, useTheme } from './machine.ts';
import css from './Toasts.module.css';

interface Toast {
  id: number;
  label: string;
  title: string;
  text?: string;
  /** Goes on the prompt when somebody clicks. */
  command: string;
}

const SECONDS = 7;

/** Runs now, or as soon as somebody can see the page again. */
function whenSeen(run: () => void): void {
  if (!document.hidden) run();
  else document.addEventListener('visibilitychange', () => whenSeen(run), { once: true });
}

/** Notes in the corner: achievements, messages, and new versions of the system. */
export function Toasts() {
  const { system, sessions } = useMachine();
  const [toasts, setToasts] = useState<readonly Toast[]>([]);
  const next = useRef(1);

  const show = useCallback((toast: Omit<Toast, 'id'>) => {
    const id = next.current++;
    setToasts((all) => [...all.slice(-2), { ...toast, id }]);
    const remove = () => setToasts((all) => all.filter((other) => other.id !== id));
    whenSeen(() => setTimeout(remove, SECONDS * 1000));
  }, []);

  useEffect(() => {
    const offs = [
      system.events.on('achievement', ({ id }) => {
        const achievement = system.achievements.all.find((known) => known.id === id);
        if (!achievement) return;
        show({
          label: `Achievement, ${achievement.tier}`,
          title: achievement.title,
          text: achievement.description,
          command: 'achievements',
        });
      }),
      system.events.on('notice', ({ title, text }) =>
        show({ label: title, title: text, command: 'notify --list' }),
      ),
      system.events.on('missed', () =>
        show({
          label: 'Notifications',
          title: 'That came while you were away',
          text: 'The browser can call you next time, if you let it.',
          command: 'notify --allow',
        }),
      ),
      system.events.on('update', () =>
        show({
          label: 'Update',
          title: 'A new version is here',
          text: 'It is installed with the next reboot.',
          command: 'reboot',
        }),
      ),
    ];
    return () => {
      for (const off of offs) off();
    };
  }, [system, show]);

  return (
    <div className={css.toasts} role="status">
      {toasts.map((toast) => (
        <button
          key={toast.id}
          type="button"
          className={css.toast}
          onClick={() => {
            sessions.active?.editor.fill(toast.command);
            setToasts((all) => all.filter((other) => other !== toast));
          }}
        >
          <Face />
          <span>
            <span className={css.label}>{toast.label}</span>
            <span className={css.title}>{toast.title}</span>
            {toast.text && <span>{toast.text}</span>}
          </span>
        </button>
      ))}
    </div>
  );
}

function Face() {
  const theme = useTheme();
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    if (context) paint(context, FACE, paletteOf(theme));
  }, [theme]);
  return <canvas ref={canvas} width={15} height={11} className={css.face} aria-hidden="true" />;
}
