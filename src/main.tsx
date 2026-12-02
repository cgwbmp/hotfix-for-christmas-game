import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { installAudio, unlockAudio } from './audio/audio';
import { playSfx } from './audio/sfx';
import { finishBootWhenReady, hasWebGL2, hideBootLoader } from './app/boot';
import { prepareColdOpen } from './app/coldOpen';
import { intro } from './app/intro';
import { NoWebGL } from './app/NoWebGL';
import { installTouchGuards } from './app/touchGuards';
import './app/fonts.css';
import './app/global.css';
import { installTestHook } from './debug/testHook';
import { chat } from './game/chatInstance';
import { gameStore } from './game/gameStore';
import { installFinale } from './game/finale';
import { installRewards } from './game/rewards';
import { installKeyboard, setInputBlocked } from './world/input';
import { onSceneReady } from './world/sceneReady';

const audio = installAudio(gameStore, chat);
if (import.meta.env.DEV || import.meta.env.VITE_E2E === '1')
  installTestHook(gameStore, chat, audio, intro);

installKeyboard();
installTouchGuards();

// Resume the story from the save (or frame the cold open) before the first render.
gameStore.getState().dispatch({ type: 'booted' });
installRewards(gameStore);
const playColdOpen = prepareColdOpen(gameStore, chat);
// The story waits for the intro card's click, the gesture that lets sound play, and for the forest
// (T-091, ADR 0021): the cold open's chat and buzz, a resumed finale chat or takeoff, and walking.
setInputBlocked('intro', true);
intro.install({
  onPress: () => {
    void unlockAudio().then(
      () => playSfx('toggle'),
      () => {},
    );
  },
  onStart: () => {
    setInputBlocked('intro', false);
    installFinale(gameStore, chat, audio);
    chat.start();
    playColdOpen();
  },
});
onSceneReady(() => intro.sceneReady());

const root = document.getElementById('root');
if (!root) throw new Error('#root missing');
const scriptPage =
  import.meta.env.DEV && new URLSearchParams(location.search).get('debug') === 'script';
// T-071: every sound effect with a play button (dev only).
const sfxPage = import.meta.env.DEV && new URLSearchParams(location.search).get('debug') === 'sfx';
// T-059: the sprite capture page for tools/capture-sprites.ts (dev only).
const spriteCapture =
  import.meta.env.DEV && new URLSearchParams(location.search).get('capture') === 'sprites';
if (spriteCapture) {
  hideBootLoader();
  void Promise.all([import('./debug/capture/page'), import('./debug/capture/sprites')]).then(
    ([{ startCapture }, { SPRITES }]) => startCapture(root, SPRITES),
  );
} else if (sfxPage) {
  hideBootLoader();
  void import('./debug/SfxPage').then(({ SfxPage }) =>
    createRoot(root).render(<SfxPage engine={audio} />),
  );
} else if (scriptPage) {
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
