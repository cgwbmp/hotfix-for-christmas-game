import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { CAMERA_BOUNDS } from './layout';
import { player } from './player';
import { projectAll, screen } from './projection';

import { prefersReducedMotion } from './animClock';
import { sampleCamera } from './cameraPath';
import { cameraStore, DISTANCE, PITCH, stepLead } from './cameraState';
import { nowMs } from './fx';
import { groundHeight } from './terrain';

/** How fast (per second) the camera's height follows the ground under its subject (ADR 0020). */
const GROUND_RATE = 3;

export function CameraRig() {
  const size = useThree((s) => s.size);
  const zoom = useRef(cameraStore.getState().zoom);
  const reduced = useMemo(() => prefersReducedMotion(), []);
  /** The shot playing and the cuts it has passed: a new cut jumps the camera. */
  const cut = useRef<{ shot: unknown; cut: number }>({ shot: null, cut: 0 });
  /** Look-ahead in play (T-062, `LEAD`): metres ahead of Mary. */
  const lead = useRef({ x: 0, z: 0 });
  /** The ground height the camera aims at, eased: it rises onto the snow with Mary. */
  const ground = useRef(groundHeight(player.x, player.z));

  useEffect(() => {
    screen.width = size.width;
    screen.height = size.height;
  }, [size]);

  useFrame(({ camera }, dt) => {
    const { shot } = cameraStore.getState();
    const target = shot && sampleCamera(shot.path, nowMs() - shot.at, reduced);
    if (target) {
      const c = cut.current;
      const jump = c.shot === shot && c.cut !== target.cut;
      cut.current = { shot, cut: target.cut };
      cameraStore.setState({ zoom: target.zoom, snap: jump || cameraStore.getState().snap });
    }
    let tx = target?.x ?? player.x;
    let tz = target?.z ?? player.z;
    const l = lead.current;
    if (target || reduced || cameraStore.getState().snap) l.x = l.z = 0;
    else {
      stepLead(l, player.vx, player.vz, dt);
      tx += l.x;
      tz += l.z;
    }
    // Clamp the target so the view never shows past the outer trees.
    const k = (tx / CAMERA_BOUNDS.rx) ** 2 + (tz / CAMERA_BOUNDS.rz) ** 2;
    if (k > 1 && !target) {
      tx /= Math.sqrt(k);
      tz /= Math.sqrt(k);
    }
    const cam = cameraStore.getState();
    // The ground under the subject (Mary, not her look-ahead; or the shot's aim).
    const under = groundHeight(target?.x ?? player.x, target?.z ?? player.z);
    // A cut: no easing this frame.
    let a = 1;
    if (cam.snap) {
      zoom.current = cam.zoom;
      ground.current = under;
      cameraStore.setState({ snap: false });
    } else {
      zoom.current += (cam.zoom - zoom.current) * (1 - Math.exp(-cam.zoomRate * Math.min(dt, 0.1)));
      ground.current += (under - ground.current) * (1 - Math.exp(-GROUND_RATE * Math.min(dt, 0.1)));
      // Frame-rate independent damping.
      a = 1 - Math.exp(-6 * Math.min(dt, 0.1));
    }
    const dist = DISTANCE * zoom.current;
    const wantX = tx;
    const wantY = ground.current + Math.sin(PITCH) * dist;
    const wantZ = tz + Math.cos(PITCH) * dist;
    camera.position.x += (wantX - camera.position.x) * a;
    camera.position.y += (wantY - camera.position.y) * a;
    camera.position.z += (wantZ - camera.position.z) * a;
    camera.lookAt(
      camera.position.x,
      ground.current,
      camera.position.z -
        Math.cos(PITCH) * ((camera.position.y - ground.current) / Math.sin(PITCH)),
    );
    camera.updateMatrixWorld();
    projectAll(camera, size.width, size.height);
  }, -1);
  return null;
}
