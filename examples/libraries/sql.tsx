import { CodeRunner } from "@/blocks/code-runner.tsx";
import { sql } from "@/run/sql.ts";
import { page } from "./page.tsx";

export default page(
  "Running SQL",
  <CodeRunner
    label="SQL"
    language={sql}
    setup="create table fruit(name text, price int); insert into fruit values ('fig', 3), ('plum', 5);"
    code="select name, price from fruit where price > 4;"
  />,
);
