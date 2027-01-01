import { Scene } from "@/blocks/scene.tsx";
import { page } from "./page.tsx";

export default page(
  "Three dimensions",
  <Scene label="A cube">
    <mesh>
      <boxGeometry args={[2, 2, 2]} />
      <meshStandardMaterial color="#1899d6" />
    </mesh>
    <mesh position={[0, 1.4, 0]}>
      <coneGeometry args={[0.9, 0.8, 32]} />
      <meshStandardMaterial color="#dd7900" />
    </mesh>
  </Scene>,
);
