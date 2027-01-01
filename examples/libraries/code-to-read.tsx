import sql from "shiki/langs/sql.mjs";
import { CodeSteps } from "@/blocks/code-steps.tsx";
import { page } from "./page.tsx";

export default page(
  "Code to read",
  <CodeSteps
    language={sql}
    steps={[
      { code: "select *\nfrom people;", note: <p>Every row is read.</p> },
      {
        code: "select *\nfrom people\nwhere id = 7;",
        note: <p>Only the row that fits is left.</p>,
      },
    ]}
  />,
);
