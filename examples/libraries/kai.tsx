import { kai } from "@/fonts/kai.ts";
import { page } from "./page.tsx";

export default page(
  "Classical Chinese",
  <>
    <p lang="zh" className="font-kai text-3xl">
      {kai`国破山河在，城春草木深。`}
    </p>
    <p lang="zh">杜甫</p>
  </>,
);
