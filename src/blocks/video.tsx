import { type SyntheticEvent, useRef } from "react";
import { FullScreen } from "./full-screen.tsx";

type VideoProps = {
  title: string;
  author: string;
  /** The excerpt, in seconds of the whole video. */
  from: number;
  to: number;
  /** The address that the import of a video file gives. */
  file: string;
  /** The address that the import of a WebVTT file gives. Its times are those of the whole video. */
  captions?: string;
  /** Where the file is from. */
  url?: string;
  license?: string;
};

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/** An excerpt of a video that plays in the lesson. */
export function Video({ title, author, from, to, file, captions, url, license }: VideoProps) {
  const ended = useRef(false);
  const start = ({ currentTarget: video }: SyntheticEvent<HTMLVideoElement>) => {
    video.currentTime = from;
  };
  /** Stops once at the end, so that a person who wants to see more can play on. */
  const stop = ({ currentTarget: video }: SyntheticEvent<HTMLVideoElement>) => {
    const past = video.currentTime >= to;
    if (past && !ended.current) video.pause();
    ended.current = past;
  };
  return (
    <FullScreen label={title}>
      <figure className="grid gap-2 full-screen:flex full-screen:h-full full-screen:flex-col full-screen:pt-14">
        {/* oxlint-disable-next-line jsx-a11y/media-has-caption -- Some videos have no speech. */}
        <video
          src={file}
          aria-label={title}
          controls
          controlsList="nofullscreen"
          playsInline
          preload="metadata"
          onLoadedMetadata={start}
          onTimeUpdate={stop}
          className="aspect-video w-full rounded-2xl bg-black outline-none focus-visible:ring-3 focus-visible:ring-ring full-screen:aspect-auto full-screen:min-h-0 full-screen:flex-1 full-screen:rounded-none"
        >
          {captions && <track kind="captions" src={captions} default />}
        </video>
        <figcaption className="text-sm text-muted-foreground full-screen:px-4 full-screen:pb-2">
          {url ? (
            <a href={url} target="_blank" rel="noreferrer" className="underline underline-offset-4">
              {title}
            </a>
          ) : (
            title
          )}
          {[author, license, `${clock(from)}-${clock(to)}`]
            .filter(Boolean)
            .map((text) => ` · ${text}`)}
        </figcaption>
      </figure>
    </FullScreen>
  );
}
