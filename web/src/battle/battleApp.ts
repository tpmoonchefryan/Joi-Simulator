import './battleStyles.css';
import { BATTLE_PACK_VERSION } from './battleData.ts';

export function mountBattleApp(appRoot: HTMLElement): () => void {
  appRoot.className = 'battle-root-mode';
  appRoot.innerHTML = `<main class="battle-shell" data-battle-version="${BATTLE_PACK_VERSION}"></main>`;
  return () => {
    appRoot.className = '';
    appRoot.innerHTML = '';
  };
}
