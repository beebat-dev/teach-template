import { type ReactNode, useEffect, useState } from "react";
import { IconPlayerPauseFilled, IconPlayerPlayFilled } from "@tabler/icons-react";
import { useReducedMotion } from "motion/react";
import { useLabel } from "@/lesson/context.tsx";
import { Button } from "@/ui/button.tsx";
import { Slider } from "@/ui/slider.tsx";

/** Sixty for each second. */
export const RATE = 60;

type PlayerProps<Frame> = {
  /** Everything that happens, worked out before, such as the result of `record`. */
  frames: Frame[];
  children: (frame: Frame) => ReactNode;
  /** Called when the person has seen the last frame, for example to finish the try. */
  onEnd?: () => void;
};

/** Something that happens over time. The person plays it, stops it and goes to any moment. */
export function Player<Frame>({ frames, children, onEnd }: PlayerProps<Frame>) {
  const text = useLabel();
  const still = useReducedMotion();
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const last = frames.length - 1;

  const go = (place: number) => {
    setAt(place);
    if (place === last) onEnd?.();
  };
  useEffect(() => {
    if (!playing) return;
    const begun = performance.now() - (at / RATE) * 1000;
    const request = requestAnimationFrame((now) => {
      const next = Math.min(last, Math.max(at, Math.round(((now - begun) / 1000) * RATE)));
      if (next === last) setPlaying(false);
      go(next === at ? Math.min(last, at + 1) : next);
    });
    return () => cancelAnimationFrame(request);
  });

  const press = () => {
    if (still) return go(last);
    if (!playing && at === last) setAt(0);
    setPlaying(!playing);
  };
  return (
    <div className="grid gap-3">
      {children(frames[at]!)}
      <div className="flex items-center gap-4">
        <Button variant="outline" size="sm" onClick={press}>
          {playing ? <IconPlayerPauseFilled aria-hidden /> : <IconPlayerPlayFilled aria-hidden />}
          {text(playing ? "pause" : "play")}
        </Button>
        <Slider
          aria-label={text("moment")}
          min={0}
          max={last}
          step={1}
          value={at}
          text={(frame) => `${(frame / RATE).toFixed(1)} s`}
          onValueChange={(place) => {
            setPlaying(false);
            go(place);
          }}
        />
      </div>
    </div>
  );
}
