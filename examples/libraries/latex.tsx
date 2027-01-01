import { Tex } from "@/blocks/tex.tsx";
import { page } from "./page.tsx";

export default page(
  "Formulas",
  <>
    <p>
      The area under <Tex>{"y = x^2"}</Tex> from 0 to 1 is a third.
    </p>
    <Tex display>{String.raw`\int_0^1 x^2\,dx = \left[\frac{x^3}{3}\right]_0^1 = \frac{1}{3}`}</Tex>
  </>,
);
