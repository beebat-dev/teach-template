import { Box, Circle, World } from "planck";
import { record } from "@/blocks/physics.ts";
import { Player } from "@/blocks/player.tsx";
import { page } from "./page.tsx";

function fall() {
  const world = new World({ x: 0, y: -9.8 });
  world.createBody().createFixture({ shape: new Box(10, 0.5, { x: 0, y: -0.5 }) });
  const ball = world.createBody({ type: "dynamic", position: { x: 0, y: 10 } });
  ball.createFixture({ shape: new Circle(0.5), density: 1, restitution: 0 });
  return record(world, 2, () => ball.getPosition().y);
}

const heights = fall();

export default page(
  "Physics",
  <Player frames={heights}>
    {(height) => (
      <>
        <svg viewBox="0 0 200 120" className="w-full rounded-2xl bg-secondary">
          <circle cx={100} cy={110 - height * 10} r={5} fill="var(--chart-1)" />
          <line x2={200} y1={110} y2={110} stroke="var(--muted-foreground)" />
        </svg>
        <p className="tabular-nums">Height {height.toFixed(1)} m</p>
      </>
    )}
  </Player>,
);
