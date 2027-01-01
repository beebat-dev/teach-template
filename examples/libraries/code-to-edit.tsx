import { CodeRunner } from "@/blocks/code-runner.tsx";
import { javascript } from "@/run/javascript.ts";
import { page } from "./page.tsx";

export default page(
  "Code to edit",
  <CodeRunner
    label="JavaScript"
    language={javascript}
    setup="const prices = [3, 5, 8];"
    code={"let sum = 0;\nfor (const price of prices) sum += price;\nconsole.log(sum);"}
  />,
);
