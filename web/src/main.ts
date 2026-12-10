import type { ToyMode } from './toy/toyData';

type AppRoute =
  | { kind: 'battle' }
  | { kind: 'toy_v40'; mode: ToyMode }
  | { kind: 'legacy' };

function resolveRoute(): AppRoute {
  const hash = window.location.hash.replace(/^#/, '').toLowerCase();
  if (hash === '/legacy' || hash.startsWith('/legacy/')) {
    return { kind: 'legacy' };
  }
  if (hash === '/toy-v40/b' || hash.startsWith('/toy-v40/b/')) {
    return { kind: 'toy_v40', mode: 'toy_b' };
  }
  if (hash === '/toy-v40' || hash.startsWith('/toy-v40/')) {
    return { kind: 'toy_v40', mode: 'toy_a' };
  }
  if (hash === '/toy' || hash.startsWith('/toy/')) {
    return { kind: 'battle' };
  }

  const pathname = window.location.pathname.toLowerCase();
  if (pathname === '/legacy' || pathname.startsWith('/legacy/')) {
    return { kind: 'legacy' };
  }
  if (pathname === '/toy-v40/b' || pathname.startsWith('/toy-v40/b/')) {
    return { kind: 'toy_v40', mode: 'toy_b' };
  }
  if (pathname === '/toy-v40' || pathname.startsWith('/toy-v40/')) {
    return { kind: 'toy_v40', mode: 'toy_a' };
  }
  if (pathname === '/' || pathname === '') {
    try {
      window.history.replaceState(null, '', '/toy');
    } catch {
      // Ignore history errors in restricted environments
    }
    return { kind: 'battle' };
  }
  return { kind: 'battle' };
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
  } else if (route.kind === 'toy_v40') {
    const { mountToyApp } = await import('./toy/toyApp');
    if (seq !== bootSeq) return;
    activeUnmount = mountToyApp(appRoot, {
      initialMode: route.mode,
      onRouteChange: (nextPath) => {
        try {
          window.history.replaceState(null, '', nextPath.replace(/^\/toy/, '/toy-v40'));
        } catch {
          // Non-blocking history sync
        }
      },
    });
  } else {
    const { mountBattleApp } = await import('./battle/battleApp');
    if (seq !== bootSeq) return;
    activeUnmount = mountBattleApp(appRoot);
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
