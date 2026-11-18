import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { CAMERA_BOUNDS } from './layout';
import { player } from './player';
import { projectAll, screen } from './projection';

import { cameraStore, DISTANCE, PITCH } from './cameraState';
import { cutscenePose, cutsceneStore } from './cutscene';
import { nowMs } from './fx';

export function CameraRig() {
  const size = useThree((s) => s.size);
  const zoom = useRef(cameraStore.getState().zoom);

  useEffect(() => {
    screen.width = size.width;
    screen.height = size.height;
  }, [size]);

  useFrame(({ camera }, dt) => {
    // Clamp the target so the view never shows past the outer trees.
    const shot = cutsceneStore.getState().startedAt;
    if (shot !== null) {
      const pose = cutscenePose(nowMs() - shot).camera;
      cameraStore.setState({ target: { x: pose.x, z: pose.z }, zoom: pose.zoom });
    } else if (cameraStore.getState().target) cameraStore.setState({ target: null });
    const target = cameraStore.getState().target;
    let tx = target?.x ?? player.x;
    let tz = target?.z ?? player.z;
    const k = (tx / CAMERA_BOUNDS.rx) ** 2 + (tz / CAMERA_BOUNDS.rz) ** 2;
    if (k > 1 && !target) {
      tx /= Math.sqrt(k);
      tz /= Math.sqrt(k);
    }
    const cam = cameraStore.getState();
    if (cam.snap) {
      zoom.current = cam.zoom;
      cameraStore.setState({ snap: false });
    } else {
      zoom.current += (cam.zoom - zoom.current) * (1 - Math.exp(-cam.zoomRate * Math.min(dt, 0.1)));
    }
    const dist = DISTANCE * zoom.current;
    const wantX = tx;
    const wantY = Math.sin(PITCH) * dist;
    const wantZ = tz + Math.cos(PITCH) * dist;
    // Frame-rate independent damping.
    const a = 1 - Math.exp(-6 * Math.min(dt, 0.1));
    camera.position.x += (wantX - camera.position.x) * a;
    camera.position.y += (wantY - camera.position.y) * a;
    camera.position.z += (wantZ - camera.position.z) * a;
    camera.lookAt(
      camera.position.x,
      0,
      camera.position.z - Math.cos(PITCH) * (camera.position.y / Math.sin(PITCH)),
    );
    camera.updateMatrixWorld();
    projectAll(camera, size.width, size.height);
  }, -1);
  return null;
}
