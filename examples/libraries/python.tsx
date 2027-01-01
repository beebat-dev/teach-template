import { CodeRunner } from "@/blocks/code-runner.tsx";
import { python } from "@/run/python.ts";
import { page } from "./page.tsx";

export default page(
  "Running Python",
  <CodeRunner
    label="Python"
    language={python}
    setup="prices = [3, 5, 8]"
    code={"print(sum(prices))"}
  />,
);
