import { useMemo, useState } from "react";
import { archiveLimits, readEntryBytes, type IndexedEntry } from "@/lib/archive";
import { EntryPreview } from "./entry-preview";
import { folderZip, previewType } from "@/lib/explorer-files";

type Folder = { folders: Map<string, Folder>; files: IndexedEntry[] };
function folder(): Folder { return { folders: new Map(), files: [] }; }

function tree(entries: IndexedEntry[]) {
  const root = folder();
  for (const entry of entries) {
    const parts = entry.path.split("/");
    parts.pop();
    let current = root;
    for (const part of parts) {
      if (!current.folders.has(part)) current.folders.set(part, folder());
      current = current.folders.get(part)!;
    }
    if (!entry.path.endsWith("/")) current.files.push(entry);
  }
  return root;
}

function Branch({ node, prefix, select }: { node: Folder; prefix: string; select: (path: string) => void }) {
  return <ul>{Array.from(node.folders, ([name, child]) => <li key={name + "/"}>
    <details><summary>{name}</summary><button onClick={() => select(prefix+name+"/")}>Select folder {name}</button>
      <Branch node={child} prefix={prefix+name+"/"} select={select} /></details></li>)}
    {node.files.map(entry => <li key={entry.path}><button type="button" onClick={() => select(entry.path)}>
      {entry.path.split("/").pop()}{entry.locked && " (locked)"}</button></li>)}</ul>;
}

export function ArchiveExplorer({ file, entries }: { file: File; entries: IndexedEntry[] }) {
  const root = useMemo(() => tree(entries), [entries]);
  const [path, setPath] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function select(next: string) { setError(""); setPath(next); }
  const entry = entries.find(item => item.path === path);
  const directory = path.endsWith("/");
  const parent = path.slice(0,path.lastIndexOf("/")+1);
  const images = entries.filter(item => previewType(item.path).startsWith("image/") && !item.locked &&
    item.path.slice(0,item.path.lastIndexOf("/")+1) === parent);
  const matches = entries.filter(item => item.path.toLowerCase().includes(query.trim().toLowerCase()));
  async function download() {
    setBusy(true); setError("");
    try {
      const blob = directory ? await folderZip(file,entries,path) : new Blob([await readEntryBytes(file,entry!,archiveLimits.upload)]);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = directory ? path.split("/").at(-2)+".zip" : path.split("/").pop()!;
      link.click();
      setTimeout(()=>URL.revokeObjectURL(url), 30000);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Download failed."); }
    finally { setBusy(false); }
  }
  return <main className="archive-explorer"><nav aria-label="Archive files"><h1>{file.name}</h1>
    <label>Search archive <input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Filename or path"/></label>
    {query.trim() ? matches.length ? <ul>{matches.map(item=><li key={item.path}><button onClick={()=>select(item.path)}>{item.path}</button></li>)}</ul> : <p>No matching files.</p>
      : entries.length ? <Branch node={root} prefix="" select={select}/> : <p>This ZIP is empty.</p>}</nav>
    <section aria-label="Selection">{path ? <><h2>{path}</h2>
      {entry && !directory && <p>{entry.size.toLocaleString()} bytes</p>}
      <button disabled={busy || entry?.locked} onClick={()=>void download()}>{busy ? "Preparing download" : directory ? "Download folder ZIP" : "Download file"}</button>
      {error && <p role="alert">{error}</p>}
      {entry && !directory && <EntryPreview key={path} file={file} entry={entry} images={images} select={select}/>}</> :
      <p>Select a file or folder.</p>}</section></main>;
}
