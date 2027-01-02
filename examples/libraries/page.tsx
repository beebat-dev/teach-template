import type { ReactNode } from "react";
import { Lesson, Segment, useAttempt } from "@/lesson/index.ts";
import { Button } from "@/ui/button.tsx";

function Done() {
  const { finish } = useAttempt();
  return (
    <Button variant="outline" onClick={finish}>
      I have tried it
    </Button>
  );
}

/**
 * A whole lesson around one part, as small as the types allow. The part is what the person tries,
 * or the explanation when it only explains.
 */
export const page = (title: string, part: ReactNode, place: "try" | "explanation" = "try") => (
  <Lesson
    intro="One part that a lesson can use."
    open="Where would this part help you to explain something?"
    points={["It shows something that words alone do not show."]}
    sandbox={<p>Go back and try the part again.</p>}
    next={[{ question: "Which part comes next?" }, { question: "Which parts go together?" }]}
    sources={[]}
    endMinutes={1}
  >
    {[
      <Segment
        key="part"
        id="part"
        title={title}
        minutes={1}
        guess={{ ask: "Can you use this part?", options: ["Yes", "No"], right: "Yes" }}
        attempt={{
          do: (
            <>
              {place === "try" && (
                <div data-testid="part" className="grid gap-4">
                  {part}
                </div>
              )}
              <Done />
            </>
          ),
          todo: "Try the part first",
        }}
        explain={
          place === "explanation" ? part : <p>The page holds everything that the part needs.</p>
        }
        question={{
          ask: "What does this part load from the network?",
          options: ["Nothing", "A font", "A script", "A picture"],
          right: "Nothing",
          why: "Everything is in this one file.",
          smaller: {
            ask: "How many files does this lesson have?",
            options: ["One", "Two"],
            right: "One",
            leads: "So nothing is left to load.",
          },
          hint: "Count the files.",
          worked: "There is one file, and it was loaded already.",
        }}
        deeper={{ title: "More", body: <p>Look at the source of this page.</p> }}
      />,
    ]}
  </Lesson>
);
