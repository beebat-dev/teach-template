# teach-template

Builds an interactive lesson into one HTML file that works offline. You write what is particular to the lesson. The template brings the look, the order of the steps, the help after a wrong answer, the saved progress and the result.

## Build the example

Needs Node 26 and pnpm. The template uses React and Vite, oxfmt to format, oxlint with tsgolint to lint, and tsgo to check types. Lessons are written in TypeScript.

```
pnpm install --frozen-lockfile --ignore-scripts
pnpm build:example
```

Open `dist/database-index.html` in Chrome.

## Write a lesson

A lesson is a folder inside this repository with two files:

- `lesson.tsx` is what you write. It can import pictures and other parts from files beside it.
- `lesson.json` holds the subject, the map of its lessons, the language and the labels of the page. `LessonFile` in `src/lesson/data.ts` describes it.

```
node build.ts --lesson <folder> --client <file> --out <file>
```

`--client` is the module that submits and copies the result. `src/env.d.ts` describes it, and `test/client.ts` is enough to try a lesson. The build checks the types first and names what does not fit.

`lesson.tsx` exports one `Lesson` with three or four segments:

```tsx
import { Lesson, Segment } from "@/lesson/index.ts";
import { Halving, OneCut } from "./pictures.tsx";

export default (
  <Lesson
    intro="One or two sentences that make a person curious."
    open="A question to answer in their own words"
    points={["What a good answer mentions", "Another point"]}
    sandbox={<Halving free />}
    next={[
      { question: "A question that leads to a lesson on the map", lesson: "quarters" },
      { question: "One that leads to a stage of the map", stage: "beyond" },
      { question: "One that would be a new lesson" },
    ]}
    sources={[{ fact: "The fact it supports.", title: "Title of the page", url: "https://..." }]}
    endMinutes={4}
  >
    <Segment
      id="cut"
      title="The one point of this segment"
      minutes={5}
      guess={{ ask: "How many?", options: ["Two", "Three"], right: "Two" }}
      attempt={{ do: <Halving />, todo: "Cut it once" }}
      explain={<p>What just happened, with a picture.</p>}
      question={{
        ask: "A question about the point",
        picture: <OneCut />,
        options: ["Right one", "Wrong one", "Another", "And another"],
        right: "Right one",
        why: "Shown after the right answer.",
        smaller: {
          ask: "A concrete case, after the first wrong answer",
          picture: <OneCut />,
          options: ["Yes", "No"],
          right: "Yes",
          leads: "How this leads back to the question.",
        },
        hint: "After the second wrong answer.",
        worked: "After the third. The page adds the right answer at its end.",
      }}
      deeper={{ title: "One step deeper, optional", body: <p>...</p> }}
    />
    {/* two or three more segments */}
  </Lesson>
);
```

- `next` has two or three questions. `minutes` does not include `deeper`.
- `right` is exactly the text of one option. The page mixes the order of the options.
- A question needs four options or more, because the page refuses an option that was already tried. The smaller question and the guess can have two.
- `picture` is optional, in a question and in its smaller question.
- A question can be typed instead: `{ typed: "text", check: (answer) => boolean, right: "x^2" }` in place of `options`. Use `typed: "number"` for a number and `equals("x^2")` from `@/blocks/equals.ts` to accept every form of a formula.
- A guess can be a slider: `{ ask, slider: { min, max, step, start, show }, right: (position) => boolean, answer: "20" }`. `show` turns the position into text.
- A guess can be drawn, and then the segment has no `attempt`: `{ ask, draw: <MyChart />, answer }`. See `useGuess` below.
- `attempt.answer` is optional and adds a way to see what the try shows.

### Parts that the person operates

From `@/lesson/index.ts`:

- `useAttempt()` gives `{ finished, finish }`. Call `finish()` when the person has tried enough. Until then the explanation can only be reached by skipping.
- `useGuess()` gives `{ guess, settled, make }` for a drawn guess. Call `make(text, isRight)` when the person confirms the drawing. `settled` is also true after they skipped it or asked for the answer.
- `useKept(name, start)` is a `useState` whose value is still there after the page was closed. The value has to fit into JSON. It works in a segment and in the sandbox.
- `<Feedback mood="happy" | "asking" | "telling" title>` shows a remark with the bookworm. The page already uses it for the help after an answer.

`CompleteChart` has its own button to confirm, so a drawn guess looks like this:

```tsx
function DrawTheYear() {
  const { guess, settled, make } = useGuess();
  return (
    <CompleteChart
      label="Hours of daylight"
      known={known}
      real={real}
      x={{ name: "Month", from: 1, to: 12 }}
      y={{ name: "Hours", from: 0, to: 24, step: 1 }}
      revealed={settled && guess === undefined}
      onDone={(drawn) => {
        const rises = drawn.at(-1)! > drawn[0]!;
        make(rises ? "longer and longer" : "shorter again", !rises);
      }}
    />
  );
}
```

Controls are in `@/ui/`: `Button`, `Slider`, `Choices` (a row of buttons of which one is chosen), `Options`, `Dialog` and the shadcn chart. Icons come from `@tabler/icons-react`.

For a picture of your own, draw SVG in React and use the colors of the theme: `var(--chart-1)` to `var(--chart-5)` for things to tell apart, `var(--foreground)` and `var(--muted-foreground)` for lines and text, `var(--card)` for the ground. They fit both light and dark. `src/theme.css` lists the others, such as `bg-info-soft` and `text-info-ink`. A scene that is dark in both, such as a night sky, takes fixed colors. Move things with `motion/react`, only to show a change in what the lesson teaches, and use `useReducedMotion` where the movement is not a plain transition.

On a page 390 pixels wide a picture has about 310 pixels, and about 280 in a smaller question. Words in an SVG shrink with its `viewBox`, so stack wide pictures there instead of shrinking them. The bar of the lesson covers up to 90 pixels of the height. Keep a picture, its controls and what they change within 600 pixels, so the person sees them together without scrolling.

A part of an SVG that is dragged needs two things. Use pointer events, and cancel `touchstart` with a listener that is not passive, because Chromium ignores `touch-action` inside an SVG and would scroll the page. `Handle` in `src/blocks/plot.tsx` does both. Add a slider or arrow keys for the keyboard.

### Building blocks

Each has a short example in `examples/libraries/`, named in the last column. The type above each component in `src/blocks/` explains its props.

| Need                                         | Import                                                                                          | Example                         |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------- |
| Chart of data                                | `@/ui/chart.tsx` with `recharts`                                                                | `chart`                         |
| Line whose points are dragged                | `DragChart` from `@/blocks/drag-chart.tsx`                                                      | `chart-to-drag`                 |
| Line to complete before the real one appears | `CompleteChart` from `@/blocks/complete-chart.tsx`                                              | `chart-to-complete`             |
| Axes for a chart of your own                 | `Plot`, `Handle` from `@/blocks/plot.tsx`                                                       |                                 |
| Boxes and arrows                             | `Flow` from `@/blocks/flow.tsx`                                                                 | `flow`                          |
| Timeline                                     | `Timeline` from `@/blocks/timeline.tsx`                                                         | `timeline`                      |
| Tree                                         | `Tree` from `@/blocks/tree.tsx`                                                                 | `tree`                          |
| Map                                          | `WorldMap` from `@/blocks/world-map.tsx`                                                        | `map`                           |
| Things to put in order                       | `OrderList` from `@/blocks/order-list.tsx`                                                      | `dragging`                      |
| Table to sort                                | `DataTable` from `@/blocks/data-table.tsx`                                                      | `table`                         |
| Three dimensions                             | `Scene` from `@/blocks/scene.tsx` with React Three Fiber and drei                               | `three-d`                       |
| Something that happens over time             | `Player` from `@/blocks/player.tsx`                                                             | `physics`                       |
| Physics in two dimensions                    | `record` from `@/blocks/physics.ts` with `planck`                                               | `physics`                       |
| Geometry and graphs of functions             | `Geometry` from `@/blocks/geometry.tsx`                                                         | `geometry`                      |
| Check a typed formula                        | `equals` from `@/blocks/equals.ts`                                                              | `formula`                       |
| Formula in LaTeX                             | `Tex` from `@/blocks/tex.tsx`                                                                   | `latex`                         |
| Code to read, step by step                   | `CodeSteps` from `@/blocks/code-steps.tsx`                                                      | `code-to-read`                  |
| Code to edit and run                         | `CodeRunner` from `@/blocks/code-runner.tsx` with `javascript`, `sql` or `python` from `@/run/` | `code-to-edit`, `sql`, `python` |
| Chinese with pinyin                          | `Pinyin` from `@/blocks/pinyin.tsx`                                                             | `pinyin`                        |
| Classical Chinese                            | the tag `kai` from `@/fonts/kai.ts`                                                             | `kai`                           |
| Movement                                     | `motion/react`                                                                                  | `movement`                      |

Keep Chinese quotation marks outside the tag `kai`, because its font has none.

`examples/database-index/` is a whole lesson.

## Try a lesson

`test/pages.ts` opens built pages in offline Chromium, and `test/lesson.test.ts` shows how each step is operated. The lesson keeps its progress in the browser. Add `#again` to the address to start from the beginning. Hide the bar at the bottom before you take a picture of the whole page, because it covers a strip.

## Checks

```
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
```

The tests need Chromium: `pnpm exec playwright install --only-shell chromium`.

## License

[MIT](LICENSE). The controls in `src/ui/` started as components of [shadcn/ui](https://ui.shadcn.com), whose license is in [LICENSE-shadcn](LICENSE-shadcn).
