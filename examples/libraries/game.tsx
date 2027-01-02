import { Actor, type Color, vec } from "excalibur";
import { Game, type Round } from "@/blocks/game.tsx";
import { page } from "./page.tsx";

/** One metre is ten units of the scene. */
const METRE = 10;
const WALL = 60;
/** The car has to stop between here and the wall. */
const GREEN = 48;
/** Where the front of the car starts, and how far down the road is, in units. */
const AT_START = 70;
const ROAD = 130;
/** How many metres each second the speed falls by in each second of braking. */
const BRAKES = 6;

type Level = { speed: number };

/** Twice the speed needs four times the way to stop. */
function drive(round: Round, { speed: atStart }: Level) {
  const { scene, color } = round;
  const box = (from: number, to: number, height: number, fill: Color, bottom = ROAD) => {
    const pos = vec(AT_START + ((from + to) / 2) * METRE, bottom - height / 2);
    const actor = new Actor({ pos, width: (to - from) * METRE, height, color: fill });
    scene.add(actor);
    return actor;
  };
  box(-10, WALL + 10, 4, color("--muted-foreground"), ROAD + 4);
  box(GREEN, WALL, 6, color("--chart-4"));
  box(WALL, WALL + 1.5, 70, color("--foreground"));
  const car = box(-5, 0, 12, color("--chart-1"), ROAD - 5);
  car.addChild(new Actor({ pos: vec(-4, -10), width: 26, height: 12, color: color("--chart-1") }));
  for (const x of [-15, 15]) {
    car.addChild(new Actor({ pos: vec(x, 6), radius: 5, color: color("--foreground") }));
  }
  const start = car.pos.x;

  let way = 0;
  let speed = atStart;
  const show = () =>
    round.show({
      Speed: `${Math.round(speed * 3.6)} km/h`,
      "To the wall": `${Math.max(0, WALL - way).toFixed(1)} m`,
    });
  show();
  return (seconds: number) => {
    if (round.held("brake")) speed = Math.max(0, speed - BRAKES * seconds);
    way += speed * seconds;
    car.pos.x = start + Math.min(way, WALL) * METRE;
    show();
    if (way >= WALL) round.end(false, "The car hit the wall.");
    else if (speed === 0 && way < GREEN) round.end(false, "The car stopped too early.");
    else if (speed === 0) round.end(true, "The car stopped in the green place.");
  };
}

export default page(
  "Game",
  <Game
    label="Stop in front of the wall"
    size={[720, 170]}
    actions={[{ id: "brake", label: "Brake", key: "ArrowLeft" }]}
    levels={[{ speed: 10 }, { speed: 20 }]}
    begin={drive}
    slow
  />,
);
