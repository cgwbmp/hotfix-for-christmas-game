import type { StationId } from '../game/stations';
import { GROUND_PROPS, HANGAR } from './layout';
import { MATERIALS } from './shapes';

const R = HANGAR.halfWidth;
const L = HANGAR.halfLength;

/**
 * Grey-box roof props: one silhouette per system, so hangars read apart from above. Since T-056
 * they stand in for the models while those load or if they fail: `roofLift` raises the roof parts
 * onto the model shell's higher roof, and `groundOnly` keeps only the parts on the ground.
 */
export function RoofProp({
  id,
  roofLift = 0,
  groundOnly = false,
}: {
  id: StationId;
  roofLift?: number;
  groundOnly?: boolean;
}) {
  const ground = GreyBoxGroundProp({ id });
  if (groundOnly) return ground;
  return (
    <>
      <group position-y={roofLift}>
        <GreyBoxRoofPart id={id} />
      </group>
      {ground}
    </>
  );
}

/** The grey-box props on the ground, where their colliders are (GROUND_PROPS). */
function GreyBoxGroundProp({ id }: { id: StationId }) {
  const at = GROUND_PROPS[id];
  if (!at) return null;
  if (id === 'route')
    return (
      <group position={[at.x, 0, at.z]}>
        <mesh position={[0, 0.5, 0]} material={MATERIALS.wood} castShadow>
          <cylinderGeometry args={[0.05, 0.25, 1.0, 8]} />
        </mesh>
        <mesh position={[0, 1.3, 0]} material={MATERIALS.globeBlue} castShadow>
          <sphereGeometry args={[0.55, 16, 12]} />
        </mesh>
      </group>
    );
  return (
    <mesh position={[at.x, 0.5, at.z]} material={MATERIALS.silver} castShadow>
      <boxGeometry args={[at.hw * 2, 1.0, at.hd * 2]} />
    </mesh>
  );
}

function GreyBoxRoofPart({ id }: { id: StationId }) {
  switch (id) {
    case 'stabilizers':
      return (
        <group position={[0, R + 0.4, 0]}>
          {[-1.2, 1.2].map((z) => (
            <group key={z} position={[0, 0, z]}>
              <mesh material={MATERIALS.silver} castShadow>
                <cylinderGeometry args={[0.07, 0.07, 0.6, 6]} />
              </mesh>
              <mesh position={[0, 0.32, 0]} material={MATERIALS.cream} castShadow>
                <boxGeometry args={[2.2, 0.06, 0.25]} />
              </mesh>
              <mesh
                position={[0, 0.32, 0]}
                rotation={[0, Math.PI / 2, 0]}
                material={MATERIALS.cream}
              >
                <boxGeometry args={[2.2, 0.06, 0.25]} />
              </mesh>
            </group>
          ))}
        </group>
      );
    case 'gift-list':
      return (
        <group position={[0.4, R + 0.15, -0.4]}>
          <mesh rotation={[0, 0, Math.PI / 2]} material={MATERIALS.cream} castShadow>
            <cylinderGeometry args={[0.28, 0.28, 2.2, 12]} />
          </mesh>
          <mesh
            position={[1.1, -0.9, 0.6]}
            rotation={[0, 0, -1.1]}
            material={MATERIALS.cream}
            castShadow
          >
            <boxGeometry args={[2.0, 0.04, 1.6]} />
          </mesh>
        </group>
      );
    case 'stealth':
      return (
        <mesh
          position={[0.6, 0.05, 0]}
          rotation={[Math.PI / 2, 0, 0.25]}
          scale={[1.12, 1.05, 1.12]}
          material={MATERIALS.cloth}
          castShadow
        >
          <cylinderGeometry args={[R, R, L * 1.7, 20, 1, true, Math.PI / 2, Math.PI * 0.8]} />
        </mesh>
      );
    case 'filter':
      return (
        <mesh position={[0, R + 0.1, -0.5]} material={MATERIALS.woodDark} castShadow>
          <boxGeometry args={[0.6, 0.3, 0.6]} />
        </mesh>
      );
    case 'route':
      return null;
    case 'engine':
      return (
        <group>
          {[-1.6, -0.4, 0.8].map((z) => (
            <mesh key={z} position={[-R - 0.1, 1.0, z]} material={MATERIALS.orange} castShadow>
              <torusGeometry args={[1.0, 0.16, 8, 16, Math.PI]} />
            </mesh>
          ))}
          <mesh
            position={[0, R + 0.1, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            material={MATERIALS.orange}
          >
            <cylinderGeometry args={[0.16, 0.16, 4.5, 8]} />
          </mesh>
        </group>
      );
    case 'weather':
      return (
        <mesh position={[0, R - 0.1, -0.3]} material={MATERIALS.glass} castShadow>
          <sphereGeometry args={[0.95, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
      );
    case 'comms':
      return (
        <group position={[0, R, -0.5]}>
          <mesh position={[0, 0.3, 0]} material={MATERIALS.silver} castShadow>
            <cylinderGeometry args={[0.1, 0.18, 0.6, 8]} />
          </mesh>
          <mesh
            position={[0, 0.85, 0.15]}
            rotation={[-0.9, 0, 0]}
            material={MATERIALS.silver}
            castShadow
          >
            <coneGeometry args={[0.85, 0.4, 16, 1, true]} />
          </mesh>
        </group>
      );
    case 'navigation':
      return (
        <group position={[0, R, -0.6]}>
          <mesh position={[0, 0.9, 0]} material={MATERIALS.red} castShadow>
            <cylinderGeometry args={[0.15, 0.45, 1.8, 4]} />
          </mesh>
          {/* Gold star lamp, not a red light (T-008 item 1). */}
          <mesh position={[0, 2.0, 0]} material={MATERIALS.gold} castShadow>
            <octahedronGeometry args={[0.4]} />
          </mesh>
        </group>
      );
  }
}
