import type { Intro } from '../app/intro';
import type { FlowEvent } from '../game/flow';
import type { StationId } from '../game/stations';
import type { AudioEngine } from '../audio/engine';
import type { Chat } from '../game/chat';
import type { GameStore } from '../game/store';
import { setDemoMode } from '../puzzles/registry';
import { sharePicture } from '../share/share';
import { isWorldInputEnabled } from '../world/input';
import { worldDisplay, worldFx } from '../world/fx';
import { isSceneReady } from '../world/sceneReady';
import { qualityStore } from '../world/quality';
import { shaderPrograms } from '../world/warmup';
import { cameraStore } from '../world/cameraState';
import { CABIN, HANGARS } from '../world/layout';
import { player, teleportPlayer } from '../world/player';

/** Read-only snapshot plus a few commands, for Playwright (dev and e2e builds only). */
export interface TestHook {
  state(): {
    flow: string;
    solved: StationId[];
    fragments: string[];
    delivered: string[];
    overlay: unknown;
    language: string | null;
    muted: boolean;
    puzzles: Record<string, unknown>;
  };
  dispatch(event: FlowEvent): void;
  resetSave(): void;
  /** Mary's live ground position. */
  player(): { x: number; z: number; facing: number };
  /** Door trigger points, for steering Mary in e2e. */
  doors(): Record<string, { x: number; z: number }>;
  teleport(x: number, z: number): void;
  /** Camera distance multiplier (1 = play view). */
  setCameraZoom(zoom: number): void;
  /** Walking is allowed (cold open over, no cutscene). */
  inputEnabled(): boolean;
  /** Speeds up chat typing pauses, to keep e2e runs short. */
  setChatSpeed(multiplier: number): void;
  chatIdle(): boolean;
  /** Every station opens the one-button demo puzzle. */
  setDemoPuzzles(on: boolean): void;
  /** The forest is drawn with every model, and every shader it needs has compiled (ADR 0027). */
  sceneReady(): boolean;
  /** The renderer's live shader program count (`renderer.info.programs.length`). */
  shaderPrograms(): number;
  /** Adaptive quality now (src/world/quality.ts): it steps down while frames are slow. */
  quality(): { dprCap: number; softEffects: boolean };
  /** AudioContext state: 'none' until the intro card's press (T-091). */
  audioState(): string;
  /** Music layers playing (one per solved station). */
  musicLayers(): number;
  /**
   * Presses the intro card's "I'm not Santa" (T-091): the same entry point as the button, without a
   * user gesture, so the browser may keep sound locked. The story starts once the granted beat is
   * over and the forest is ready; `introPhase()` reads 'done' then. Dev and e2e builds only.
   */
  startIntro(): void;
  /** 'card', 'granted' or 'done'. */
  introPhase(): string;
  /** What the forest shows now, and which one-shot effects have fired. */
  /** Renders the share picture and returns its size in bytes, width and height. */
  sharePicture(): Promise<{ bytes: number; width: number; height: number; dataUrl: string }>;
  world(): {
    plaque: Record<string, string>;
    reindeer: Record<string, string>;
    flipped: string[];
    hopped: string[];
  };
}

declare global {
  interface Window {
    __game?: TestHook;
  }
}

export function installTestHook(
  store: GameStore,
  chat: Chat,
  audio: AudioEngine,
  intro: Intro,
): void {
  const hook: TestHook = {
    state() {
      const s = store.getState();
      return structuredClone({
        flow: s.flow,
        solved: s.progress.solved,
        fragments: s.progress.fragments,
        delivered: s.chat.delivered,
        overlay: s.session.overlay,
        language: s.settings.language,
        muted: s.settings.muted,
        puzzles: s.puzzles as Record<string, unknown>,
      });
    },
    dispatch: (event) => store.getState().dispatch(event),
    resetSave: () => store.getState().resetSave(),
    player: () => ({ x: player.x, z: player.z, facing: player.facing }),
    doors: () => ({
      ...Object.fromEntries(HANGARS.map((h) => [h.id, { ...h.door }])),
      cabin: { ...CABIN.door },
    }),
    teleport: (x, z) => teleportPlayer(x, z),
    setCameraZoom: (zoom) => cameraStore.setState({ zoom }),
    inputEnabled: () => isWorldInputEnabled(),
    setChatSpeed: (m) => chat.setSpeed(m),
    chatIdle: () => chat.idle(),
    setDemoPuzzles: (on) => setDemoMode(on),
    sceneReady: () => isSceneReady(),
    shaderPrograms: () => shaderPrograms(),
    quality: () => {
      const { dprCap, softEffects } = qualityStore.getState();
      return { dprCap, softEffects };
    },
    audioState: () => audio.state,
    musicLayers: () => audio.layerCount(),
    startIntro: () => intro.press(),
    introPhase: () => intro.store.getState().phase,
    sharePicture: async () => {
      const blob = await sharePicture(store.getState().settings.language ?? 'en');
      if (!blob) return { bytes: 0, width: 0, height: 0, dataUrl: '' };
      const bmp = await createImageBitmap(blob);
      const dataUrl = await new Promise<string>((r) => {
        const fr = new FileReader();
        fr.onload = () => r(String(fr.result));
        fr.readAsDataURL(blob);
      });
      return { bytes: blob.size, width: bmp.width, height: bmp.height, dataUrl };
    },
    world: () => ({
      plaque: Object.fromEntries(worldDisplay.plaque),
      reindeer: Object.fromEntries(worldDisplay.reindeer),
      flipped: [...worldFx.plaqueFlipAt.keys()],
      hopped: [...worldFx.hopAt.keys()],
    }),
  };
  window.__game = hook;
}
