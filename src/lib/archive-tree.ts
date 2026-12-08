import type { IndexedEntry } from "./archive";

export type ArchiveFolder = {
  folders: Map<string, ArchiveFolder>;
  files: IndexedEntry[];
};

function folder(): ArchiveFolder {
  return { folders: new Map(), files: [] };
}

export function buildArchiveTree(entries: IndexedEntry[]) {
  const root = folder();
  const paths = new Set<string>();
  const entriesByPath = new Map<string, IndexedEntry>();

  for (const entry of entries) {
    entriesByPath.set(entry.path, entry);
    paths.add(entry.path);
    const parts = entry.path.split("/");
    parts.pop();
    let current = root;
    let prefix = "";

    for (const part of parts) {
      prefix += part + "/";
      paths.add(prefix);
      let child = current.folders.get(part);
      if (!child) {
        child = folder();
        current.folders.set(part, child);
      }
      current = child;
    }

    if (!entry.path.endsWith("/")) current.files.push(entry);
  }

  return { root, searchablePaths: [...paths], entriesByPath };
}
