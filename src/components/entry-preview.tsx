import { Button } from "./ui/button";
import { useEffect, useState } from "react";
import {
  archiveLimits,
  readEntryBytes,
  type IndexedEntry,
} from "@/lib/archive";
import {
  decodePreviewText,
  docxType,
  executableInfo,
  mediaLimit,
  previewType,
  readDocx,
} from "@/lib/explorer-files";
import { CsvPreview } from "./csv-preview";
import { HtmlPreview } from "./html-preview";
import { Markdown } from "./markdown";
import { SpinnerIcon } from "./ui/spinner-icon";

export function EntryPreview({
  file,
  entry,
  images,
  select,
  openDocument,
}: {
  file: File;
  entry: IndexedEntry;
  images: IndexedEntry[];
  select: (path: string) => void;
  openDocument: (path: string) => boolean;
}) {
  const type = previewType(entry.path);
  const isHtml = /\.html?$/i.test(entry.path);
  const [value, setValue] = useState<{
    text?: string;
    paragraphs?: string[];
    url?: string;
    error?: string;
  }>({});
  const [raw, setRaw] = useState(false);
  const [zoom, setZoom] = useState(false);
  useEffect(() => {
    if (entry.locked || !type) return;
    let active = true,
      url = "";
    const textFile = type === "text/plain";
    readEntryBytes(file, entry, textFile ? archiveLimits.entry : mediaLimit)
      .then(async (bytes) => {
        if (!active) return;
        if (type === docxType) {
          const paragraphs = await readDocx(bytes);
          if (active) setValue({ paragraphs });
        } else if (textFile) {
          const text = decodePreviewText(bytes);
          setValue(
            text === null
              ? {
                  error:
                    "A preview is unavailable for this file. You can download it.",
                }
              : { text },
          );
        } else if (type === "application/vnd.microsoft.portable-executable") {
          setValue({ text: executableInfo(bytes) });
        } else {
          if (
            type === "application/pdf" &&
            !new TextDecoder().decode(bytes.subarray(0, 1024)).includes("%PDF-")
          ) {
            throw new Error("This file does not contain a readable PDF.");
          }
          url = URL.createObjectURL(new Blob([bytes], { type }));
          setValue({ url });
        }
      })
      .catch((error) => {
        if (active)
          setValue({
            error:
              error instanceof Error
                ? error.message
                : "This file could not be previewed.",
          });
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [file, entry, type]);
  if (entry.locked) return <p>Password-protected file.</p>;
  if (!type)
    return (
      <p>No preview is available for this format. You can download the file.</p>
    );
  if (value.error) return <p role="status">{value.error}</p>;
  if (value.paragraphs)
    return (
      <article aria-label="Word document text">
        {value.paragraphs.some(Boolean) ? (
          value.paragraphs.map((paragraph, index) => (
            <p key={index}>{paragraph || "\u00a0"}</p>
          ))
        ) : (
          <p>No readable text was found in this Word document.</p>
        )}
      </article>
    );
  if (value.text !== undefined) {
    if (isHtml || /\.(md|markdown)$/i.test(entry.path))
      return (
        <>
          <div
            className="tab-bar"
            role="group"
            aria-label={isHtml ? "HTML view" : "Markdown view"}
          >
            <Button
              variant="secondary"
              type="button"
              aria-pressed={!raw}
              className={!raw ? "selected" : ""}
              onClick={() => setRaw(false)}
            >
              Preview
            </Button>
            <Button
              variant="secondary"
              type="button"
              aria-pressed={raw}
              className={raw ? "selected" : ""}
              onClick={() => setRaw(true)}
            >
              Source
            </Button>
          </div>
          {raw ? (
            <pre className="text-preview" tabIndex={0}>
              {value.text || "Empty file"}
            </pre>
          ) : isHtml ? (
            value.text ? (
              <HtmlPreview text={value.text} path={entry.path} />
            ) : (
              <p>This file is empty.</p>
            )
          ) : (
            <Markdown
              text={value.text || "This file is empty."}
              path={entry.path}
              openDocument={openDocument}
            />
          )}
        </>
      );
    if (/\.csv$/i.test(entry.path)) return <CsvPreview text={value.text} />;
    return (
      <pre className="text-preview" tabIndex={0}>
        {value.text || "Empty file"}
      </pre>
    );
  }
  if (!value.url) return <SpinnerIcon size={32} />;
  if (type === "application/pdf")
    return (
      <object
        className="explorer-document-preview"
        data={value.url}
        type={type}
        aria-label={entry.path}
      >
        <p>
          Your browser cannot display the PDF here. Use Download file to open
          it.
        </p>
      </object>
    );
  if (type.startsWith("audio/"))
    return (
      <audio
        className="explorer-audio"
        controls
        preload="metadata"
        src={value.url}
        onError={() =>
          setValue({
            error:
              "Your browser could not play this audio. You can download the file.",
          })
        }
      />
    );
  if (type.startsWith("video/"))
    return (
      <video
        controls
        preload="metadata"
        style={{ maxWidth: "100%" }}
        src={value.url}
        onError={() =>
          setValue({
            error:
              "Your browser could not play this video. You can download the file.",
          })
        }
      />
    );
  const index = images.indexOf(entry);
  return (
    <>
      <div className="progress-actions">
        <Button
          variant="secondary"
          type="button"
          disabled={index <= 0}
          onClick={() => select(images[index - 1].path)}
        >
          Previous image
        </Button>
        <Button
          variant="secondary"
          type="button"
          onClick={() => setZoom(!zoom)}
        >
          {zoom ? "Fit image" : "Actual size"}
        </Button>
        <Button
          variant="secondary"
          type="button"
          disabled={index < 0 || index >= images.length - 1}
          onClick={() => select(images[index + 1].path)}
        >
          Next image
        </Button>
      </div>
      <div style={{ overflow: "auto" }}>
        <img
          src={value.url}
          alt={entry.path}
          style={{ maxWidth: zoom ? "none" : "100%" }}
          onError={() =>
            setValue({ error: "This image could not be decoded." })
          }
        />
      </div>
    </>
  );
}
