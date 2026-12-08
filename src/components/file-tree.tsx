import { BookOpenIcon } from "@phosphor-icons/react/BookOpen";
import { CaretDownIcon } from "@phosphor-icons/react/CaretDown";
import { CheckIcon } from "@phosphor-icons/react/Check";
import { useMemo } from "react";
import type { Unit } from "@/lib/curriculum";

type Folder = { name: string; files: Unit[]; children: Map<string, Folder> };
type FileTreeProps = {
  files: Unit[];
  selected: string;
  completed: ReadonlySet<string>;
  searching: boolean;
  onSelect: (id: string) => void;
};

function buildFileTree(files: Unit[]) {
  const root: Folder = { name: "", files: [], children: new Map() };

  for (const file of files) {
    const parts = file.id.split("/").slice(0, file.isLesson ? -2 : -1);
    let folder = root;
    for (const part of parts) {
      const child = folder.children.get(part) ?? {
        name: part.replace(/^\d+-/, "").replaceAll("-", " "),
        files: [],
        children: new Map(),
      };
      folder.children.set(part, child);
      folder = child;
    }
    folder.files.push(file);
  }
  return root;
}

export function FileTree({
  files,
  selected,
  completed,
  searching,
  onSelect,
}: FileTreeProps) {
  const root = useMemo(() => buildFileTree(files), [files]);

  function renderFolder(folder: Folder, prefix = ""): React.ReactNode {
    return (
      <>
        {folder.files.map((file) => (
          <button
            key={file.id}
            className={file.id === selected ? "file-link active" : "file-link"}
            aria-current={file.id === selected ? "page" : undefined}
            onClick={() => onSelect(file.id)}
          >
            {completed.has(file.id) ? (
              <CheckIcon size={15} />
            ) : (
              <BookOpenIcon size={15} />
            )}
            {file.title}
          </button>
        ))}
        {Array.from(folder.children, ([part, child]) => {
          const path = prefix + part + "/";
          return (
            <details key={path} open={searching || selected.startsWith(path)}>
              <summary>
                <CaretDownIcon size={14} />
                {child.name}
              </summary>
              <div className="folder-children">{renderFolder(child, path)}</div>
            </details>
          );
        })}
      </>
    );
  }

  return (
    <nav aria-label="Archive files">
      {files.length ? (
        renderFolder(root)
      ) : (
        <p className="muted">No matching files.</p>
      )}
    </nav>
  );
}
