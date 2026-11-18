import { Canvas } from '@react-three/fiber';
import { lazy, Suspense } from 'react';
import { useStore } from 'zustand';
import { hasQueryFlag } from '../debug/flags';
import { useDocumentLanguage } from '../i18n/useT';
import { ApproveScreen } from '../ui/ApproveScreen';
import { EdgeArrows } from '../ui/EdgeArrows';
import { EndingCard } from '../ui/EndingCard';
import { EnterButton } from '../ui/EnterButton';
import { Joystick } from '../ui/Joystick';
import { RotatePrompt, usePortraitPhone } from '../ui/RotatePrompt';
import { MoveHint } from '../ui/MoveHint';
import { SoundHint } from '../ui/SoundHint';
import { gameStore } from '../game/gameStore';
import { Phone } from '../phone/Phone';
import { CornerControls } from '../ui/CornerControls';
import { PuzzleOverlay } from '../puzzles/PuzzleOverlay';
import '../ui/hud.css';
import { AdaptiveQuality } from '../world/AdaptiveQuality';
import { cameraStore, DISTANCE, PITCH } from '../world/cameraState';
import { player } from '../world/player';
import { qualityStore } from '../world/quality';
import { Scene } from '../world/Scene';
import { WorldLabels } from '../world/WorldLabels';

const showPerf = import.meta.env.DEV && hasQueryFlag('perf');
const PerfProbe = showPerf
  ? lazy(() => import('../debug/PerfProbe').then((m) => ({ default: m.PerfProbe })))
  : null;
const showDebug = import.meta.env.DEV && hasQueryFlag('debug');
const DebugPanel = showDebug
  ? lazy(() => import('../debug/DebugPanel').then((m) => ({ default: m.DebugPanel })))
  : null;
const PerfOverlay = showPerf
  ? lazy(() => import('../debug/PerfOverlay').then((m) => ({ default: m.PerfOverlay })))
  : null;

const endColdOpen = () => gameStore.getState().dispatch({ type: 'coldOpenDone' });

function initialCameraPosition(): [number, number, number] {
  const d = DISTANCE * cameraStore.getState().zoom;
  return [player.x, Math.sin(PITCH) * d, player.z + Math.cos(PITCH) * d];
}

export function App() {
  useDocumentLanguage();
  const dprCap = useStore(qualityStore, (q) => q.dprCap);
  // A puzzle covers the whole screen: stop drawing the forest behind it (battery, CPU).
  const covered = useStore(gameStore, (s) => s.session.overlay?.kind === 'puzzle');
  const portrait = usePortraitPhone();
  return (
    <div className="game-root">
      <Canvas
        shadows="percentage"
        frameloop={covered || portrait ? 'never' : 'always'}
        dpr={[1, dprCap]}
        camera={{
          fov: 40,
          near: 0.5,
          far: 200,
          position: initialCameraPosition(),
        }}
      >
        <Scene onFirstMove={endColdOpen} />
        <AdaptiveQuality />
        {PerfProbe && (
          <Suspense fallback={null}>
            <PerfProbe />
          </Suspense>
        )}
      </Canvas>
      <WorldLabels />
      <EdgeArrows />
      <div className="hud">
        <Joystick />
        <EnterButton />
        <MoveHint />
        <CornerControls />
        <SoundHint />
        <PuzzleOverlay />
        <ApproveScreen />
        <EndingCard />
        <Phone />
      </div>
      <RotatePrompt />
      {DebugPanel && (
        <Suspense fallback={null}>
          <DebugPanel />
        </Suspense>
      )}
      {PerfOverlay && (
        <Suspense fallback={null}>
          <PerfOverlay />
        </Suspense>
      )}
    </div>
  );
}
