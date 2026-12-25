import { Color, InstancedMesh, Matrix4, Quaternion, Sphere, Vector3 } from "three";
import { deepTrees, forestFloor, walkTrees } from "./forest-geometry";
import { buildDimTrees, createBarkMaterial } from "./hero-tree";
import { createLeafMaterial, thinCrown } from "./foliage";
import { skyClock, skyDarkness } from "./night-sky";

// The forest's dim trees, stood up the same way in both scenes. Seen from the lake they are the woods
// between the trees on the shore; once the camera is among those, the forest's own scene draws the
// very same trees in the very same places, so nothing changes as the one takes over from the other.

const upright = new Vector3(0, 1, 0);
const nightFog = new Color("#1b2c5a");
const deepFog = new Color("#000000");

// They sway together in both scenes.
const breeze = { value: 0 };

/** The haze between the trees: moonlit blue seen from the open lake, black inside the forest. */
export const forestHaze = (lake, color) => color.copy(nightFog).lerp(deepFog, skyDarkness(lake));

/** Builds the trees. `uFogColor` may be shared with the rest of a scene. */
export function createStandingTrees(density, uFogColor = { value: new Color() }) {
  const dim = buildDimTrees(density);
  const bark = createBarkMaterial({ uTime: breeze, uFogColor }, dim.texture);
  bark.uniforms.uGlow.value = 0;
  bark.uniforms.uLit.value = 1;
  bark.uniforms.uFoot.value = 1;
  const foliage = createLeafMaterial({ uTime: breeze, uFogColor }, bark.uniforms.uShow);

  const standAll = (trees) => trees.map(([x, distance, scale, turn], index) => {
    const floor = forestFloor(x, distance);
    return {
      kind: index % dim.trees.length,
      scale,
      matrix: new Matrix4().compose(
        new Vector3(x, floor - 0.1 * scale, -distance),
        new Quaternion().setFromAxisAngle(upright, turn),
        // Young trees are slim and tall for their size.
        scale < 1 ? new Vector3(scale * 0.68, scale * 1.55, scale * 0.68) : new Vector3(scale, scale, scale),
      ),
      // The space the tree takes up, to tell whether it is in view.
      bounds: new Sphere(new Vector3(x, floor + 2.9 * scale, -distance), 4.4 * scale),
    };
  });
  const near = standAll(walkTrees);
  const far = standAll(deepTrees);
  // Far off or in the water, even the near trees are drawn in their lighter form.
  const light = dim.trees.map(({ wood, crown }) => [wood("far"), thinCrown(crown)]);
  const meshes = [[near, "near"], [far, "far"]].flatMap(([stands, detail]) => dim.trees.flatMap(({ wood, crown }, kind) => {
    const own = stands.filter((stand) => stand.kind === kind).sort((a, b) => b.matrix.elements[14] - a.matrix.elements[14]);
    return (detail === "far" ? light[kind] : [wood(detail), crown]).map((geometry, part) => {
      const mesh = new InstancedMesh(geometry, part ? foliage : bark, own.length);
      mesh.userData.forms = [geometry, light[kind][part]];
      own.forEach(({ matrix }, index) => mesh.setMatrixAt(index, matrix));
      // The near trees first, since they hide the far ones; wood before leaves.
      mesh.renderOrder = (detail === "far" ? -0.8 : -1) + part * 0.1;
      mesh.frustumCulled = false;
      mesh.userData.stands = own;
      return mesh;
    });
  }));
  const all = [...near, ...far];

  return {
    kinds: dim.trees,
    texture: dim.texture,
    material: bark,
    meshes,
    /** The trees the walk runs between, which carry grains of their own. */
    near,
    /** Whether every tree is drawn in its lighter form. */
    lighten(on) {
      for (const mesh of meshes) mesh.geometry = mesh.userData.forms[on ? 1 : 0];
    },
    sway() {
      breeze.value = skyClock();
    },
    /** Draws only the trees in view, the nearest first, so they hide what is behind them. */
    cull(frustum, eye) {
      for (const stand of all) {
        stand.seen = frustum.intersectsSphere(stand.bounds);
        stand.away = eye.distanceToSquared(stand.bounds.center);
      }
      for (const mesh of meshes) {
        mesh.count = 0;
        for (const stand of mesh.userData.stands.sort((a, b) => a.away - b.away)) {
          if (stand.seen) mesh.setMatrixAt(mesh.count++, stand.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}

