import { loadMicroPython } from "@micropython/micropython-webassembly-pyscript/micropython.mjs";
import wasm from "@micropython/micropython-webassembly-pyscript/micropython.wasm";
import { MOST_LINES } from "./protocol.ts";
import { serve } from "./worker.ts";

serve(async () => {
  let lines: string[] = [];
  const url = URL.createObjectURL(new Blob([wasm], { type: "application/wasm" }));
  const python = await loadMicroPython({
    url,
    stdout: (line: string) => {
      if (lines.length < MOST_LINES) lines.push(line);
    },
  });
  URL.revokeObjectURL(url);
  return (code) => {
    lines = [];
    python.runPython(code);
    return { lines };
  };
});
