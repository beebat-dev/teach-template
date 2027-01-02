import { type ComponentRef, type KeyboardEvent, type ReactNode, useRef } from "react";
import { OrbitControls } from "@react-three/drei/core/OrbitControls";
import { Canvas } from "@react-three/fiber";
import { Fallback } from "@/blocks/reads-files.tsx";
import { useLabel } from "@/lesson/context.tsx";

type SceneProps = {
  label: string;
  /** Where the camera stands at first. It looks at the middle. */
  camera?: [x: number, y: number, z: number];
  /** Meshes of React Three Fiber. */
  children: ReactNode;
};

const TURN = Math.PI / 24;
const FROM_ABOVE: NonNullable<SceneProps["camera"]> = [4, 3, 5];

/**
 * Something in three dimensions that the person turns, by dragging or with the arrow keys. Put it
 * into `ReadsFiles` when a mesh has a picture on it.
 */
export const Scene = (props: SceneProps) => (
  <Fallback>
    <Turning {...props} />
  </Fallback>
);

function Turning({ label, camera = FROM_ABOVE, children }: SceneProps) {
  const text = useLabel();
  const orbit = useRef<ComponentRef<typeof OrbitControls>>(null);
  const onKeyDown = (event: KeyboardEvent) => {
    const turns: Record<string, [across: number, up: number]> = {
      ArrowLeft: [-TURN, 0],
      ArrowRight: [TURN, 0],
      ArrowUp: [0, -TURN],
      ArrowDown: [0, TURN],
    };
    const turn = turns[event.key];
    if (!turn || !orbit.current) return;
    event.preventDefault();
    orbit.current.setAzimuthalAngle(orbit.current.getAzimuthalAngle() + turn[0]);
    orbit.current.setPolarAngle(orbit.current.getPolarAngle() + turn[1]);
  };
  return (
    <figure className="grid gap-2">
      <div
        role="group"
        aria-label={label}
        tabIndex={0}
        onKeyDown={onKeyDown}
        className="h-80 cursor-grab overflow-hidden rounded-2xl bg-secondary outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Canvas frameloop="demand" camera={{ position: camera, fov: 40 }}>
          <ambientLight intensity={1.4} />
          <directionalLight position={[5, 8, 4]} intensity={2.2} />
          {children}
          <OrbitControls ref={orbit} enableZoom={false} enablePan={false} enableDamping={false} />
        </Canvas>
      </div>
      <figcaption className="text-sm text-muted-foreground">{text("turnHelp")}</figcaption>
    </figure>
  );
}
