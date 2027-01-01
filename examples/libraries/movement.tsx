import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Button } from "@/ui/button.tsx";
import { page } from "./page.tsx";

/** The boxes change their places, because the lesson is about the exchange. */
function Swap() {
  const [order, setOrder] = useState(["a", "b", "c"]);
  const still = useReducedMotion();
  return (
    <>
      <ol className="flex gap-3">
        {order.map((name) => (
          <motion.li
            key={name}
            layout
            transition={{ duration: still ? 0 : 0.4 }}
            className="grid size-14 place-items-center rounded-xl border-2 border-border text-xl font-bold"
          >
            {name}
          </motion.li>
        ))}
      </ol>
      <p>{order.join(", ")}</p>
      <Button variant="outline" onClick={() => setOrder([order[1]!, order[0]!, ...order.slice(2)])}>
        Swap
      </Button>
    </>
  );
}

export default page("Movement", <Swap />);
