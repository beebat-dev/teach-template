import { parse } from "mathjs/number";

const FUNCTIONS = new Set(
  "sin cos tan asin acos atan sinh cosh tanh sqrt cbrt abs exp log log10 log2 floor ceil round sign min max".split(
    " ",
  ),
);
const CONSTANTS = new Set(["pi", "e"]);
const RAISED = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const SAME: [RegExp, string][] = [
  [/（/g, "("],
  [/）/g, ")"],
  [/，/g, ","],
  [/\*\*/g, "^"],
  [/[×·⋅∙＊]/g, "*"],
  [/[÷∕／]/g, "/"],
  [/[−–－]/g, "-"],
  [/＋/g, "+"],
  [/π/g, " pi "],
  [/√\s*(?=\()/g, " sqrt"],
  [/√\s*([\p{L}\d.]+)/gu, " sqrt($1)"],
];

const plain = (text: string) =>
  SAME.reduce(
    (form, [from, to]) => form.replace(from, to),
    text.replace(
      /(⁻?)([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g,
      (_, minus: string, digits: string) =>
        `^(${minus && "-"}${[...digits].map((digit) => RAISED.indexOf(digit)).join("")})`,
    ),
  );

const wordsOf = (form: string) =>
  [...form.matchAll(/\p{L}[\p{L}\d_]*/gu)]
    .map(([word]) => word)
    .filter((word) => !FUNCTIONS.has(word) && !CONSTANTS.has(word));

/** Reads `ab` as a times b and `x(` as x times, as people write them. */
const spelledOut = (form: string, names: Set<string>) =>
  form.replace(/(\p{L}[\p{L}\d_]*)(\s*\()?/gu, (_, word: string, bracket = "") => {
    if (word === "ln") return `log${bracket}`;
    if (FUNCTIONS.has(word)) return word + bracket;
    const apart = !names.has(word) && [...word].every((letter) => names.has(letter));
    return ` ${apart ? [...word].join("*") : word}${bracket && ` * ${bracket}`}`;
  });

/** Values with no pattern, near zero and far from it, so that no two formulas meet at all of them. */
const samples = (names: string[], positive: boolean) =>
  Array.from({ length: 60 }, (_, turn) => {
    const reach = [1, 4, 25][turn % 3]!;
    return Object.fromEntries(
      names.map((name, place) => {
        const share = ((turn + 1) * (Math.SQRT2 + place * 0.3178) + place * 0.7321) % 1;
        return [name, positive ? share * reach : (share * 2 - 1) * reach];
      }),
    );
  });

type Options = {
  /** For quantities such as a length: compares only where every letter stands for more than zero. */
  positive?: boolean;
};

/**
 * Returns a check for a typed answer that accepts each form of the formula, such as (x+1)² for
 * x^2+2x+1. It knows ² and √, and takes `log` and `ln` for the natural logarithm.
 */
export function equals(expected: string, { positive = false }: Options = {}) {
  const names = new Set(wordsOf(plain(expected)).filter((word) => word !== "ln"));
  const compile = (text: string) => parse(spelledOut(plain(text), names)).compile();
  const right = compile(expected);
  const points = samples([...names], positive);
  return (answer: string) => {
    if (!answer.trim()) return false;
    try {
      const given = compile(answer);
      let met = 0;
      for (const point of points) {
        const [want, got] = [right, given].map((formula) => Number(formula.evaluate({ ...point })));
        if (!Number.isFinite(want) && !Number.isFinite(got)) continue;
        const near = 1e-9 * (1 + Math.abs(want!));
        if (!(Math.abs(want! - got!) <= near) || near === Infinity) return false;
        met++;
      }
      return met > 2;
    } catch {
      return false;
    }
  };
}
