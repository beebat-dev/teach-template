import { createRoot } from "react-dom/client";
import data from "lesson-data";
import lesson from "lesson-source";
import "./theme.css";
import { LessonPage } from "./lesson/page.tsx";

createRoot(document.getElementById("root")!).render(<LessonPage data={data}>{lesson}</LessonPage>);
