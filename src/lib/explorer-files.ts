import {
  archiveLimits,
  assertReadableEntry,
  indexArchive,
  readEntryBytes,
  type IndexedEntry,
} from "./archive";

export const mediaLimit = 16 * 1024 ** 2;
export const docxType =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const formats: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
  bmp: "image/bmp",
  ico: "image/x-icon",
  svg: "image/svg+xml",
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
  ogv: "video/ogg",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  opus: "audio/ogg",
  m4a: "audio/mp4",
  flac: "audio/flac",
  pdf: "application/pdf",
  docx: docxType,
  exe: "application/vnd.microsoft.portable-executable",
};
export function previewType(path: string) {
  const ext = /\.([^./]+)$/.exec(path)?.[1].toLowerCase() ?? "";
  if (
    /^(txt|md|markdown|csv|json|js|jsx|ts|tsx|html|htm|css|xml|yaml|yml|py|java|c|cpp|h|rs|go|sh|sql|toml|ini|log)$/.test(
      ext,
    )
  )
    return "text/plain";
  return Object.hasOwn(formats, ext) ? formats[ext] : "";
}

export function decodePreviewText(bytes: Uint8Array) {
  try {
    const encoding =
      bytes[0] === 255 && bytes[1] === 254
        ? "utf-16le"
        : bytes[0] === 254 && bytes[1] === 255
          ? "utf-16be"
          : "utf-8";
    const text = new TextDecoder(encoding, { fatal: true }).decode(bytes);
    return /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text) ? null : text;
  } catch {
    return null;
  }
}

export async function readDocx(bytes: Uint8Array<ArrayBuffer>) {
  const file = new File([bytes], "document.zip");
  const entries = await indexArchive(file);
  const document = entries.find((entry) => entry.path === "word/document.xml");
  if (!document)
    throw new Error("This Word file does not contain a readable document.");
  const xml = new TextDecoder().decode(
    await readEntryBytes(file, document, 2 * 1024 ** 2),
  );
  const parsed = new DOMParser().parseFromString(xml, "application/xml");
  if (parsed.querySelector("parsererror"))
    throw new Error("This Word document could not be read.");
  const namespace = parsed.documentElement.namespaceURI;
  if (!namespace) throw new Error("This Word document could not be read.");
  return Array.from(
    parsed.getElementsByTagNameNS(namespace, "p"),
    (paragraph) =>
      Array.from(
        paragraph.getElementsByTagNameNS(namespace, "t"),
        (run) => run.textContent,
      ).join(""),
  );
}

export function executableInfo(bytes: Uint8Array) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (v.byteLength < 64 || v.getUint16(0, true) !== 0x5a4d)
    throw new Error("Unrecognized Windows executable.");
  const pe = v.getUint32(60, true);
  if (pe + 24 > bytes.length || v.getUint32(pe, true) !== 0x4550)
    throw new Error("Invalid PE header.");
  const machine = v.getUint16(pe + 4, true),
    count = v.getUint16(pe + 6, true);
  const length = v.getUint16(pe + 20, true),
    optional = pe + 24,
    sections = optional + length;
  if (
    length < 70 ||
    sections + count * 40 > bytes.length ||
    count > 96 ||
    ![0x10b, 0x20b].includes(v.getUint16(optional, true))
  )
    throw new Error("Invalid PE section table.");
  const architectures: Record<number, string> = {
    332: "x86",
    34404: "x64",
    43620: "ARM64",
  };
  const subsystem = v.getUint16(optional + 68, true);
  const names = Array.from({ length: count }, (_, i) =>
    new TextDecoder()
      .decode(bytes.subarray(sections + i * 40, sections + i * 40 + 8))
      .replace(/\0.*$/, ""),
  );
  return [
    "Architecture: " + (architectures[machine] ?? machine),
    "Subsystem: " +
      ({ 2: "Windows GUI", 3: "Windows console" }[subsystem] ?? subsystem),
    "Sections: " + names.join(", "),
  ].join("\n");
}

export function getFolderExportEntries(
  file: File,
  entries: IndexedEntry[],
  path: string,
) {
  const folderEntries = entries.filter((item) => item.path.startsWith(path));
  if (!path.endsWith("/") || !folderEntries.length) {
    throw new Error("This folder is not in the archive.");
  }
  for (const item of folderEntries)
    assertReadableEntry(file, item, archiveLimits.upload);
  if (
    folderEntries.reduce((sum, item) => sum + item.size, 0) >
    archiveLimits.upload
  )
    throw new Error("Folder exceeds the 40 MiB export limit.");
  const children = folderEntries.filter((item) => item.path !== path);
  const filePaths = new Set(
    children
      .filter((item) => !item.path.endsWith("/"))
      .map((item) => item.path),
  );
  for (const item of children) {
    for (
      let separator = item.path.indexOf("/", path.length);
      separator !== -1;
      separator = item.path.indexOf("/", separator + 1)
    ) {
      if (filePaths.has(item.path.slice(0, separator))) {
        throw new Error(
          "This folder contains a path used as both a file and a folder.",
        );
      }
    }
  }
  return children;
}

export async function folderZip(
  file: File,
  entries: IndexedEntry[],
  path: string,
) {
  const children = getFolderExportEntries(file, entries, path);
  const { Zip, ZipPassThrough } = await import("fflate");
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let exportError: Error | null = null;
  const zip = new Zip((error, chunk) => {
    if (error) exportError = error;
    else chunks.push(new Uint8Array(chunk));
  });
  try {
    for (const item of children) {
      const output = new ZipPassThrough(item.path.slice(path.length));
      zip.add(output);
      const bytes = item.path.endsWith("/")
        ? new Uint8Array()
        : await readEntryBytes(file, item, archiveLimits.upload);
      output.push(bytes, true);
      if (exportError) throw exportError;
    }
    zip.end();
    if (exportError) throw exportError;
    return new Blob(chunks, { type: "application/zip" });
  } catch (error) {
    zip.terminate();
    throw error;
  }
}
