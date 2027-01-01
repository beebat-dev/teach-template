import "katex/dist/katex.min.css";
import katex from "katex";

/** A formula in LaTeX. With `display` it stands on a line of its own. */
export function Tex({ children, display = false }: { children: string; display?: boolean }) {
  const html = katex.renderToString(children, { displayMode: display, output: "htmlAndMathml" });
  const Tag = display ? "div" : "span";
  return (
    <Tag
      className={display ? "overflow-x-auto overflow-y-hidden py-1" : undefined}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
