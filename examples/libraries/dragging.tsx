import { useState } from "react";
import { OrderList } from "@/blocks/order-list.tsx";
import { page } from "./page.tsx";

function Life() {
  const [items, setItems] = useState(["Egg", "Caterpillar", "Butterfly"]);
  return (
    <>
      <OrderList label="From first to last" items={items} onOrder={setItems} />
      <p>{items.join(", ")}</p>
    </>
  );
}

export default page("Putting in order", <Life />);
