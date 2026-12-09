import type { ToyMode } from './toy/toyData';

type AppRoute =
  | { kind: 'toy'; mode: ToyMode }
  | { kind: 'legacy' };

function resolveRoute(): AppRoute {
  const hash = window.location.hash.replace(/^#/, '').toLowerCase();
  if (hash === '/legacy' || hash.startsWith('/legacy/')) {
    return { kind: 'legacy' };
  }
  if (hash === '/toy/b' || hash.startsWith('/toy/b/')) {
    return { kind: 'toy', mode: 'toy_b' };
  }
  if (hash === '/toy' || hash.startsWith('/toy/a')) {
    return { kind: 'toy', mode: 'toy_a' };
  }

  const pathname = window.location.pathname.toLowerCase();
  if (pathname === '/legacy' || pathname.startsWith('/legacy/')) {
    return { kind: 'legacy' };
  }
  if (pathname === '/toy/b' || pathname.startsWith('/toy/b/')) {
    return { kind: 'toy', mode: 'toy_b' };
  }
  if (pathname === '/' || pathname === '') {
    try {
      window.history.replaceState(null, '', '/toy');
    } catch {
      // Ignore history errors in restricted environments
    }
    return { kind: 'toy', mode: 'toy_a' };
  }
  return { kind: 'toy', mode: 'toy_a' };
}

let activeUnmount: (() => void) | null = null;
let bootSeq = 0;

async function bootRoute(): Promise<void> {
  const appRoot = document.getElementById('app');
  if (!appRoot) return;
  const seq = ++bootSeq;

  if (activeUnmount) {
    activeUnmount();
    activeUnmount = null;
  }

  const route = resolveRoute();
  if (route.kind === 'legacy') {
    const { mountLegacyApp } = await import('./legacyApp');
    if (seq !== bootSeq) return;
    activeUnmount = mountLegacyApp(appRoot);
  } else {
    const { mountToyApp } = await import('./toy/toyApp');
    if (seq !== bootSeq) return;
    activeUnmount = mountToyApp(appRoot, {
      initialMode: route.mode,
      onRouteChange: (nextPath) => {
        try {
          window.history.replaceState(null, '', nextPath);
        } catch {
          // Non-blocking history sync
        }
      },
    });
  }
}

window.addEventListener('popstate', () => {
  void bootRoute();
});
window.addEventListener('hashchange', () => {
  void bootRoute();
});

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Non-blocking SW registration
    });
  });
}

void bootRoute();
