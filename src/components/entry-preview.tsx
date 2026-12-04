import { useEffect, useState } from "react";
import { archiveLimits, readEntryBytes, type IndexedEntry } from "@/lib/archive";
import { executableInfo, mediaLimit, previewType } from "@/lib/explorer-files";
import { SpinnerIcon } from "./ui/spinner-icon";

export function EntryPreview({ file, entry, images, select }: {file: File; entry: IndexedEntry; images: IndexedEntry[]; select: (path:string)=>void}) {
  const type = previewType(entry.path);
  const [value, setValue] = useState<{ text?: string; url?: string; error?: string }>({});
  const [zoom, setZoom] = useState(false);
  useEffect(() => {
    if (!type || entry.locked) return;
    let active = true, url = "";
    readEntryBytes(file, entry, type === "text/plain" ? archiveLimits.entry : mediaLimit).then(bytes => {
      if (!active) return;
      if (type.startsWith("image/") || type.startsWith("video/")) {
        url = URL.createObjectURL(new Blob([bytes], {type}));
        setValue({url});
      } else setValue({text: type === "text/plain" ? new TextDecoder().decode(bytes) : executableInfo(bytes)});
    }).catch(error => { if (active) setValue({error: error.message}); });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [file, entry, type]);
  if (entry.locked) return <p>Password-protected file.</p>;
  if (!type) return <p>No preview available.</p>;
  if (value.error) return <p role="status">{value.error}</p>;
  if (value.text !== undefined) return <pre className="text-preview">{value.text || "Empty file"}</pre>;
  if (!value.url) return <SpinnerIcon size={32}/>;
  if (type.startsWith("video/")) return <video controls preload="metadata" style={{maxWidth:"100%"}} src={value.url} onError={()=>setValue({error:"Your browser could not play this video. You can download the file."})}/>;
  const index = images.indexOf(entry);
  return <><div className="progress-actions">
    <button disabled={index<=0} onClick={()=>select(images[index-1].path)}>Previous image</button>
    <button onClick={()=>setZoom(!zoom)}>{zoom ? "Fit image" : "Actual size"}</button>
    <button disabled={index<0 || index>=images.length-1} onClick={()=>select(images[index+1].path)}>Next image</button></div>
    <div style={{overflow:"auto"}}><img src={value.url} alt={entry.path} style={{maxWidth:zoom?"none":"100%"}} onError={()=>setValue({error:"This image could not be decoded."})}/></div></>;
}
