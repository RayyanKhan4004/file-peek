"use client";

import Link from "next/link";
import Image from "next/image";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeftIcon } from "@phosphor-icons/react/ArrowLeft";
import { ArrowRightIcon } from "@phosphor-icons/react/ArrowRight";
import { BookOpenIcon } from "@phosphor-icons/react/BookOpen";
import { CodeIcon } from "@phosphor-icons/react/Code";
import { FileZipIcon } from "@phosphor-icons/react/FileZip";
import { GraduationCapIcon } from "@phosphor-icons/react/GraduationCap";
import { MagnifyingGlassIcon } from "@phosphor-icons/react/MagnifyingGlass";
import { UploadSimpleIcon } from "@phosphor-icons/react/UploadSimple";
import { XIcon } from "@phosphor-icons/react/X";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { SpinnerIcon } from "@/components/ui/spinner-icon";
import { FileTree } from "@/components/file-tree";
import { Markdown, headings } from "@/components/markdown";
import {
  archiveId,
  listArchives,
  readSavedArchive,
  saveArchive,
  type ArchiveEntry,
} from "@/lib/archive-storage";
import { ArchiveExplorer } from "@/components/archive-explorer";
import { indexFile } from "@/lib/index-file";
import { canRead, readArchive, type IndexedEntry } from "@/lib/archive";
import { buildUnits, parseQuiz, type Unit } from "@/lib/curriculum";

import { CsvPreview } from "@/components/csv-preview";
import {
  answerLimit,
  conceptKey,
  countAnsweredQuestions,
  emptyProgress,
  progressFromCsv,
  progressResults,
  progressStorageKey,
  restoreProgress,
  type Progress,
  type Tab,
} from "@/lib/progress";

const ProgressReport = dynamic(
  () =>
    import("@/components/progress-report").then(
      (module) => module.ProgressReport,
    ),
  { ssr: false },
);

export default function Academy({
  startAtHome = false,
}: {
  startAtHome?: boolean;
}) {
  const [showHome, setShowHome] = useState(startAtHome);
  const [listing, setListing] = useState<{
    file: File;
    entries: IndexedEntry[];
  }>();
  const [exploring, setExploring] = useState(true);
  const [units, setUnits] = useState<Unit[]>([]);
  const [search, setSearch] = useState("");
  const [savedProgress, setSavedProgress] = useState(emptyProgress);
  const [archive, setArchive] = useState({
    id: "",
    name: "",
    sources: [] as string[],
  });
  const [savedArchives, setSavedArchives] = useState<ArchiveEntry[]>([]);
  const [restoring, setRestoring] = useState(true);
  const [archiveWarning, setArchiveWarning] = useState("");
  const exportTrigger = useRef<HTMLButtonElement>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [storageWarning, setStorageWarning] = useState("");
  const progressRef = useRef({
    data: emptyProgress,
    storageKey: "",
    dirty: false,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const importing = useRef(false);
  const dragDepth = useRef(0);

  const selected = savedProgress.position?.id ?? "";
  const tab = savedProgress.position?.tab ?? "lesson";
  const { completed } = savedProgress;
  const completedIds = useMemo(() => new Set(completed), [completed]);
  const lessons = useMemo(() => units.filter((item) => item.isLesson), [units]);
  const results = useMemo(
    () => (reportOpen ? progressResults(lessons, savedProgress) : []),
    [lessons, reportOpen, savedProgress],
  );
  const currentIndex = units.findIndex((unit) => unit.id === selected);
  const unit = units[currentIndex];
  const query = search.trim().toLowerCase();
  const files = useMemo(
    () =>
      query
        ? units.filter(
            (item) =>
              item.id.toLowerCase().includes(query) ||
              item.title.toLowerCase().includes(query) ||
              item.concepts.some((concept) =>
                concept.name.toLowerCase().includes(query),
              ),
          )
        : units,
    [units, query],
  );
  const finished = useMemo(() => {
    let count = 0;
    for (const lesson of lessons) if (completedIds.has(lesson.id)) count++;
    return count;
  }, [lessons, completedIds]);
  const progress = lessons.length
    ? Math.round((finished / lessons.length) * 100)
    : 0;
  const { questions, followup } = useMemo(
    () => parseQuiz(unit?.quiz ?? ""),
    [unit?.quiz],
  );
  const contents = useMemo(
    () => (unit && !unit.plainText ? headings(unit.outline) : []),
    [unit],
  );

  const saveProgress = useCallback(() => {
    const record = progressRef.current;
    if (!record.dirty) return;
    try {
      if (!record.storageKey)
        throw new Error("Browser storage is unavailable.");
      localStorage.setItem(record.storageKey, JSON.stringify(record.data));
      record.dirty = false;
      setStorageWarning("");
    } catch {
      setStorageWarning(
        "Progress is only saved for this session. Browser storage is unavailable or full.",
      );
    }
  }, []);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") saveProgress();
    };
    window.addEventListener("blur", saveProgress);
    window.addEventListener("pagehide", saveProgress);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("blur", saveProgress);
      window.removeEventListener("pagehide", saveProgress);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [saveProgress]);

  function updateProgress(update: (previous: Progress) => Progress) {
    const record = progressRef.current;
    record.data = update(record.data);
    record.dirty = true;
    setSavedProgress(record.data);
  }

  function view(id: string, tab: Tab) {
    updateProgress((previous) => ({
      ...previous,
      viewed:
        tab === "lesson" && !previous.viewed.includes(id)
          ? [...previous.viewed, id]
          : previous.viewed,
      position: { id, tab },
    }));
    saveProgress();
  }

  function select(id: string, target: Tab = "lesson") {
    view(id, target);
    setMobileNav(false);
    window.scrollTo({ top: 0 });
  }

  function setTab(tab: Tab) {
    view(selected, tab);
  }

  const loadArchive = useCallback(
    async (
      file: File,
      existingId = "",
      cancelled: () => boolean = () => false,
    ) => {
      const entries = await indexFile(file);
      let id = existingId;
      let warning = "";
      try {
        if (!id) id = await archiveId(file);
      } catch {
        warning =
          "Archive storage requires a secure browser context such as HTTPS or localhost.";
      }

      if (id && !cancelled()) {
        const entry = { id, name: file.name, lastOpened: Date.now() };
        try {
          await saveArchive(entry, file);
          if (!cancelled())
            setSavedArchives((previous) => [
              entry,
              ...previous.filter((item) => item.id !== id),
            ]);
        } catch {
          warning = existingId
            ? "The browser could not update this archive's recent activity."
            : "The browser could not save a copy of this ZIP. It is open for this session.";
        }
      }

      if (cancelled()) return;
      saveProgress();
      progressRef.current = {
        data: emptyProgress,
        storageKey: "",
        dirty: false,
      };
      setListing({ file, entries });
      setExploring(true);
      setUnits([]);
      setArchive({ id, name: file.name, sources: [] });
      setShowHome(false);
      setArchiveWarning(warning);
      setStorageWarning("");
      setReportOpen(false);
      window.history.replaceState(
        { ...window.history.state, filePeekArchive: id },
        "",
      );
    },
    [saveProgress],
  );

  async function openReader() {
    if (!listing || importing.current) return;
    if (units.length) {
      setExploring(false);
      return;
    }
    importing.current = true;
    setBusy(true);
    setError("");
    try {
      const documents = await readArchive(listing.file, listing.entries);
      const imported = buildUnits(documents);
      const { progress: baseline, sources } = progressFromCsv(
        documents,
        imported,
      );
      const { id } = archive;
      let restored = baseline;
      let storageKey = "";
      try {
        storageKey = id
          ? "academy-archive-progress:" + id
          : await progressStorageKey(documents);
        const current = storageKey ? localStorage.getItem(storageKey) : null;
        const legacyKey =
          !current && id ? await progressStorageKey(documents) : "";
        const previous =
          current ?? (legacyKey ? localStorage.getItem(legacyKey) : null);
        restored = restoreProgress(previous, baseline, imported);
      } catch {
        // Storage may be unavailable or the saved progress record may be unreadable.
      }

      const first = imported.find((item) => item.isLesson) ?? imported[0];
      const position = restored.position ?? {
        id: first.id,
        tab: "lesson" as const,
      };
      const data = {
        ...restored,
        position,
        viewed:
          position.tab === "lesson" && !restored.viewed.includes(position.id)
            ? [...restored.viewed, position.id]
            : restored.viewed,
      };
      progressRef.current = { data, storageKey, dirty: true };
      setStorageWarning("");

      setReportOpen(false);
      setMobileNav(false);
      setArchive({ ...archive, sources });
      setExploring(false);
      setUnits(imported);
      setShowHome(false);
      window.history.replaceState(
        { ...window.history.state, filePeekArchive: id },
        "",
      );
      setSavedProgress(data);
      setSearch("");
      saveProgress();
      window.scrollTo({ top: 0 });
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Could not open the document reader.",
      );
    } finally {
      importing.current = false;
      setBusy(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    async function restoreArchive() {
      try {
        const entries = await listArchives();
        if (cancelled) return;
        setSavedArchives(entries);
        const rememberedId = window.history.state?.filePeekArchive;
        const entry =
          typeof rememberedId === "string"
            ? entries.find((item) => item.id === rememberedId)
            : startAtHome
              ? undefined
              : entries[0];
        if (entry) {
          const file = await readSavedArchive(entry.id);
          if (!cancelled) await loadArchive(file, entry.id, () => cancelled);
        } else {
          setShowHome(true);
        }
      } catch {
        if (!cancelled)
          setArchiveWarning(
            "The browser could not reopen a saved ZIP. You can still choose a ZIP.",
          );
      } finally {
        if (!cancelled) setRestoring(false);
      }
    }
    void restoreArchive();
    return () => {
      cancelled = true;
    };
  }, [loadArchive, startAtHome]);

  async function openArchive(getFile: () => Promise<File>, id = "") {
    if (restoring || importing.current) return;
    importing.current = true;
    setBusy(true);
    setError("");
    try {
      await loadArchive(await getFile(), id);
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "The ZIP could not be opened.",
      );
    } finally {
      importing.current = false;
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  function importFile(file?: File) {
    if (file) void openArchive(async () => file);
  }

  function switchArchive(id: string) {
    if (!id) return;
    if (id === archive.id) {
      setShowHome(false);
      window.history.replaceState(
        { ...window.history.state, filePeekArchive: id },
        "",
      );
      window.scrollTo({ top: 0 });
    } else {
      void openArchive(() => readSavedArchive(id), id);
    }
  }

  function goHome() {
    saveProgress();
    setReportOpen(false);
    setMobileNav(false);
    setShowHome(true);
    window.history.replaceState(
      { ...window.history.state, filePeekArchive: "" },
      "",
    );
    window.scrollTo({ top: 0 });
  }

  function toggleComplete(id: string) {
    updateProgress((previous) => ({
      ...previous,
      completed: previous.completed.includes(id)
        ? previous.completed.filter((item) => item !== id)
        : [...previous.completed, id],
    }));
    saveProgress();
  }

  function updateAnswer(id: string, index: number, answer: string) {
    updateProgress((previous) => {
      const drafts = { ...previous.drafts };
      const answers = { ...drafts[id] };
      if (answer) answers[index] = answer;
      else delete answers[index];
      if (Object.keys(answers).length) drafts[id] = answers;
      else delete drafts[id];
      return { ...previous, drafts };
    });
  }

  function openDocument(path: string) {
    const direct = units.find((item) => item.id === path);
    if (direct) {
      select(direct.id);
      return true;
    }

    const slash = path.lastIndexOf("/") + 1;
    const folder = path.slice(0, slash);
    const sibling = units.find(
      (item) =>
        item.isLesson &&
        item.id.slice(0, item.id.lastIndexOf("/") + 1) === folder,
    );
    if (!sibling) return false;

    const name = path.slice(slash).toLowerCase();
    if (name === "interview.md" && sibling.interview) {
      select(sibling.id, "interview");
      return true;
    }
    if (
      (name === "quiz.md" && sibling.quiz) ||
      (name === "answer-guide.md" && sibling.answers)
    ) {
      select(sibling.id, "quiz");
      return true;
    }
    return false;
  }

  return (
    <div
      className={dragging ? "academy dragging" : "academy"}
      onDragEnter={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        dragDepth.current++;
        setDragging(true);
      }}
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes("Files")) event.preventDefault();
      }}
      onDragLeave={() => {
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (!dragDepth.current) setDragging(false);
      }}
      onDrop={(event) => {
        if (!event.dataTransfer.files.length) return;
        event.preventDefault();
        dragDepth.current = 0;
        setDragging(false);
        if (event.dataTransfer.files.length > 1) {
          setError("Drop one ZIP file at a time.");
          return;
        }
        void importFile(event.dataTransfer.files[0]);
      }}
    >
      <input
        ref={input}
        type="file"
        accept=".zip,application/zip"
        hidden
        onChange={(event) => void importFile(event.target.files?.[0])}
      />
      <header className="viewer-header">
        <div className="viewer-home-nav">
          {!showHome && listing && (
            <button
              type="button"
              className="icon-btn"
              onClick={goHome}
              disabled={busy}
              aria-label="Back to saved archives"
            >
              <ArrowLeftIcon size={21} />
            </button>
          )}
          <button
            type="button"
            className="brand viewer-brand-button"
            onClick={goHome}
            disabled={busy}
          >
            <Image
              className="brand-mark"
              src="/file-peek-icon.png"
              width={44}
              height={44}
              alt=""
            />
            File Peek
          </button>
        </div>
        {!showHome && listing && (
          <div className="progress-actions">
            <Button
              variant="secondary"
              disabled={busy || (exploring && !listing.entries.some(canRead))}
              onClick={() =>
                exploring ? void openReader() : setExploring(true)
              }
            >
              {exploring ? "Document reader" : "All files"}
            </Button>
            <Button
              variant="secondary"
              disabled={busy || exploring || lessons.length === 0}
              onClick={(event) => {
                exportTrigger.current = event.currentTarget;
                saveProgress();
                setReportOpen(true);
              }}
            >
              Export progress
            </Button>
            <Button
              variant="secondary"
              disabled={busy}
              icon={<UploadSimpleIcon size={17} />}
              onClick={() => input.current?.click()}
            >
              Open ZIP
            </Button>
          </div>
        )}
      </header>

      {restoring ? (
        <main className="upload-page" role="status">
          <SpinnerIcon size={32} /> Loading saved archives
        </main>
      ) : !showHome && exploring && listing ? (
        <>
          <ArchiveExplorer key={archive.id || archive.name} {...listing} />
          {archiveWarning && <p role="status">{archiveWarning}</p>}
        </>
      ) : showHome || !unit ? (
        <main className="upload-page">
          <section className="upload-card">
            <div className="upload-mark">
              <FileZipIcon size={30} />
            </div>
            <h1>Open a ZIP archive</h1>
            <p>
              Drop a ZIP here to browse folders and preview Markdown, text, and
              CSV files.
            </p>
            <Button
              disabled={busy}
              icon={<UploadSimpleIcon size={18} />}
              onClick={() => input.current?.click()}
            >
              Add ZIP
            </Button>
            <p className="muted">
              ZIPs and progress are saved in your browser.
            </p>
            {archiveWarning && <p role="status">{archiveWarning}</p>}
          </section>
          <section className="zip-rules" aria-labelledby="saved-archives-title">
            <h2 id="saved-archives-title">Saved archives</h2>
            {savedArchives.length > 0 ? (
              <ul className="archive-library-list">
                {savedArchives.map((entry) => (
                  <li key={entry.id}>
                    <button
                      type="button"
                      className="archive-library-entry"
                      disabled={busy}
                      onClick={() => switchArchive(entry.id)}
                    >
                      <FileZipIcon size={20} />
                      <span>
                        <strong>{entry.name}</strong>
                        <small>{entry.id.slice(0, 8)}</small>
                      </span>
                      <ArrowRightIcon size={18} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">Your saved ZIPs will appear here.</p>
            )}
            {unit &&
              !savedArchives.some((entry) => entry.id === archive.id) && (
                <Button variant="secondary" onClick={() => setShowHome(false)}>
                  Resume {archive.name}
                </Button>
              )}
          </section>
          <section className="zip-rules">
            <h2>Prepare your ZIP</h2>
            <p>
              Open a ZIP to browse its entries. The document reader supports
              unencrypted Markdown, TXT and CSV. Ordinary folders appear in the
              file tree. A folder with <code>outline.md</code> can also group a
              lesson, quiz, and answer guide.
            </p>
            <Link href="/zip-rules/">How to use File Peek and ZIP rules</Link>
          </section>
        </main>
      ) : (
        <div className="viewer-shell">
          <aside
            className={
              mobileNav
                ? "viewer-sidebar viewer-sidebar-open"
                : "viewer-sidebar"
            }
          >
            <button
              className="icon-btn close-viewer-menu"
              onClick={() => setMobileNav(false)}
              aria-label="Close contents"
            >
              <XIcon size={20} />
            </button>
            <h2>{archive.name}</h2>
            {archive.id && (
              <p className="muted" title={archive.id}>
                Archive ID ({archive.id.slice(0, 12)})
              </p>
            )}
            {savedArchives.length > 0 && (
              <label className="saved-archives">
                Saved archives
                <select
                  value={
                    savedArchives.some((entry) => entry.id === archive.id)
                      ? archive.id
                      : ""
                  }
                  disabled={busy}
                  onChange={(event) => switchArchive(event.target.value)}
                >
                  <option value="" disabled>
                    Choose a saved archive
                  </option>
                  {savedArchives.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.name} ({entry.id.slice(0, 8)})
                    </option>
                  ))}
                </select>
              </label>
            )}
            {archive.sources.length > 0 && (
              <p className="muted">
                Progress from {archive.sources.join(", ")}
              </p>
            )}
            <label className="viewer-search">
              <MagnifyingGlassIcon size={17} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search files and topics"
                aria-label="Search files and topics"
              />
            </label>
            {lessons.length > 0 && (
              <div className="viewer-progress">
                <span>
                  {finished} of {lessons.length} lessons complete
                </span>
                <ProgressBar value={progress} label="Lesson progress" />
              </div>
            )}
            <FileTree
              files={files}
              selected={selected}
              completed={completedIds}
              searching={Boolean(query)}
              onSelect={select}
            />
          </aside>

          <main className="viewer-reader" key={unit.id} inert={busy}>
            {archiveWarning && <p role="status">{archiveWarning}</p>}
            {storageWarning && <p role="status">{storageWarning}</p>}
            <Button
              className="open-viewer-menu"
              variant="secondary"
              onClick={() => setMobileNav(true)}
            >
              Browse files
            </Button>
            <p className="file-path">{unit.id}</p>
            <h1>{unit.title}</h1>
            {(unit.quiz || unit.interview || unit.answers) && (
              <div className="tab-bar" aria-label="Lesson views">
                <Button
                  type="button"
                  variant="secondary"
                  aria-pressed={tab === "lesson"}
                  className={tab === "lesson" ? "selected" : ""}
                  onClick={() => setTab("lesson")}
                >
                  <BookOpenIcon size={17} /> Lesson
                </Button>
                {(unit.quiz || unit.answers) && (
                  <Button
                    type="button"
                    variant="secondary"
                    aria-pressed={tab === "quiz"}
                    className={tab === "quiz" ? "selected" : ""}
                    onClick={() => setTab("quiz")}
                  >
                    <GraduationCapIcon size={18} /> Quiz
                  </Button>
                )}
                {unit.interview && (
                  <Button
                    type="button"
                    variant="secondary"
                    aria-pressed={tab === "interview"}
                    className={tab === "interview" ? "selected" : ""}
                    onClick={() => setTab("interview")}
                  >
                    <CodeIcon size={17} /> Interview prep
                  </Button>
                )}
              </div>
            )}

            {tab === "lesson" && (
              <>
                {contents.length > 0 && (
                  <details className="page-contents">
                    <summary>On this page</summary>
                    <ul>
                      {contents.map((heading) => (
                        <li key={heading.id}>
                          <a href={"#" + heading.id}>{heading.title}</a>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
                {/\.csv$/i.test(unit.id) ? (
                  <CsvPreview text={unit.outline} />
                ) : unit.plainText ? (
                  <pre className="text-preview">
                    {unit.outline || "This file is empty."}
                  </pre>
                ) : (
                  <Markdown
                    conceptStatus={(id) =>
                      unit.concepts.some((concept) => concept.id === id)
                        ? completedIds.has(conceptKey(unit, id))
                        : undefined
                    }
                    text={unit.outline || "This file is empty."}
                    path={unit.id}
                    openDocument={openDocument}
                  />
                )}
                {unit.concepts.length > 0 && (
                  <section className="concept-checklist">
                    <h2>Lesson checklist</h2>
                    {unit.concepts.map((concept) => {
                      const key = conceptKey(unit, concept.id);
                      return (
                        <label key={key}>
                          <input
                            type="checkbox"
                            checked={completedIds.has(key)}
                            onChange={() => toggleComplete(key)}
                          />
                          {concept.name}
                        </label>
                      );
                    })}
                  </section>
                )}
              </>
            )}

            {tab === "quiz" && (
              <>
                {questions.length > 0 && (
                  <p className="muted" role="status">
                    {unit.isLesson
                      ? countAnsweredQuestions(
                          savedProgress.drafts[unit.id],
                          unit.quizQuestionCount,
                        )
                      : 0}{" "}
                    of {questions.length} answered
                  </p>
                )}
                {questions.length ? (
                  <ol className="quiz-questions">
                    {questions.map((question, index) => (
                      <li key={index}>
                        <div id={"question-" + index}>
                          <Markdown
                            text={question}
                            path={unit.id}
                            openDocument={openDocument}
                          />
                        </div>
                        <textarea
                          aria-labelledby={"question-" + index}
                          rows={3}
                          maxLength={answerLimit}
                          value={savedProgress.drafts[unit.id]?.[index] ?? ""}
                          onBlur={saveProgress}
                          onChange={(event) =>
                            updateAnswer(unit.id, index, event.target.value)
                          }
                        />
                      </li>
                    ))}
                  </ol>
                ) : (
                  unit.quiz && (
                    <Markdown
                      text={unit.quiz}
                      path={unit.id}
                      openDocument={openDocument}
                    />
                  )
                )}
                {followup && (
                  <Markdown
                    text={followup}
                    path={unit.id}
                    openDocument={openDocument}
                  />
                )}
                {unit.answers && (
                  <details className="answer-guide">
                    <summary>Show answer guide</summary>
                    <Markdown
                      text={unit.answers}
                      path={unit.id}
                      openDocument={openDocument}
                    />
                  </details>
                )}
              </>
            )}

            {tab === "interview" && (
              <Markdown
                text={unit.interview}
                path={unit.id}
                openDocument={openDocument}
              />
            )}

            <div className="viewer-pagination">
              <Button
                variant="secondary"
                disabled={currentIndex === 0}
                icon={<ArrowLeftIcon size={16} />}
                onClick={() => select(units[currentIndex - 1].id)}
              >
                Previous
              </Button>
              {unit.isLesson && (
                <Button
                  variant={completedIds.has(unit.id) ? "soft" : "primary"}
                  aria-pressed={completedIds.has(unit.id)}
                  onClick={() => toggleComplete(unit.id)}
                >
                  {completedIds.has(unit.id) ? "Completed" : "Mark complete"}
                </Button>
              )}
              <Button
                variant="secondary"
                disabled={currentIndex === units.length - 1}
                icon={<ArrowRightIcon size={16} />}
                onClick={() => select(units[currentIndex + 1].id)}
              >
                Next
              </Button>
            </div>
          </main>
        </div>
      )}

      {reportOpen && (
        <ProgressReport
          archive={archive.name}
          results={results}
          onClose={() => {
            setReportOpen(false);
            requestAnimationFrame(() => exportTrigger.current?.focus());
          }}
        />
      )}
      {dragging && (
        <div className="drop-overlay" aria-hidden="true">
          <div className="drop-card">
            <FileZipIcon size={32} />
            Drop one ZIP to open it
          </div>
        </div>
      )}
      {busy && (
        <div className="viewer-status" role="status">
          <SpinnerIcon size={32} /> Reading ZIP
        </div>
      )}
      {error && (
        <div className="toast" role="alert">
          <span>{error}</span>
          <button onClick={() => setError("")} aria-label="Dismiss error">
            <XIcon size={18} />
          </button>
        </div>
      )}
    </div>
  );
}
