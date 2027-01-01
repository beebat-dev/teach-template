import type { World } from "planck";
import { RATE } from "./player.tsx";

/** Short steps, because Planck gets less exact with long ones. */
const STEPS = 4;

/** Lets a Planck world run and keeps what `read` takes from it, one frame after the other. */
// oxlint-disable-next-line typescript/no-deprecated -- Only World without `new` is deprecated.
export function record<Frame>(world: World, seconds: number, read: () => Frame): Frame[] {
  const frames = [read()];
  for (let frame = 1; frame <= seconds * RATE; frame++) {
    for (let step = 0; step < STEPS; step++) world.step(1 / RATE / STEPS);
    frames.push(read());
  }
  return frames;
}
