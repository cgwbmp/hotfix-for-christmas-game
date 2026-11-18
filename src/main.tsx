import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { installAudio } from './audio/audio';
import { finishBootWhenReady, hasWebGL2, hideBootLoader } from './app/boot';
import { startColdOpen } from './app/coldOpen';
import { NoWebGL } from './app/NoWebGL';
import { installTouchGuards } from './app/touchGuards';
import './app/global.css';
import { installTestHook } from './debug/testHook';
import { chat } from './game/chatInstance';
import { gameStore } from './game/gameStore';
import { installFinale } from './game/finale';
import { installRewards } from './game/rewards';
import { installKeyboard } from './world/input';

const audio = installAudio(gameStore, chat);
if (import.meta.env.DEV || import.meta.env.VITE_E2E === '1')
  installTestHook(gameStore, chat, audio);

installKeyboard();
installTouchGuards();

// Resume the story from the save (or start the cold open) before the first render.
gameStore.getState().dispatch({ type: 'booted' });
installRewards(gameStore);
installFinale(gameStore, chat, audio);
chat.start();
startColdOpen(gameStore, chat);

const root = document.getElementById('root');
if (!root) throw new Error('#root missing');
const scriptPage =
  import.meta.env.DEV && new URLSearchParams(location.search).get('debug') === 'script';
if (scriptPage) {
  hideBootLoader();
  void import('./debug/ScriptPage').then(({ ScriptPage }) =>
    createRoot(root).render(<ScriptPage />),
  );
} else if (!hasWebGL2()) {
  hideBootLoader();
  createRoot(root).render(<NoWebGL />);
} else {
  finishBootWhenReady();
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
