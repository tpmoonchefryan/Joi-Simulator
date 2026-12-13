type AppRoute = { kind: 'battle' };

function resolveRoute(): AppRoute {
  const pathname = window.location.pathname;
  const hash = window.location.hash;
  if (pathname !== '/' || hash !== '') {
    try {
      window.history.replaceState(null, '', '/');
    } catch {
      // Ignore history errors in restricted environments
    }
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

  resolveRoute();
  const { mountBattleApp } = await import('./battle/battleApp');
  if (seq !== bootSeq) return;
  activeUnmount = mountBattleApp(appRoot);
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
