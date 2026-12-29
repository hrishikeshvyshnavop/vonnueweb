import { Quaternion, Matrix4, Vector3 } from "three";
import { placeView } from "../glow-forest/journey";
import { distance, hillAt, smooth } from "./hill";
import { approach } from "./state";

export { approach };

// The way from the hill to the forest is one walk through one place, though each is drawn by its own
// scene: the forest stands `distance` metres ahead of the hill. Both take the view from here, so they
// move as one, and only as the page scrolls.

const [look, there] = [new Vector3(), new Vector3()];
const [turn, facing] = [new Matrix4(), new Quaternion()];
const up = new Vector3(0, 1, 0);

/** Sets a camera on the way, measured in the hill's own metres. At the end it stands where the walk is. */
export function placeOnHill(camera, go, time) {
  placeView(approach.walked, time, there, look);
  facing.setFromRotationMatrix(turn.lookAt(there, look, up));
  // Slowly at first, then at the pace of the walk.
  const ahead = distance * (0.35 * go + 0.65 * go * go) - there.z;
  const x = there.x * smooth(0.45, 1, go);
  const own = 2.0 + 0.8 * hillAt(x, ahead) + 0.03 * Math.sin(time * 0.35);
  camera.position.set(x, own + (there.y - own) * smooth(0.55, 1, go), -ahead);
  camera.rotation.set(0.075, 0, 0);
  camera.quaternion.slerp(facing, smooth(0.35, 1, go));
  return ahead;
}

/** The same, in the forest's metres. */
export function placeBeforeForest(camera, go, time) {
  placeOnHill(camera, go, time);
  camera.position.z += distance;
}
