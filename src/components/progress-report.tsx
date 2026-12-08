"use client";

import { useEffect, useRef, useState } from "react";
import { resultsCsv, type ProgressResult } from "@/lib/progress";
import { downloadBlob } from "@/lib/download";
import { Button } from "./ui/button";
import { SpinnerIcon } from "./ui/spinner-icon";

export function ProgressReport({
  archive,
  results,
  onClose,
}: {
  archive: string;
  results: ProgressResult[];
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [pdfUrl, setPdfUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = useRef(false);

  useEffect(() => {
    active.current = true;
    dialog.current?.showModal();
    return () => {
      active.current = false;
    };
  }, []);

  useEffect(
    () => () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    },
    [pdfUrl],
  );

  async function previewPdf() {
    setBusy(true);
    setError("");
    try {
      const { renderProgressPdf } = await import("./progress-pdf");
      const blob = await renderProgressPdf(archive, results);
      if (active.current) setPdfUrl(URL.createObjectURL(blob));
    } catch {
      if (active.current)
        setError(
          "The PDF could not be generated. You can still download the CSV.",
        );
    } finally {
      if (active.current) setBusy(false);
    }
  }

  function downloadCsv() {
    const blob = new Blob(["\uFEFF", resultsCsv(results)], {
      type: "text/csv;charset=utf-8",
    });
    downloadBlob(blob, "curriculum-progress.csv");
  }

  return (
    <dialog
      ref={dialog}
      className="progress-dialog"
      aria-labelledby="progress-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <h2 id="progress-title">Curriculum progress</h2>
      <p>
        {results.filter((row) => row.readStatus === "Completed").length} of{" "}
        {results.length} lessons complete ·{" "}
        {results.filter((row) => row.quizStatus === "Completed").length} quizzes
        complete
      </p>
      <div className="progress-actions">
        <Button
          disabled={busy || Boolean(pdfUrl)}
          onClick={() => void previewPdf()}
        >
          Preview PDF
        </Button>
        {pdfUrl && (
          <a
            href={pdfUrl}
            download="curriculum-progress.pdf"
            className="ui-button ui-button-secondary"
          >
            Download PDF
          </a>
        )}
        <Button variant="secondary" onClick={downloadCsv}>
          Download CSV
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      </div>
      {busy && (
        <p className="report-loading" role="status">
          <SpinnerIcon size={32} /> Generating PDF
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {pdfUrl && <iframe title="Curriculum progress PDF" src={pdfUrl} />}
    </dialog>
  );
}
