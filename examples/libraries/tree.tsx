import { Tree } from "@/blocks/tree.tsx";
import { page } from "./page.tsx";

const root = {
  name: "Animals",
  branches: [
    { name: "Mammals", branches: [{ name: "Whale" }, { name: "Bat" }] },
    { name: "Birds", branches: [{ name: "Penguin" }, { name: "Owl" }] },
  ],
};

export default page("Tree", <Tree label="Some animals" root={root} />);
