import { archiveLimits, readEntryBytes, type IndexedEntry } from "./archive";

export const mediaLimit = 16 * 1024 ** 2;
const formats: Record<string, string> = {
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp",
  mp4: "video/mp4", webm: "video/webm", exe: "application/vnd.microsoft.portable-executable",
};
export function previewType(path: string) {
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  if (/^(txt|md|markdown|csv|json|js|jsx|ts|tsx|html|css|xml|yaml|yml|py|java|c|cpp|h|rs|go|sh|sql|toml|ini|log)$/.test(ext)) return "text/plain";
  return formats[ext] ?? "";
}

export function executableInfo(bytes: Uint8Array) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (v.byteLength < 64 || v.getUint16(0,true) !== 0x5a4d) throw new Error("Unrecognized Windows executable.");
  const pe = v.getUint32(60,true);
  if (pe + 24 > bytes.length || v.getUint32(pe,true) !== 0x4550) throw new Error("Invalid PE header.");
  const machine = v.getUint16(pe+4,true), count = v.getUint16(pe+6,true);
  const length = v.getUint16(pe+20,true), optional = pe+24, sections = optional+length;
  if (length < 70 || sections + count*40 > bytes.length || count > 96 ||
      ![0x10b,0x20b].includes(v.getUint16(optional,true))) throw new Error("Invalid PE section table.");
  const architectures: Record<number,string> = {332:"x86",34404:"x64",43620:"ARM64"};
  const subsystem = v.getUint16(optional+68,true);
  const names = Array.from({length:count}, (_, i) => new TextDecoder().decode(bytes.subarray(sections+i*40,sections+i*40+8)).replace(/\0.*$/, ""));
  return ["Architecture: " + (architectures[machine] ?? machine), "Subsystem: " + ({2:"Windows GUI",3:"Windows console"}[subsystem] ?? subsystem), "Sections: " + names.join(", ")].join("\n");
}

export async function folderZip(file: File, entries: IndexedEntry[], path: string) {
  const children = entries.filter(item => item.path.startsWith(path) && item.path !== path);
  if (children.reduce((sum,item) => sum+item.size,0) > archiveLimits.upload) throw new Error("Folder exceeds the 40 MiB export limit.");
  const contents: Record<string,Uint8Array> = Object.create(null);
  for (const item of children) {
    const name = item.path.slice(path.length);
    contents[name] = item.path.endsWith("/") ? new Uint8Array() : await readEntryBytes(file,item,archiveLimits.upload);
  }
  const { zipSync } = await import("fflate");
  return new Blob([new Uint8Array(zipSync(contents,{level:0}))],{type:"application/zip"});
}

