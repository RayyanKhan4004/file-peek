import type { ArchiveDocument } from "./archive";
import { parseCsv, writeCsv } from "./csv";
import type { Unit } from "./curriculum";

export type Tab = "lesson" | "quiz" | "interview";
export type ReadingPosition = { id: string; tab: Tab };
export type Progress = {
  completed: string[];
  viewed: string[];
  quizCompleted: string[];
  drafts: Record<string, Record<number, string>>;
  position: ReadingPosition | null;
};

export const answerLimit = 2000;
export const emptyProgress: Progress = {
  completed: [],
  viewed: [],
  quizCompleted: [],
  drafts: {},
  position: null,
};

export function conceptKey(unit: Unit, id: string) {
  return JSON.stringify([unit.id, id]);
}

function status(value = "") {
  return value.trim().toLowerCase();
}

function completedStatus(value?: string) {
  return ["complete", "completed", "done", "mastered"].includes(status(value));
}

export function progressFromCsv(documents: ArchiveDocument[], units: Unit[]) {
  const completed = new Set<string>();
  const viewed = new Set<string>();
  const quizCompleted = new Set<string>();
  const lessons = new Map(
    units.filter((unit) => unit.isLesson).map((unit) => [unit.id, unit]),
  );
  const concepts = new Map(
    Array.from(lessons.values()).flatMap((unit) =>
      unit.concepts.map(
        (concept) =>
          [concept.id.toLowerCase(), conceptKey(unit, concept.id)] as const,
      ),
    ),
  );
  const sources: string[] = [];

  for (const { path, text } of documents) {
    if (!/\.csv$/i.test(path)) continue;
    let rows: string[][];
    try {
      rows = parseCsv(text);
    } catch {
      continue;
    }
    const [header = [], ...records] = rows;
    const column = (name: string) =>
      header.findIndex((value) => status(value) === name);
    const id = column("id");
    const conceptStatus = column("status");
    const lessonPath = column("lessonpath");
    const read = column("readstatus");
    const quiz = column("quizstatus");
    const hasConcepts = id >= 0 && conceptStatus >= 0;
    const hasLessons = lessonPath >= 0 && (read >= 0 || quiz >= 0);
    if (!hasConcepts && !hasLessons) continue;

    sources.push(path.split("/").pop()!);
    for (const row of records) {
      if (hasConcepts && completedStatus(row[conceptStatus])) {
        const key = concepts.get(status(row[id]));
        if (key) completed.add(key);
      }
      if (hasLessons) {
        const key = row[lessonPath]?.trim().replace(/^\.\//, "");
        if (!key || !lessons.has(key)) continue;
        if (
          ["viewed", "in progress", "read"].includes(status(row[read])) ||
          completedStatus(row[read])
        ) {
          viewed.add(key);
        }
        if (status(row[read]) === "read" || completedStatus(row[read]))
          completed.add(key);
        if (completedStatus(row[quiz])) quizCompleted.add(key);
      }
    }
  }

  return {
    sources,
    progress: {
      ...emptyProgress,
      completed: [...completed],
      viewed: [...viewed],
      quizCompleted: [...quizCompleted],
    },
  };
}

export async function progressStorageKey(documents: ArchiveDocument[]) {
  if (!globalThis.crypto?.subtle) return "";
  const data = new TextEncoder().encode(JSON.stringify(documents));
  const digest = await crypto.subtle.digest("SHA-256", data);
  const hash = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return "academy-progress:" + hash;
}

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function strings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item) => typeof item === "string")
    : [];
}

export function restoreProgress(
  raw: string | null,
  baseline: Progress,
  units: Unit[],
): Progress {
  if (!raw) return baseline;
  const value: unknown = JSON.parse(raw);
  if (Array.isArray(value)) {
    return {
      ...baseline,
      completed: [...new Set([...baseline.completed, ...strings(value)])],
    };
  }

  const saved = object(value);
  const last = object(saved.position);
  const unit = units.find((item) => item.id === last.id);
  const tab =
    last.tab === "quiz" && (unit?.quiz || unit?.answers)
      ? "quiz"
      : last.tab === "interview" && unit?.interview
        ? "interview"
        : "lesson";
  const drafts = object(saved.drafts);

  return {
    completed: strings(saved.completed),
    viewed: strings(saved.viewed),
    quizCompleted: strings(saved.quizCompleted),
    drafts: Object.fromEntries(
      units
        .filter((item) => item.quiz)
        .flatMap((item) => {
          const answers = Object.entries(object(drafts[item.id])).filter(
            (entry): entry is [string, string] => {
              const [index, answer] = entry;
              return (
                /^\d+$/.test(index) &&
                typeof answer === "string" &&
                answer.length <= answerLimit
              );
            },
          );
          return answers.length ? [[item.id, Object.fromEntries(answers)]] : [];
        }),
    ),
    position: unit ? { id: unit.id, tab } : null,
  };
}

export function countAnsweredQuestions(
  answers: Progress["drafts"][string] | undefined,
  questions: number,
) {
  let answered = 0;
  for (const [index, answer] of Object.entries(answers ?? {})) {
    if (Number(index) < questions && answer.trim()) answered++;
  }
  return answered;
}

export function progressResults(units: Unit[], progress: Progress) {
  const completed = new Set(progress.completed);
  const viewed = new Set(progress.viewed);
  const importedQuizzes = new Set(progress.quizCompleted);
  return units
    .filter((unit) => unit.isLesson)
    .map((unit) => {
      const questions = unit.quizQuestionCount;
      const answered = countAnsweredQuestions(
        progress.drafts[unit.id],
        questions,
      );
      const quizStatus =
        importedQuizzes.has(unit.id) ||
        (questions > 0 && answered === questions)
          ? "Completed"
          : answered
            ? "In progress"
            : questions
              ? "Not started"
              : "No numbered quiz";
      return {
        path: unit.id,
        title: unit.title,
        readStatus: completed.has(unit.id)
          ? "Completed"
          : viewed.has(unit.id)
            ? "Viewed"
            : "Not started",
        quizStatus,
        answered,
        questions,
        conceptsCompleted: unit.concepts.filter((concept) =>
          completed.has(conceptKey(unit, concept.id)),
        ).length,
        concepts: unit.concepts.length,
      };
    });
}

export type ProgressResult = ReturnType<typeof progressResults>[number];

export function resultsCsv(results: ProgressResult[]) {
  return writeCsv([
    [
      "LessonPath",
      "Lesson",
      "ReadStatus",
      "QuizStatus",
      "Answered",
      "Questions",
      "ConceptsCompleted",
      "Concepts",
    ],
    ...results.map((row) => [
      "./" + row.path,
      /^[\s]*[=+\-@]/.test(row.title) ? "'" + row.title : row.title,
      row.readStatus,
      row.quizStatus,
      String(row.answered),
      String(row.questions),
      String(row.conceptsCompleted),
      String(row.concepts),
    ]),
  ]);
}
