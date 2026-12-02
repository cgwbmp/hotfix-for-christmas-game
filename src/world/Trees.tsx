import { Suspense, useMemo } from 'react';
import type { Object3D } from 'three';
import { useStore } from 'zustand';
import { ModelBoundary } from './CharacterModel';
import { useAsset } from './assets';
import { cutsceneStore, hidesTeam } from './cutscene';
import { pineInstances, treeGroups, TREE_VARIANTS } from './forestDressing';
import { Instanced } from './Instanced';
import { treeRing } from './layout';
import { bakedMeshes } from './modelParts';
import * as S from './shapes';

const M = S.MATERIALS;

/**
 * The tree ring (T-055): the one approved pine, instanced, in three tint and shape variants. The
 * ring is split into sectors so the camera culls the trees out of view; the two inner rows use the
 * full pine, the outer rows a simplified pine. Only inner rows whose shadows fall into the clearing
 * cast them (budgets: docs/budgets.md, ADR 0011). The grey-box trees stand in while the pines load.
 * In the takeoff cutscene the trees in front of the team and in its way up are skipped (scaled to
 * nothing, so no mesh is rebuilt; ADR 0016).
 */
export function Trees() {
  return (
    <ModelBoundary fallback={<GreyBoxTrees />}>
      <Suspense fallback={<GreyBoxTrees />}>
        <PineRing />
      </Suspense>
    </ModelBoundary>
  );
}

function PineRing() {
  const near = useAsset('tree-pine').scene;
  const far = useAsset('tree-pine-far').scene;
  const parts = useMemo(
    () => ({ near: bakedMeshes(near as Object3D), far: bakedMeshes(far as Object3D) }),
    [near, far],
  );
  const takeoff = useStore(cutsceneStore, (s) => s.startedAt !== null);
  const groups = useMemo(
    () =>
      treeGroups(pineInstances(treeRing())).map((g) => ({
        ...g,
        colors: g.items.map((t) => TREE_VARIANTS[t.variant]!.tint),
        takeoff: g.items.map((t) =>
          hidesTeam(t.x, t.z, t.sy!) ? { ...t, sx: 0, sy: 0, sz: 0 } : t,
        ),
      })),
    [],
  );
  return (
    <>
      {groups.flatMap((g) =>
        parts[g.far ? 'far' : 'near'].map((p, i) => (
          <Instanced
            key={`${g.key}-${i}`}
            geometry={p.geometry}
            material={p.material}
            items={takeoff ? g.takeoff : g.items}
            colors={g.colors}
            castShadow={g.castShadow}
            cull
          />
        )),
      )}
    </>
  );
}

function GreyBoxTrees() {
  const items = useMemo(
    () => treeRing().map((t) => ({ x: t.x, z: t.z, sx: t.scale, sy: t.scale, sz: t.scale })),
    [],
  );
  return (
    <>
      <Instanced geometry={S.treeFoliage} material={M.evergreen} items={items} />
      <Instanced geometry={S.treeTrunk} material={M.woodDark} items={items} castShadow={false} />
    </>
  );
}
