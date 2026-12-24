const HOUR = 3_600_000;

/**
 * Keeps a copy of Macanux in the browser, so that it starts without a network. A new version
 * is downloaded in the background and waits until somebody reboots.
 */
export function registerServiceWorker(onUpdate: () => void): () => boolean {
  let waiting: ServiceWorker | null = null;
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return () => false;

  const { serviceWorker } = navigator;
  const watch = (registration: ServiceWorkerRegistration) => {
    const found = () => {
      // Without a controller this is the first visit, and there is nothing to replace.
      if (!registration.waiting || !serviceWorker.controller) return;
      if (waiting !== registration.waiting) onUpdate();
      waiting = registration.waiting;
    };
    found();
    registration.addEventListener('updatefound', () => {
      const { installing, active } = registration;
      // The very first version replaces nothing, no matter how quickly it takes over.
      if (active) installing?.addEventListener('statechange', found);
    });
    const check = () => {
      if (!document.hidden && navigator.onLine) registration.update().catch(() => {});
    };
    setInterval(check, HOUR);
    document.addEventListener('visibilitychange', check);
  };
  serviceWorker
    .register('./sw.js')
    .then(watch)
    .catch((error: unknown) => console.warn('[macanux] not available offline', error));

  return () => {
    if (!waiting) return false;
    serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
    waiting.postMessage('install');
    return true;
  };
}
