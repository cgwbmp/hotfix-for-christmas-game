import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import { PerspectiveCamera, SRGBColorSpace, WebGLRenderTarget } from 'three';
import { PITCH } from '../world/cameraState';
import { registerShareRenderer, SHARE_H, SHARE_W } from './capture';

/** Inside the Canvas: renders the reference overview (references/world.jpeg angle) into an image. */
export function ShareCapture() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    registerShareRenderer(() => {
      const target = new WebGLRenderTarget(SHARE_W, SHARE_H, { samples: 4 });
      // Without this the picture comes out in linear colour (washed out).
      target.texture.colorSpace = SRGBColorSpace;
      const cam = new PerspectiveCamera(36, SHARE_W / SHARE_H, 1, 300);
      const dist = 62;
      // Aim a little north of centre so the forest sits below the title banner.
      cam.position.set(0, Math.sin(PITCH) * dist, -4 + Math.cos(PITCH) * dist);
      cam.lookAt(0, 0, -4);
      cam.updateMatrixWorld();
      const prev = gl.getRenderTarget();
      gl.setRenderTarget(target);
      gl.render(scene, cam);
      const pixels = new Uint8Array(SHARE_W * SHARE_H * 4);
      gl.readRenderTargetPixels(target, 0, 0, SHARE_W, SHARE_H, pixels);
      gl.setRenderTarget(prev);
      target.dispose();
      // WebGL rows run bottom-up; flip into an ImageData.
      const img = new ImageData(SHARE_W, SHARE_H);
      const row = SHARE_W * 4;
      for (let y = 0; y < SHARE_H; y++)
        img.data.set(pixels.subarray(y * row, (y + 1) * row), (SHARE_H - 1 - y) * row);
      return img;
    });
    return () => registerShareRenderer(null);
  }, [gl, scene]);
  return null;
}
