import {
  Component,
  createElement,
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  type ComponentType,
  type ReactNode,
} from 'react';
import type { OpenApp, Session } from '../terminal/session.ts';
import type { AppProps } from './types.ts';
import css from './app.module.css';

const files = import.meta.glob<{ default: ComponentType<AppProps<never>> }>('./*/index.tsx');

/** Every directory in `apps/` is an app. It is downloaded when somebody opens it. */
const apps = new Map(
  Object.entries(files).map(([file, load]) => [file.split('/')[1]!, lazy(load)] as const),
);

export function AppHost({
  app,
  session,
  active,
}: {
  app: OpenApp;
  session: Session;
  active: boolean;
}) {
  const App = apps.get(app.id);
  const close = () => app.close();

  // The terminal behind the app is inert now, but Safari lets its line keep the focus until the
  // next frame, and with it the first key that was meant for the app.
  useLayoutEffect(() => {
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && focused.closest('[inert]')) focused.blur();
  }, []);

  useEffect(() => {
    if (!active) return;
    const press = (event: KeyboardEvent) => {
      if (!event.ctrlKey || event.key !== 'c' || getSelection()?.isCollapsed === false) return;
      event.preventDefault();
      session.interrupt();
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [active, session]);

  return (
    <div className={css.host} data-app={app.id}>
      <Boundary
        onError={(message) => {
          session.notice(`${app.id}: it fell off the table. ${message}`);
          close();
        }}
      >
        <Suspense fallback={<p className={css.loading}>Loading {app.id}...</p>}>
          {App ? (
            createElement(App, { params: app.params as never, session, active, close })
          ) : (
            <Missing id={app.id} />
          )}
        </Suspense>
      </Boundary>
    </div>
  );
}

function Missing({ id }: { id: string }): never {
  throw new Error(`There is no app called ${id}`);
}

/** An app that breaks must not take the terminal with it. */
class Boundary extends Component<
  { children: ReactNode; onError: (message: string) => void },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: unknown) {
    this.props.onError(error instanceof Error ? error.message : String(error));
  }

  override render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}
