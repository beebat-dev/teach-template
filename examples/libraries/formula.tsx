import { useState } from "react";
import { equals } from "@/blocks/equals.ts";
import { page } from "./page.tsx";

const check = equals("x^2 + 2x + 1");

function Expand() {
  const [answer, setAnswer] = useState("(x+1)²");
  return (
    <>
      <label className="grid gap-2">
        Another way to write x² + 2x + 1
        <input
          value={answer}
          onChange={(event) => setAnswer(event.target.value)}
          className="min-h-12 rounded-2xl border-2 border-border bg-card px-4"
        />
      </label>
      <p>{check(answer) ? "Equal" : "Not equal"}</p>
    </>
  );
}

export default page("Checking a formula", <Expand />);
