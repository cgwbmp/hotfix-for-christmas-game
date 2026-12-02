import { useLoader, useThree } from '@react-three/fiber';
import type { WebGLRenderer } from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { AssetId } from '../game/assets.manifest';
import { assetUrl, transcoderPath } from './assetUrls';

/**
 * Loads the GLBs built by `pnpm assets` (T-052): meshopt geometry and KTX2 textures. Both decoders
 * are same-origin: the meshopt WASM is embedded in three's decoder module, and the Basis transcoder
 * is served from public/decoders/basis/. No Draco, no CDN (T-085).
 *
 * Geometry is quantized: positions are integers and the mesh node's transform scales them back.
 * Use the loaded node (or bake its matrix) when instancing; the bare geometry is not in metres.
 */

let ktx2: KTX2Loader | null = null;

/** Gives a GLTFLoader the self-hosted decoders. The KTX2Loader is created once per page. */
export function configureGLTFLoader(loader: GLTFLoader, renderer: WebGLRenderer): void {
  if (!ktx2) ktx2 = new KTX2Loader().setTranscoderPath(transcoderPath()).detectSupport(renderer);
  loader.setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder);
}

/** Suspends until the asset is loaded; cached per URL by R3F. */
export function useAsset(id: AssetId): GLTF {
  const gl = useThree((s) => s.gl);
  return useLoader(GLTFLoader, assetUrl(id), (loader) => configureGLTFLoader(loader, gl));
}
