import {
  type MouseEvent,
  type PointerEvent,
  useContext,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { cn } from "cn";
import { FullScreen } from "@/blocks/full-screen.tsx";
import { TaskContext, useKept, useLabel } from "@/lesson/context.tsx";
import { useAttempt } from "@/lesson/guess.tsx";
import { Button } from "@/ui/button.tsx";
import { useDark } from "@/ui/use-dark.ts";
import { GameEngine, type Round, type Size } from "./game-engine.ts";

export type { Round } from "./game-engine.ts";

type Action = {
  id: string;
  /** The words on its button. */
  label: string;
  /** The `key` of a keyboard event, such as `ArrowLeft`. Escape ends full screen. */
  key: string;
};

type GameProps<Level> = {
  /** Names the game for a screen reader. */
  label: string;
  /** The width and height of the scene, in units of your own choice. */
  size: Size;
  /** All that the person can do. Each has a key and a button. */
  actions: Action[];
  /** Two or more, in the order in which the person plays them. */
  levels: [Level, Level, ...Level[]];
  /** Fills the scene and gives back what happens in each update. */
  begin: (round: Round, level: Level) => (seconds: number) => void;
  /** How much of the round each step shows, in milliseconds. */
  step?: number;
  /** Lets everyone play step by step, and not only a person who asks for reduced motion. */
  slow?: boolean;
};

const lessMotion = matchMedia("(prefers-reduced-motion: reduce)");

const CHOSEN = "border-info bg-info-soft text-info-ink";

const NOTHING: ReturnType<GameEngine["get"]> = { phase: "ready", values: {} };

/** A small game in two dimensions, played in the page or in full screen. */
export function Game<Level>({
  label,
  size,
  actions,
  levels,
  begin,
  step = 500,
  slow,
}: GameProps<Level>) {
  const text = useLabel();
  const place = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const [engine, setEngine] = useState<GameEngine>();
  const [inSteps, setInSteps] = useState(lessMotion.matches);
  /** The actions that the next step holds. */
  const [chosen, setChosen] = useState<readonly string[]>([]);
  const { phase, values, ending } = useSyncExternalStore(
    engine?.subscribe ?? (() => () => {}),
    engine?.get ?? (() => NOTHING),
  );

  const inTry = useContext(TaskContext) !== undefined;
  const { finish } = useAttempt();
  const [kept, keep] = useKept("game", { level: 0, open: 0 });
  const last = levels.length - 1;
  const level = Math.min(kept.level, last);
  const open = Math.min(kept.open, last);

  const build = (game: GameEngine, at = level) =>
    game.build((round) =>
      begin(
        {
          ...round,
          end: (success, what) => {
            round.end(success, what);
            keep({ level: at, open: Math.max(open, Math.min(at + 1, last)) });
            if (inTry) finish();
          },
        },
        levels[at]!,
      ),
    );
  useEffect(() => {
    const game = new GameEngine(place.current!, canvas.current!, size);
    const sizes = new ResizeObserver(([entry]) =>
      game.fit(entry!.contentRect.width, entry!.contentRect.height),
    );
    const load = async () => {
      await game.open();
      await build(game);
      sizes.observe(place.current!);
      setEngine(game);
    };
    void load();
    const onHide = () => document.hidden && game.pause();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("blur", game.releaseAll);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("blur", game.releaseAll);
      sizes.disconnect();
      game.close();
    };
    // oxlint-disable-next-line react/exhaustive-deps -- A lesson gives the same game on each render.
  }, []);

  const dark = useDark();
  const drawnDark = useRef(dark);
  useEffect(() => {
    if (!engine || drawnDark.current === dark) return;
    drawnDark.current = dark;
    void engine.repaint();
  }, [engine, dark]);

  useEffect(() => {
    // The keys then choose an action, and Enter goes on.
    if (inSteps && phase === "paused") next.current?.focus({ preventScroll: true });
  }, [inSteps, phase]);

  const begun = phase === "moving" || phase === "paused";
  const start = () => {
    if (inSteps) engine!.startStill();
    else {
      place.current!.focus({ preventScroll: true });
      engine!.start();
    }
  };
  const startAgain = async () => {
    setChosen([]);
    await build(engine!);
    start();
  };
  const goTo = async (at: number) => {
    setChosen([]);
    keep({ level: at, open });
    await build(engine!, at);
  };
  const playInSteps = (on: boolean) => {
    engine?.pause();
    setChosen([]);
    setInSteps(on);
  };
  const followSystem = useEffectEvent(() => playInSteps(lessMotion.matches));
  useEffect(() => {
    lessMotion.addEventListener("change", followSystem);
    return () => lessMotion.removeEventListener("change", followSystem);
  }, []);
  const choose = (id: string) =>
    setChosen(chosen.includes(id) ? chosen.filter((one) => one !== id) : [...chosen, id]);
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    // A letter is another key with Shift, and Shift can change while the letter is down.
    const action = actions.find(({ key }) => key.toLowerCase() === event.key.toLowerCase());
    if (!action || event.defaultPrevented) return;
    if (event.type === "keyup") return engine!.release(action.id);
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (phase === "paused" && !inSteps) return;
    const target = event.target as Element;
    if (target.matches("input, textarea, select, [contenteditable=true]")) return;
    if (target.matches("button") && (event.key === " " || event.key === "Enter")) return;
    event.preventDefault();
    if (!inSteps) engine!.press(action.id);
    else if (!event.repeat) choose(action.id);
  });
  // The whole page hears the keys, because in full screen the focus is on the button that leaves it.
  useEffect(() => {
    if (!begun) return;
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
    };
  }, [begun]);
  const hold = (id: string) => ({
    className: "touch-none",
    onContextMenu: (event: MouseEvent) => event.preventDefault(),
    onPointerDown: (event: PointerEvent) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      engine!.press(id);
    },
    onLostPointerCapture: () => engine!.release(id),
  });

  return (
    <FullScreen label={label}>
      <div className="grid gap-3 full-screen:h-full full-screen:grid-rows-[auto_auto_1fr_auto] full-screen:p-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 full-screen:pr-14">
          <div
            role="group"
            aria-label={text("gameLevel")}
            className="flex flex-wrap items-center gap-2"
          >
            <span className="font-bold">{text("gameLevel")}</span>
            {levels.map((_, at) => (
              <Button
                key={at}
                variant="outline"
                size="sm"
                aria-label={text("levelNumber", { n: at + 1 })}
                aria-pressed={at === level}
                className={cn(at === level && CHOSEN)}
                disabled={!engine || at > open}
                onClick={() => void goTo(at)}
              >
                {at + 1}
              </Button>
            ))}
          </div>
          {slow && (
            <Button
              variant="outline"
              size="sm"
              aria-pressed={inSteps}
              className={cn(inSteps && CHOSEN)}
              disabled={!engine}
              onClick={() => playInSteps(!inSteps)}
            >
              {text("stepByStep")}
            </Button>
          )}
        </div>
        <dl className="flex min-h-6 flex-wrap gap-x-6 gap-y-1">
          {Object.entries(values).map(([name, value]) => (
            <div key={name} className="flex gap-2">
              <dt className="text-muted-foreground">{name}</dt>
              <dd className="font-bold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <div
          ref={place}
          role="application"
          aria-label={label}
          tabIndex={0}
          style={{ aspectRatio: `${size[0]} / ${size[1]}` }}
          className="grid max-h-90 w-full place-items-center overflow-hidden rounded-2xl bg-secondary outline-none focus-visible:ring-3 focus-visible:ring-ring/50 full-screen:aspect-auto! full-screen:max-h-none full-screen:min-h-0"
        >
          <canvas ref={canvas} className="pointer-events-none" />
        </div>
        <div className="flex min-h-11 flex-wrap items-center gap-3">
          {begun &&
            actions.map((action) => (
              <Button
                key={action.id}
                variant="outline"
                size="sm"
                {...(inSteps
                  ? {
                      "aria-pressed": chosen.includes(action.id),
                      className: cn(chosen.includes(action.id) && CHOSEN),
                      onClick: () => choose(action.id),
                    }
                  : hold(action.id))}
              >
                {action.label}
              </Button>
            ))}
          {ending && (
            <p role="status">
              <b>{text(ending.success ? "succeeded" : "failed")}</b> {ending.text}
            </p>
          )}
          <div className="ml-auto flex flex-wrap gap-3">
            {phase === "ready" && (
              <Button size="sm" disabled={!engine} onClick={start}>
                {text("start")}
              </Button>
            )}
            {phase !== "ready" && (
              <Button variant="outline" size="sm" onClick={() => void startAgain()}>
                {text("startAgain")}
              </Button>
            )}
            {phase === "over" && level < last && (
              <Button size="sm" onClick={() => void goTo(level + 1)}>
                {text("nextLevel")}
              </Button>
            )}
            {begun && inSteps && (
              <Button ref={next} size="sm" onClick={() => engine!.next(step / 1000, chosen)}>
                {text("nextStep")}
              </Button>
            )}
            {begun && !inSteps && (
              <Button
                variant="outline"
                size="sm"
                onClick={phase === "moving" ? engine!.pause : start}
              >
                {text(phase === "moving" ? "pause" : "goOn")}
              </Button>
            )}
          </div>
        </div>
      </div>
    </FullScreen>
  );
}
