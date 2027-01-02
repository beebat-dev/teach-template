import { Video } from "@/blocks/video.tsx";
import captions from "./clip.vtt";
import clip from "./clip.webm";
import { page } from "./page.tsx";

/** One from each source. A lesson has two at most. */
export default page(
  "Video",
  <>
    <Video
      title="A test picture that counts seconds"
      author="teach-template"
      license="MIT"
      from={2}
      to={4}
      file={clip}
      captions={captions}
    />
    <Video
      title="Big Buck Bunny"
      author="Blender Foundation"
      youtube="aqz-KE-bpKQ"
      from={60}
      to={66}
    />
    <Video
      title="大雄兔 (Big Buck Bunny)"
      author="Blender Foundation"
      bilibili="BV1gi4y1V7Xx"
      from={60}
      to={66}
    />
  </>,
);
