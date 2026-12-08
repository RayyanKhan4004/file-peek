import { useMemo, useState } from "react";
import { DownloadSimpleIcon } from "@phosphor-icons/react/DownloadSimple";
import { FileIcon } from "@phosphor-icons/react/File";
import { FileZipIcon } from "@phosphor-icons/react/FileZip";
import { FolderIcon } from "@phosphor-icons/react/Folder";
import { MagnifyingGlassIcon } from "@phosphor-icons/react/MagnifyingGlass";
import { XIcon } from "@phosphor-icons/react/X";
import {
  archiveLimits,
  readEntryBytes,
  type IndexedEntry,
} from "@/lib/archive";
import { buildArchiveTree, type ArchiveFolder } from "@/lib/archive-tree";
import { downloadBlob } from "@/lib/download";
import { EntryPreview } from "./entry-preview";
import {
  folderZip,
  getFolderExportEntries,
  previewType,
} from "@/lib/explorer-files";
import { Button } from "./ui/button";

const searchPageSize = 50;

function Branch({
  node,
  prefix,
  path,
  select,
}: {
  node: ArchiveFolder;
  prefix: string;
  path: string;
  select: (path: string) => void;
}) {
  return (
    <ul className="explorer-tree">
      {Array.from(node.folders, ([name, child]) => {
        const folderPath = prefix + name + "/";
        return (
          <li key={folderPath}>
            <details>
              <summary>
                <FolderIcon size={17} aria-hidden="true" />
                {name}
              </summary>
              <Button
                variant="secondary"
                className="explorer-row explorer-folder-action"
                type="button"
                aria-current={path === folderPath ? "true" : undefined}
                aria-label={`Select folder ${name}`}
                onClick={() => select(folderPath)}
              >
                Select this folder
              </Button>
              <Branch
                node={child}
                prefix={folderPath}
                path={path}
                select={select}
              />
            </details>
          </li>
        );
      })}
      {node.files.map((entry) => (
        <li key={entry.path}>
          <Button
            variant="secondary"
            className="explorer-row"
            type="button"
            aria-current={path === entry.path ? "true" : undefined}
            onClick={() => select(entry.path)}
          >
            <FileIcon size={17} aria-hidden="true" />
            <span>
              {entry.path.split("/").pop()}
              {entry.locked && " (locked)"}
            </span>
          </Button>
        </li>
      ))}
    </ul>
  );
}

export function ArchiveExplorer({
  file,
  entries,
}: {
  file: File;
  entries: IndexedEntry[];
}) {
  const { root, searchablePaths, entriesByPath } = useMemo(
    () => buildArchiveTree(entries),
    [entries],
  );
  const [path, setPath] = useState("");
  const [query, setQuery] = useState("");
  const [searchPage, setSearchPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  function select(next: string) {
    setError("");
    setPath(next);
    setMobileNav(false);
  }
  function openDocument(next: string) {
    if (!entriesByPath.has(next)) return false;
    select(next);
    return true;
  }
  const entry = entriesByPath.get(path);
  const directory = path.endsWith("/");
  const folderBlocker = useMemo(() => {
    if (!directory) return "";
    try {
      getFolderExportEntries(file, entries, path);
      return "";
    } catch (failure) {
      return failure instanceof Error
        ? failure.message
        : "Folder export unavailable.";
    }
  }, [directory, entries, file, path]);
  const parent = path.slice(0, path.lastIndexOf("/") + 1);
  const imageFolder =
    entry && !entry.locked && previewType(path).startsWith("image/")
      ? parent
      : null;
  const images = useMemo(
    () =>
      imageFolder === null
        ? []
        : entries.filter(
            (item) =>
              !item.locked &&
              item.path.slice(0, item.path.lastIndexOf("/") + 1) ===
                imageFolder &&
              previewType(item.path).startsWith("image/"),
          ),
    [entries, imageFolder],
  );
  const search = query.trim().toLowerCase();
  const matches = useMemo(
    () =>
      search
        ? searchablePaths.filter((item) => item.toLowerCase().includes(search))
        : [],
    [searchablePaths, search],
  );
  const pageCount = Math.ceil(matches.length / searchPageSize);
  const currentPage = Math.min(searchPage, Math.max(0, pageCount - 1));
  const start = currentPage * searchPageSize;
  async function download() {
    setBusy(true);
    setError("");
    try {
      const blob = directory
        ? await folderZip(file, entries, path)
        : new Blob([await readEntryBytes(file, entry!, archiveLimits.upload)]);
      downloadBlob(blob, directory ? name + ".zip" : name!);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Download failed.");
    } finally {
      setBusy(false);
    }
  }
  const parts = (directory ? path.slice(0, -1) : path).split("/");
  const name = parts.pop();
  const location = parts.join(" / ");
  return (
    <div className="viewer-shell archive-explorer">
      <aside
        className={
          mobileNav ? "viewer-sidebar viewer-sidebar-open" : "viewer-sidebar"
        }
        id="archive-files"
      >
        <Button
          variant="secondary"
          type="button"
          className="icon-btn close-viewer-menu"
          onClick={() => setMobileNav(false)}
          aria-label="Close contents"
        >
          <XIcon size={20} />
        </Button>
        <div className="explorer-sidebar-header">
          <h2>
            <FileZipIcon size={22} aria-hidden="true" />
            <span>{file.name}</span>
          </h2>
          <label className="viewer-search">
            <MagnifyingGlassIcon size={18} aria-hidden="true" />
            <input
              aria-label="Search archive"
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setSearchPage(0);
              }}
              placeholder="Search files and folders"
            />
          </label>
        </div>
        <nav className="explorer-files" aria-label="Archive files">
          {search ? (
            matches.length ? (
              <>
                {pageCount > 1 && (
                  <div
                    className="progress-actions"
                    aria-label="Search result pages"
                    role="group"
                  >
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={currentPage === 0}
                      onClick={() => setSearchPage(currentPage - 1)}
                      aria-label="Previous search results"
                    >
                      Previous
                    </Button>
                    <span className="muted" role="status">
                      {start + 1}–
                      {Math.min(start + searchPageSize, matches.length)} of{" "}
                      {matches.length}
                    </span>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={currentPage + 1 >= pageCount}
                      onClick={() => setSearchPage(currentPage + 1)}
                      aria-label="Next search results"
                    >
                      Next
                    </Button>
                  </div>
                )}
                <ul className="explorer-tree">
                  {matches.slice(start, start + searchPageSize).map((item) => (
                    <li key={item}>
                      <Button
                        variant="secondary"
                        className="explorer-row"
                        type="button"
                        aria-current={path === item ? "true" : undefined}
                        onClick={() => select(item)}
                      >
                        {item.endsWith("/") ? (
                          <FolderIcon size={17} aria-hidden="true" />
                        ) : (
                          <FileIcon size={17} aria-hidden="true" />
                        )}
                        <span>{item}</span>
                      </Button>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p>No matching files.</p>
            )
          ) : entries.length ? (
            <Branch node={root} prefix="" path={path} select={select} />
          ) : (
            <p>This ZIP is empty.</p>
          )}
        </nav>
      </aside>
      <main className="viewer-reader" aria-label="File preview">
        <Button
          type="button"
          className="open-viewer-menu"
          variant="secondary"
          aria-expanded={mobileNav}
          aria-controls="archive-files"
          onClick={() => setMobileNav(true)}
        >
          Browse files
        </Button>
        {path ? (
          <>
            {location && (
              <p className="file-path">
                <Button
                  variant="secondary"
                  className="inline-link"
                  type="button"
                  onClick={() => select(parts.join("/") + "/")}
                >
                  {location}
                </Button>
              </p>
            )}
            <h1>{name}</h1>
            <div className="explorer-inspector-actions">
              {entry && !directory && (
                <span className="muted">
                  {entry.size.toLocaleString()} bytes
                </span>
              )}
              <Button
                type="button"
                variant="secondary"
                disabled={entry?.locked || Boolean(folderBlocker)}
                aria-describedby={
                  folderBlocker ? "folder-export-blocker" : undefined
                }
                loading={busy}
                icon={<DownloadSimpleIcon size={18} aria-hidden="true" />}
                onClick={() => void download()}
              >
                {busy
                  ? "Preparing download"
                  : directory
                    ? "Download folder ZIP"
                    : "Download file"}
              </Button>
            </div>
            {folderBlocker && (
              <p className="muted" id="folder-export-blocker">
                {folderBlocker}
              </p>
            )}
            {error && (
              <p className="explorer-alert" role="alert">
                {error}
              </p>
            )}
            {entry && !directory && (
              <div className="explorer-preview">
                <EntryPreview
                  key={path}
                  file={file}
                  entry={entry}
                  images={images}
                  select={select}
                  openDocument={openDocument}
                />
              </div>
            )}
          </>
        ) : (
          <div className="explorer-empty">
            <FileIcon size={32} aria-hidden="true" />
            <p>Select a file or folder.</p>
          </div>
        )}
      </main>
    </div>
  );
}
