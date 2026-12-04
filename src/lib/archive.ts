export const archiveLimits = {
  upload: 40 * 1024 * 1024,
  entry: 512 * 1024,
  total: 8 * 1024 * 1024,
  entries: 2000,
  previews: 500,
};

export type ArchiveDocument = {
  path: string;
  text: string;
};

const invalidZip = "This ZIP is damaged or uses an unsupported ZIP format.";

async function inflate(packed: Uint8Array<ArrayBuffer>, limit: number) {
  const reader = new Blob([packed]).stream()
    .pipeThrough(new DecompressionStream("deflate-raw"))
    .getReader();
  const output = new Uint8Array(limit);
  let length = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (length + value.length > limit) {
        await reader.cancel();
        throw new Error("A ZIP entry expanded beyond its allowed size.");
      }
      output.set(value, length);
      length += value.length;
    }
  } finally {
    reader.releaseLock();
  }

  return output.subarray(0, length);
}

export type IndexedEntry = { path: string; size: number; start: number; packedSize: number; method: number; locked: boolean };
export async function indexArchive(file: File): Promise<IndexedEntry[]> {
  if (!file.name.toLowerCase().endsWith(".zip")) throw new Error("Choose a .zip file.");
  if (file.size > archiveLimits.upload) throw new Error("ZIP files must be 40 MiB or smaller.");

  const buffer = await file.arrayBuffer();
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const u16 = (offset: number) => view.getUint16(offset, true);
  const u32 = (offset: number) => view.getUint32(offset, true);
  const decoder = new TextDecoder();
  let end = bytes.length - 22;
  const earliest = Math.max(0, end - 65535);

  for (; end >= earliest; end--) {
    if (u32(end) === 0x06054b50 && end + 22 + u16(end + 20) === bytes.length) break;
  }
  if (end < earliest || u16(end + 4) || u16(end + 6) || u16(end + 8) !== u16(end + 10)) {
    throw new Error(invalidZip);
  }

  const count = u16(end + 10);
  if (count > archiveLimits.entries) throw new Error("This ZIP has more than 2,000 entries.");
  let cursor = u32(end + 16);
  if (cursor + u32(end + 12) !== end) throw new Error(invalidZip);

  const entries: IndexedEntry[] = [];
  const paths = new Set<string>();

  for (let index = 0; index < count; index++) {
    if (cursor + 46 > end || u32(cursor) !== 0x02014b50) throw new Error(invalidZip);
    const flags = u16(cursor + 8);
    const method = u16(cursor + 10);
    const packedSize = u32(cursor + 20);
    const size = u32(cursor + 24);
    const nameLength = u16(cursor + 28);
    const local = u32(cursor + 42);
    const nameStart = cursor + 46;
    cursor = nameStart + nameLength + u16(cursor + 30) + u16(cursor + 32);
    if (cursor > end) throw new Error(invalidZip);

    const pathBytes = bytes.subarray(nameStart, nameStart + nameLength);
    const path = decoder.decode(pathBytes);
    const normalized = path.replace(/\/$/, "");
    if (path.length > 512 || /[\\:\u0000-\u001f]/.test(path) ||
        normalized.split("/").some(part => !part || part === ".." || part === ".")) throw new Error("Invalid archive path.");
    if (paths.has(path)) throw new Error("Duplicate archive path.");
    const directoryStart = u32(end + 16);
    if (local + 30 > directoryStart || u32(local) !== 0x04034b50 ||
        u16(local + 6) !== flags || u16(local + 8) !== method ||
        u16(local + 26) !== nameLength) throw new Error(invalidZip);
    const start = local + 30 + nameLength + u16(local + 28);
    if (start + packedSize > directoryStart ||
        pathBytes.some((byte, offset) => byte !== bytes[local + 30 + offset])) {
      throw new Error(invalidZip);
    }

    paths.add(path);
    entries.push({ path, size, start, packedSize, method, locked: Boolean(flags & 1) });
  }
  if (cursor !== end) throw new Error(invalidZip);
  return entries;
}

export function canRead(entry: IndexedEntry) {
  return !entry.locked && [0, 8].includes(entry.method) && entry.size <= archiveLimits.entry &&
    /\.(md|markdown|txt|csv)$/i.test(entry.path);
}

export async function readTextEntry(file: File, entry: IndexedEntry) {
  if (!canRead(entry)) throw new Error("Text preview unavailable.");
  const raw = await readEntryBytes(file, entry, archiveLimits.entry);
  return new TextDecoder().decode(raw).replace(/\r\n?/g, "\n");
}

export async function readEntryBytes(file: File, entry: IndexedEntry, limit: number) {
  if (entry.locked) throw new Error("Password-protected entry.");
  if (![0, 8].includes(entry.method)) throw new Error("Unsupported compression method.");
  if (entry.size > limit) throw new Error("This file exceeds the size limit.");
  if (entry.method === 0 && entry.packedSize !== entry.size) throw new Error(invalidZip);
  const packed = new Uint8Array(await file.slice(entry.start, entry.start + entry.packedSize).arrayBuffer());
  const raw = entry.method === 0 ? packed : await inflate(packed, entry.size);
  if (raw.length !== entry.size) throw new Error(invalidZip);
  return raw;
}

export async function readArchive(file: File, entries: IndexedEntry[]): Promise<ArchiveDocument[]> {
  const documents: ArchiveDocument[] = [];
  let total = 0;
  for (const entry of entries.filter(canRead)) {
    if (entry.path.split("/").includes("__MACOSX")) continue;
    total += entry.size;
    if (total > archiveLimits.total || documents.length >= archiveLimits.previews)
      throw new Error("This archive exceeds the document reader limits.");
    documents.push({ path: entry.path, text: await readTextEntry(file, entry) });
  }
  if (!documents.length) throw new Error("No readable documents in this archive.");
  return documents;
}
