import type { ArchiveDocument } from "./archive";

export type Unit = {
  id: string;
  title: string;
  outline: string;
  quiz: string;
  quizQuestionCount: number;
  answers: string;
  interview: string;
  concepts: { id: string; name: string }[];
  plainText: boolean;
  isLesson: boolean;
};

const nice = (name: string) => name.replace(/^\d+-/, "").replaceAll("-", " ");
const lessonFiles = /^(outline|quiz|answer-guide|interview)\.md$/i;

export function parseQuiz(text: string) {
  const firstQuestion = text.search(/^\d+\.\s+\S/m);
  if (firstQuestion === -1) return { questions: [], followup: "" };
  const numberedSection = text.slice(firstQuestion);
  const tail = numberedSection.search(/^#{1,6}\s/m);
  const prompts = tail < 0 ? numberedSection : numberedSection.slice(0, tail);
  const questions = [
    ...prompts.matchAll(/^\d+\.\s+(.+(?:\n[ \t]+\S[^\n]*)*)/gm),
  ].map((match) => match[1].replace(/\s*\n\s*/g, " ").trim());
  return { questions, followup: tail < 0 ? "" : numberedSection.slice(tail) };
}

export function buildUnits(documents: ArchiveDocument[]): Unit[] {
  const firstFolder = documents[0]?.path.split("/")[0];
  const wrapped = documents.every(({ path }) =>
    path.startsWith(firstFolder + "/"),
  );
  const entries = documents.map(({ path, text }) => ({
    path: wrapped ? path.slice(firstFolder.length + 1) : path,
    text,
  }));
  const folders = new Map<string, Map<string, string>>();

  for (const { path, text } of entries) {
    const name = path.split("/").pop()!;
    if (!lessonFiles.test(name)) continue;
    const folder = path.slice(0, path.length - name.length);
    const files = folders.get(folder) ?? new Map<string, string>();
    const key = name.toLowerCase();
    if (files.has(key))
      throw new Error("A lesson folder has duplicate lesson filenames.");
    files.set(key, text);
    folders.set(folder, files);
  }

  const units: Unit[] = [];
  for (const { path, text } of entries) {
    const parts = path.split("/");
    const name = parts.pop()!;
    const folder = path.slice(0, path.length - name.length);
    const files = folders.get(folder);
    const isLesson = files?.has("outline.md") && lessonFiles.test(name);
    if (isLesson && name.toLowerCase() !== "outline.md") continue;
    const concepts = isLesson
      ? [...text.matchAll(/^- \[ \] ([A-Za-z\d][A-Za-z\d-]*): (.+)$/gm)].map(
          (match) => ({ id: match[1], name: match[2] }),
        )
      : [];
    const plainText = /\.(txt|csv)$/i.test(name);

    const quiz = isLesson ? (files!.get("quiz.md") ?? "") : "";
    units.push({
      id: path,
      title:
        (!plainText && text.match(/^#\s+(.+)$/m)?.[1]) ||
        nice((isLesson && parts.at(-1)) || name),
      outline: text,
      quiz,
      quizQuestionCount: parseQuiz(quiz).questions.length,
      answers: isLesson ? (files!.get("answer-guide.md") ?? "") : "",
      interview: isLesson ? (files!.get("interview.md") ?? "") : "",
      concepts: [
        ...new Map(concepts.map((concept) => [concept.id, concept])).values(),
      ],
      plainText,
      isLesson: Boolean(isLesson),
    });
  }

  return units.sort((a, b) =>
    a.id.localeCompare(b.id, undefined, { numeric: true }),
  );
}
