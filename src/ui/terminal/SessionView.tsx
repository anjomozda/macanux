import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import { AppHost } from '../../apps/AppHost.tsx';
import type { Line } from '../../terminal/screen.ts';
import type { Session } from '../../terminal/session.ts';
import { useMachine, useStore } from '../machine.ts';
import { focusTerminal, isTouch } from './focus.ts';
import { InputLine } from './InputLine.tsx';
import { actionFor } from './keys.ts';
import { Lines } from './Lines.tsx';
import { measure } from './measure.ts';
import css from './TerminalView.module.css';

/** One tab: its lines, the prompt below them, and the app that may cover both. */
export function SessionView({ session, active }: { session: Session; active: boolean }) {
  const { system } = useMachine();
  const { lines, cleared } = useStore(session.screen);
  const { mode, prompt, secret, app } = useStore(session.state);
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [follow] = useState(createFollower);
  const typing = active && !app;

  useEffect(() => follow.attach(scroller.current!, content.current!), [follow]);
  useSize(session, scroller);
  useClicks(scroller, session);
  useTyping(typing);

  /** After Escape, the next Tab moves on to the rest of the page, as the web expects. */
  const leaving = useRef(false);
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing) return;
    system.macan.stir();
    if (event.key === 'Tab' && leaving.current) {
      leaving.current = false;
      return;
    }
    leaving.current = event.key === 'Escape' && session.editor.text === '';
    const { selectionStart, selectionEnd } = event.currentTarget;
    const selected = selectionStart !== selectionEnd || getSelection()?.isCollapsed === false;
    if (event.ctrlKey && event.key === 'c' && selected) return;
    const action = actionFor(event, session);
    if (!action) return;
    event.preventDefault();
    action();
    follow.toEnd();
  };

  return (
    <div className={css.session} data-session={active ? 'active' : 'waiting'} inert={!active}>
      <div ref={scroller} className={css.scroller} data-covered={!!app} inert={!!app}>
        <div ref={content} className={css.content}>
          <div role="log" aria-label="Terminal output">
            <Lines lines={lines} />
          </div>
          <InputLine
            session={session}
            mode={mode}
            prompt={prompt}
            secret={secret}
            onKeyDown={onKeyDown}
            onInput={follow.toEnd}
          />
        </div>
      </div>
      <Afterglow lines={lines} cleared={cleared} />
      {app && <AppHost app={app} session={session} active={active} />}
    </div>
  );
}

/** What was on the screen before it was cleared stays in the phosphor for a moment. */
function Afterglow({ lines, cleared }: { lines: readonly Line[]; cleared: number }) {
  const [seen, setSeen] = useState({ lines, cleared });
  const [ghost, setGhost] = useState<{ id: number; lines: readonly Line[] }>();
  // Remembering the previous lines while rendering is how React wants derived state to be kept.
  if (seen.lines !== lines || seen.cleared !== cleared) {
    if (seen.cleared !== cleared) setGhost({ id: cleared, lines: seen.lines.slice(-60) });
    setSeen({ lines, cleared });
  }
  if (!ghost || ghost.lines.length === 0) return null;
  return (
    <div
      key={ghost.id}
      className={`${css.scroller} ${css.ghost}`}
      aria-hidden="true"
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) setGhost(undefined);
      }}
    >
      <Lines lines={ghost.lines} />
    </div>
  );
}

/** Follows new output, unless somebody has scrolled up to read. */
function createFollower() {
  let element: HTMLElement | undefined;
  let following = true;
  const toEnd = () => {
    following = true;
    if (element) element.scrollTop = element.scrollHeight;
  };
  return {
    toEnd,
    attach(scroller: HTMLElement, content: HTMLElement) {
      element = scroller;
      let top = scroller.scrollTop;
      const scrolled = () => {
        const below = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
        if (below < 24) following = true;
        // Output that arrives between two frames also moves the end away. Only going up counts.
        else if (scroller.scrollTop < top) following = false;
        top = scroller.scrollTop;
      };
      scroller.addEventListener('scroll', scrolled, { passive: true });
      const observer = new ResizeObserver(() => following && toEnd());
      observer.observe(scroller);
      observer.observe(content);
      return () => {
        element = undefined;
        observer.disconnect();
        scroller.removeEventListener('scroll', scrolled);
      };
    },
  };
}

/** Tells the session how many characters fit on its screen. */
function useSize(session: Session, scroller: RefObject<HTMLDivElement | null>): void {
  const { system } = useMachine();
  const { fontSize } = useStore(system.settings);
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const update = () => {
      const size = measure(element);
      if (size) Object.assign(session, size);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [session, scroller, fontSize]);
}

/** A click on a command puts it on the prompt. It never runs anything by itself. */
function useClicks(scroller: RefObject<HTMLDivElement | null>, session: Session): void {
  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const click = (event: MouseEvent) => {
      // Selecting text ends with a click as well.
      if (event.button !== 0 || getSelection()?.isCollapsed === false) return;
      const target = event.target as Element;
      if (target.closest('a, button')) return;
      const line = target.closest<HTMLElement>('[data-fill]')?.dataset['fill'];
      if (line !== undefined) {
        if (session.state.get().mode === 'prompt') session.editor.fill(line);
        // On a phone the next tap is Enter, and the keyboard would only cover the screen.
        if (isTouch()) return;
      }
      focusTerminal();
    };
    element.addEventListener('click', click);
    return () => element.removeEventListener('click', click);
  }, [scroller, session]);
}

/** Typing always reaches the prompt, wherever the last click was. */
function useTyping(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    // On phones this would open the keyboard before anybody has asked for it.
    if (!isTouch()) focusTerminal();
    const redirect = (event: globalThis.KeyboardEvent) => {
      const nowhere = document.activeElement === document.body || !document.activeElement;
      const typed = event.key.length === 1 && !event.metaKey && !event.altKey;
      if (nowhere && (typed || ['Enter', 'Backspace', 'ArrowUp'].includes(event.key))) {
        focusTerminal();
      }
    };
    window.addEventListener('keydown', redirect);
    return () => window.removeEventListener('keydown', redirect);
  }, [enabled]);
}
