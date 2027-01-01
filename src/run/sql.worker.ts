import init from "sql.js/dist/sql-wasm.js";
import wasmBinary from "sql.js/dist/sql-wasm.wasm";
import { MOST_LINES } from "./protocol.ts";
import { serve } from "./worker.ts";

serve(async () => {
  const sql = await init({ wasmBinary: wasmBinary.buffer });
  const database = new sql.Database();
  return (code) => ({
    tables: database.exec(code).map(({ columns, values }) => ({
      columns,
      rows: values.slice(0, MOST_LINES).map((row) => row.map((value) => String(value ?? "NULL"))),
    })),
  });
});
