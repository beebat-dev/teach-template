# Write a lesson

A lesson is a folder inside this repository with two files:

- `lesson.tsx` is what you write. It can import pictures, sounds, videos and other parts from files beside it.
- `lesson.json` holds the subject, the map of its lessons, the language and the labels of the page. `LessonFile` in `src/lesson/data.ts` describes it. A label that is missing gets the text of the template, in Chinese for a Chinese lesson and in English for any other.

```
node build.ts --lesson <folder> --client <file> --out <file>
```

An imported picture, sound or video gives its address, as in `import photo from "./photo.jpg"` and `<img src={photo} alt="..." />`. Use the address as it is, and never write one by hand.

- With `"assets": true` in `lesson.json`, the build writes every video and sound, and each picture of more than 1 MB, to `assets/<lesson>/` beside the file of `--out`. That folder has to stay beside the page. When the browser cannot load one of these files, the bar of the lesson names it.
- Without it, every file goes into the page.
- teach writes `lesson.json` itself, with this field when it keeps files beside the page. Change nothing for it.
- Code cannot read a file beside the page when the lesson is opened from disk. See [Parts that read files](#parts-that-read-files).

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
      title="What this segment is about, without the answer to the guess"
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

## Parts that the person operates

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

## Building blocks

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
| Excerpt of a video                           | `Video` from `@/blocks/video.tsx`                                                               | `video`                         |
| Part whose code reads an imported file       | `ReadsFiles` from `@/blocks/reads-files.tsx`                                                    |                                 |
| Physics in two dimensions                    | `record` from `@/blocks/physics.ts` with `planck`                                               | `physics`                       |
| Small game in two dimensions                 | `Game` from `@/blocks/game.tsx` with `excalibur`                                                | `game`                          |
| Geometry and graphs of functions             | `Geometry` from `@/blocks/geometry.tsx`                                                         | `geometry`                      |
| Check a typed formula                        | `equals` from `@/blocks/equals.ts`                                                              | `formula`                       |
| Formula in LaTeX                             | `Tex` from `@/blocks/tex.tsx`                                                                   | `latex`                         |
| Code to read, step by step                   | `CodeSteps` from `@/blocks/code-steps.tsx`                                                      | `code-to-read`                  |
| Code to edit and run                         | `CodeRunner` from `@/blocks/code-runner.tsx` with `javascript`, `sql` or `python` from `@/run/` | `code-to-edit`, `sql`, `python` |
| Chinese with pinyin                          | `Pinyin` from `@/blocks/pinyin.tsx`                                                             | `pinyin`                        |
| Classical Chinese                            | the tag `kai` from `@/fonts/kai.ts`                                                             | `kai`                           |
| Movement                                     | `motion/react`                                                                                  | `movement`                      |
| Slides for an explanation in several stages  | `Slides` from `@/blocks/slides.tsx`                                                             | `slides`                        |

Keep Chinese quotation marks outside the tag `kai`, because its font has none.

`Slides` are for an explanation with three to six stages that each need their own picture. When one picture is enough, use none.

- Put them in `explain` or in the body of `deeper`, at most one set in each, with different labels. They are never a guess, a try or a question.
- Each slide has a picture and one or two short sentences. Things to compare are on the same slide.
- When the next slide has the same component as its picture, that picture stays and gets the new props. Move what changes with `motion/react` and `initial={false}`. Change `x`, `y`, `scale` or `rotate`, because these jump to the result for a person who asks for less movement.
- That is only for a picture that draws from its props alone. Give two neighbouring pictures a different `key` when they show different things, or when the component keeps something itself, such as `Timeline`, `Player`, `CodeSteps`, `Geometry` and any picture that the person operates. Otherwise the next slide can show the old picture or break the page.
- A picture that handles the left and right arrow keys calls `preventDefault()` for them, so that they do not turn the slide as well.
- Keep a picture with its controls within 380 pixels of height, so that the buttons above it and the sentences below it fit too.
- `Slides` are in a `FullScreen` already. Do not add one. Draw the pictures of slides yourself when you can: an SVG with a `viewBox` grows there by itself, while `Scene` and `Plot` keep their height. A picture with controls takes `full-screen:h-full full-screen:grid-rows-[minmax(0,1fr)_auto]`, with one `auto` for each row below the picture, and its SVG `full-screen:size-full`.

`examples/database-index/` is a whole lesson.

## Videos

`Video` plays an excerpt, from `from` to `to` in seconds of the whole video. It comes from a file, YouTube or Bilibili. Put it into an explanation or a deeper step, never into a try.

```tsx
import captions from "./pendulum.vtt";
import clip from "./pendulum.mp4";

<Video
  title="A pendulum in slow motion"
  author="Ada Example"
  url="https://example.com/pendulum"
  license="CC BY 4.0"
  from={75}
  to={105}
  file={clip}
  captions={captions}
/>;
```

- The video starts at `from` and stops once at `to`.
- `captions` is a WebVTT file with the times of the whole video. Leave it out when nobody speaks.
- `url` and `license` are for a file that you downloaded.
- Where the file goes is settled by `assets` in `lesson.json`, as said at the top.

Use an online video only after the user said yes to it or asked for one. It needs its id. For one with several parts on Bilibili, `part` is the number of the part.

```tsx
<Video title="A pendulum in slow motion" author="Ada Example" youtube="aqz-KE-bpKQ" captions="en" from={75} to={105} />

<Video title="慢动作的单摆" author="小明" bilibili="BV1gi4y1V7Xx" part={2} from={75} to={105} />
```

- Before the person plays it, the page asks nothing of the site and says that the video needs a network. Without one it offers to try again. A link to the original is always there.
- `captions` is the language of the captions to show on YouTube, such as `en`.
- YouTube stops once at `to`. Bilibili goes on, so the page says up to which time to watch.
- From disk YouTube does not play. There the page shows only the link.
- The lesson has to make sense without an online video.

## Parts that read files

`<img>`, `<audio>`, `<video>` and `Video` show an imported file everywhere. Code that reads one is different: a picture on a mesh, the pixels of a canvas, `fetch` or a sound that it decodes. Put such a part into `ReadsFiles` and name its files.

```tsx
import { ReadsFiles } from "@/blocks/reads-files.tsx";
import earth from "./earth.jpg";

<ReadsFiles files={[earth]}>
  <Globe picture={earth} />
</ReadsFiles>;
```

- It works when teach opens the lesson. From disk a note takes its place if a file is beside the page, and the rest of the lesson works.
- Use it only for what needs it. Keep a picture on a mesh at 1 MB or less when that is enough, because it then stays in the page and works everywhere.

## Full screen

`Video`, `Slides` and `Game` are in a `FullScreen` already, so put nothing into one yourself. Charts, maps and 3D scenes get no button for full screen, so that a lesson does not fill up with buttons.

- In a try, the part shows `todo` at the top in full screen, and a button back to the lesson after `finish()`. Pass nothing for this.
- The content goes on as it was when the size changes. It only gets another size. Classes that start with `full-screen:` apply in full screen. Something drawn by pixels, such as a canvas, measures itself with a `ResizeObserver`.
- The browser handles Escape. Use any other key.
- Outside a try, the button to leave lies over the top right corner of the content. Put nothing there that the person needs.
- A `Dialog` does not show in full screen, because it is not inside the part.

## Games

A game lets the person work a rule in real time. Playing it has to mean using the rule that the lesson teaches: to learn how far a car needs to stop, they decide when to brake. Catching the right answers as they fall teaches nothing about them. A lesson has one game at most, as the try of a segment or as the sandbox.

A game takes longer to make than an ordinary try. Use one only when the person asked for it or agreed to it before you began to write the lesson. Without that, use an ordinary try.

```tsx
import { Actor, vec } from "excalibur";
import { Game } from "@/blocks/game.tsx";

<Game
  label="Stop in the green place"
  size={[720, 170]}
  actions={[{ id: "brake", label: "Brake", key: "ArrowLeft" }]}
  levels={[{ speed: 10 }, { speed: 20 }]}
  begin={(round, level) => {
    const car = new Actor({
      pos: vec(40, 120),
      width: 50,
      height: 20,
      color: round.color("--chart-1"),
    });
    const place = new Actor({
      pos: vec(610, 132),
      width: 100,
      height: 4,
      color: round.color("--chart-4"),
    });
    round.scene.add(place);
    round.scene.add(car);
    let { speed } = level;
    const show = () => round.show({ Speed: `${Math.round(speed * 3.6)} km/h` });
    show();
    return (seconds) => {
      if (round.held("brake")) speed = Math.max(0, speed - 6 * seconds);
      car.pos.x += speed * 10 * seconds;
      show();
      if (car.pos.x > 660) round.end(false, "The car drove past the green place.");
      else if (speed === 0 && car.pos.x < 560) round.end(false, "The car stopped too early.");
      else if (speed === 0) round.end(true, "The car stopped in the green place.");
    };
  }}
/>;
```

`Game` brings the full screen, Start, the pause, the levels, the buttons of the actions and the end of the try. Do not put it into `FullScreen`, and do not call `finish()` yourself.

- `begin` fills the scene and returns what happens in one update, which is always 1/60 of a second. Lengths and places are in the units of `size`. Choose a wide and flat `size`, because the picture, the buttons and the text below it have to fit on a page 720 pixels high.
- `round.held` is the only way to read what the person does. Each action gets a button for the mouse and a finger, and `key` for the keyboard. Take a letter or an arrow. Space and Enter also press the button that has the focus.
- `round.show` puts quantities beside the picture. Call it in `begin` as well, so that they are there before Start. Show what the rule is about, such as a speed, and no points, lives or records.
- `round.end` ends the round. Its text says what happened and not why, because the explanation follows.
- Two or more `levels`, from easy to hard. Each one can be reached without success in the one before. Each can succeed and each can fail.
- `slow` adds a switch to play step by step. Add it when a single moment shows the rule, such as the one in which the car begins to slow down. With reduced motion, every game is played step by step. `step` is the length of one step, 500 milliseconds unless you change it.
- The same actions have to lead to the same round each time, because the page plays a round again when the colors change. So use no `Math.random`, no time of day and no timer: count the updates. Move things in the update, and not with `actions` or `clock.schedule` of Excalibur.
- Draw with the shapes of Excalibur and `round.color`, which takes a color of `src/theme.css`. Load no pictures. Let something be recognized by its shape, such as a car by its wheels. For a word in the picture, use `new Text({ text, color, font: new Font({ family: "Nunito Variable", size: 16 }) })`.

## Try a lesson

`test/pages.ts` opens built pages in offline Chromium, and `test/lesson.test.ts` shows how each step is operated. Chromium without a window does not leave full screen on Escape, so leave it there with the button. The lesson keeps its progress in the browser. Add `#again` to the address to start from the beginning. Hide the bar at the bottom before you take a picture of the whole page, because it covers a strip.
