import { Lesson, type Question, Segment, useAttempt, useGuess } from "@/lesson/index.ts";

function Press() {
  const { finish } = useAttempt();
  return <button onClick={finish}>·Press me</button>;
}

function Line() {
  const { guess, make } = useGuess();
  return (
    <button disabled={guess !== undefined} onClick={() => make("·a falling line", false)}>
      ·Draw a falling line
    </button>
  );
}

const question = (id: string): Question => ({
  ask: `·Question ${id}`,
  options: ["·No", "·Maybe", "·Never", "·Yes"],
  right: "·Yes",
  why: "·Because yes",
  smaller: {
    ask: "·A smaller question",
    options: ["·Left", "·Right"],
    right: "·Right",
    leads: "·So look to the right",
  },
  hint: "·It is not no",
  worked: "·Cross out the others",
});

export default (
  <Lesson
    intro="·A short lesson"
    open="·Say it in your own words"
    points={["·First point", "·Second point"]}
    sandbox={<p>·Play here</p>}
    next={[
      { question: "·And half of a half?", lesson: "quarters" },
      { question: "·What about zero?", stage: "beyond" },
    ]}
    sources={[
      { fact: "·A half is 1/2", title: "·Book of halves", url: "https://example.com/half" },
    ]}
    endMinutes={3}
  >
    <Segment
      id="one"
      title="·Segment one"
      minutes={4}
      guess={{ ask: "·How many?", options: ["·Two", "·Three"], right: "·Two" }}
      attempt={{ do: <Press />, todo: "·Press it once", answer: "·It lights up" }}
      explain={<p>·Explanation one</p>}
      question={question("one")}
      deeper={{ title: "·Deeper one", body: <p>·Deep text one</p> }}
    />
    <Segment
      id="two"
      title="·Segment two"
      minutes={5}
      guess={{ ask: "·Draw it", draw: <Line />, answer: "·a rising line" }}
      explain={<p>·Explanation two</p>}
      question={question("two")}
      deeper={{ title: "·Deeper two", body: <p>·Deep text two</p> }}
    />
    <Segment
      id="three"
      title="·Segment three"
      minutes={3}
      guess={{
        ask: "·Where?",
        slider: { min: 0, max: 10, start: 5, show: (n) => `·${n}` },
        right: (n) => n === 5,
        answer: "·5",
      }}
      attempt={{ do: <Press />, todo: "·Press it once" }}
      explain={<p>·Explanation three</p>}
      question={question("three")}
      deeper={{ title: "·Deeper three", body: <p>·Deep text three</p> }}
    />
  </Lesson>
);
