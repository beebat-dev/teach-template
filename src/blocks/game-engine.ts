import {
  Color,
  DisplayMode,
  Engine,
  Flags,
  type Graphic,
  GraphicsComponent,
  GraphicsGroup,
  PointerScope,
  Raster,
  Scene,
  ScrollPreventionMode,
  Text,
} from "excalibur";
// The build drops the comments of scripts, and the license has to be in every page with the engine.
import "./game-license.css";

// Chromium drops the oldest WebGL canvas of a page after a few, and that can be a scene in 3D.
Flags.enable("use-canvas-context");

/** Every update of a game is this long, in seconds. */
const UPDATE = 1 / 60;

export type Size = [width: number, height: number];

/** What a lesson gets to build a round and to run it. */
export type Round = {
  /** The scene of Excalibur, empty at the start of each round. */
  scene: Scene;
  /** Whether the person holds this action during the update. */
  held: (action: string) => boolean;
  /** A color of theme.css, such as `--chart-1`, for the theme that the person has. */
  color: (name: `--${string}`) => Color;
  /** The quantities beside the picture, by their names. */
  show: (values: Record<string, string>) => void;
  /** Ends the round. The text says what happened. */
  end: (success: boolean, text: string) => void;
};

type Phase = "ready" | "moving" | "paused" | "over";

type State = {
  phase: Phase;
  values: Record<string, string>;
  ending?: { success: boolean; text: string };
};

type Setup = (round: Round) => (seconds: number) => void;

/** One game on a canvas. It owns the round, and moves it on only by whole updates. */
export class GameEngine {
  #engine: Engine;
  #clock: ReturnType<Engine["debug"]["useTestClock"]>;
  #place: HTMLElement;
  #size: Size;
  #state: State = { phase: "ready", values: {} };
  #listeners = new Set<() => void>();
  #rounds = 0;
  #setup: Setup = () => () => {};
  #update: (seconds: number) => void = () => {};
  #pressed = new Set<string>();
  /** Actions that were pressed since the last update, so that a short press counts as well. */
  #tapped = new Set<string>();
  #held: ReadonlySet<string> = new Set();
  /** What was held in each update of the round so far, which is enough to play it again. */
  #played: ReadonlySet<string>[] = [];
  #pixels = 1;
  #request = 0;
  #closed = false;
  #built: Promise<void> = Promise.resolve();

  constructor(place: HTMLElement, canvas: HTMLCanvasElement, size: Size) {
    this.#place = place;
    this.#size = size;
    this.#engine = new Engine({
      canvasElement: canvas,
      width: size[0],
      height: size[1],
      displayMode: DisplayMode.Fixed,
      pointerScope: PointerScope.Canvas,
      scrollPreventionMode: ScrollPreventionMode.None,
      grabWindowFocus: false,
      suppressPlayButton: true,
      suppressConsoleBootMessage: true,
      suppressMinimumBrowserFeatureDetection: true,
    });
    this.#clock = this.#engine.debug.useTestClock();
  }

  get = () => this.#state;

  subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  open = () => this.#engine.start();

  close() {
    this.pause();
    this.#closed = true;
    this.#engine.dispose();
  }

  /** Builds a round that waits for Start, after any round that is still being built. */
  build(setup: Setup) {
    this.#built = this.#built.then(() => this.#build(setup));
    return this.#built;
  }

  /** Draws the round in the colors that the page has by now. It plays the round again to get there. */
  repaint() {
    this.#built = this.#built.then(() => this.#playAgain());
    return this.#built;
  }

  async #playAgain() {
    const played = this.#played;
    const { phase, ending } = this.#state;
    const listeners = this.#listeners;
    this.#listeners = new Set();
    await this.#build(this.#setup);
    for (const held of played) this.#step(held);
    this.#listeners = listeners;
    this.#set({ phase, ending });
    if (phase === "moving") this.start();
  }

  async #build(setup: Setup) {
    if (this.#closed) return;
    cancelAnimationFrame(this.#request);
    const scene = new Scene();
    const before = `round ${this.#rounds}`;
    this.#rounds += 1;
    const name = `round ${this.#rounds}`;
    this.#engine.addScene(name, scene);
    const gone = this.#engine.goToScene(name);
    // The engine changes the scene at its next step, which has to follow these promises.
    await Promise.resolve();
    this.#draw();
    await gone;
    if (this.#rounds > 1) this.#engine.removeScene(before);
    this.releaseAll();
    this.#setup = setup;
    this.#played = [];
    this.#set({ phase: "ready", values: {}, ending: undefined });
    this.#engine.backgroundColor = this.#color("--secondary");
    this.#update = setup({
      scene,
      held: (action) => this.#held.has(action),
      color: this.#color,
      show: (values) => this.#set({ values }),
      end: (success, text) => this.#set({ phase: "over", ending: { success, text } }),
    });
    this.#draw();
  }

  /** Runs the round in real time. */
  start() {
    this.#tapped.clear();
    this.#set({ phase: "moving" });
    let last = performance.now();
    let due = 0;
    const frame = (now: number) => {
      // After a long break the round goes on where it was instead of catching up.
      due += Math.min((now - last) / 1000, 0.25);
      last = now;
      for (; due >= UPDATE && this.#state.phase === "moving"; due -= UPDATE) this.#step();
      if (this.#state.phase === "moving") this.#request = requestAnimationFrame(frame);
    };
    this.#request = requestAnimationFrame(frame);
  }

  pause = () => {
    cancelAnimationFrame(this.#request);
    this.releaseAll();
    if (this.#state.phase === "moving") this.#set({ phase: "paused" });
  };

  /** Begins a round that moves on only by `next`. */
  startStill = () => this.#set({ phase: "paused" });

  /** Moves the round on by this many seconds at once, with these actions held. */
  next(seconds: number, actions: readonly string[]) {
    for (const action of actions) this.press(action);
    const updates = Math.round(seconds / UPDATE);
    for (let done = 0; done < updates && this.#state.phase === "paused"; done += 1) this.#step();
    this.releaseAll();
  }

  press(action: string) {
    this.#pressed.add(action);
    this.#tapped.add(action);
  }

  release(action: string) {
    this.#pressed.delete(action);
  }

  releaseAll = () => {
    this.#pressed.clear();
    this.#tapped.clear();
  };

  #step(held: ReadonlySet<string> = new Set([...this.#pressed, ...this.#tapped])) {
    this.#tapped.clear();
    this.#held = held;
    this.#played.push(held);
    this.#update(UPDATE);
    this.#sharpen();
    this.#clock.step(UPDATE * 1000);
  }

  /** Draws the round as it is. The clock takes a length of its own for a step of 0. */
  #draw() {
    this.#engine.timescale = 0;
    this.#sharpen();
    this.#clock.step(UPDATE * 1000);
    this.#engine.timescale = 1;
  }

  /** The engine keeps a picture of each shape and enlarges it, so the picture needs enough pixels. */
  #sharpen() {
    const sharpen = (graphic?: Graphic) => {
      if (graphic instanceof GraphicsGroup) {
        for (const member of graphic.members)
          sharpen("graphic" in member ? member.graphic : member);
      }
      const drawn = graphic instanceof Text ? graphic.font : graphic;
      if (!drawn || !("quality" in drawn) || drawn.quality === this.#pixels) return;
      drawn.quality = this.#pixels;
      if (drawn instanceof Raster) drawn.flagDirty();
    };
    for (const entity of this.#engine.currentScene.entities) {
      if (entity.has(GraphicsComponent)) sharpen(entity.get(GraphicsComponent).current);
    }
  }

  #color = (name: string) =>
    Color.fromHex(getComputedStyle(this.#place).getPropertyValue(name).trim());

  #set(change: Partial<State>) {
    this.#state = { ...this.#state, ...change };
    for (const listener of this.#listeners) listener();
  }

  /** Fits the picture into a place of this size, in pixels of the page. */
  fit(width: number, height: number) {
    const scale = Math.min(width / this.#size[0], height / this.#size[1]);
    if (scale <= 0) return;
    const { screen, canvas } = this.#engine;
    // Below 1, Excalibur clears only a part of the canvas, and what moves leaves a trail.
    this.#pixels = Math.max(1, scale * devicePixelRatio);
    screen.pixelRatioOverride = this.#pixels;
    screen.applyResolutionAndViewport();
    canvas.style.width = `${this.#size[0] * scale}px`;
    canvas.style.height = `${this.#size[1] * scale}px`;
    this.#draw();
  }
}
