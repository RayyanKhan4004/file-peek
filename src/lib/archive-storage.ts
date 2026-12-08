export type ArchiveEntry = {
  id: string;
  name: string;
  lastOpened: number;
};

type StoredArchive = ArchiveEntry & { zip: Blob };

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("fullstack-academy", 1);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore("archives", {
        keyPath: "id",
      });
      store.createIndex("recent", "lastOpened");
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => reject(request.error);
  });
}

export async function archiveId(file: File) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    await file.arrayBuffer(),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export async function listArchives(): Promise<ArchiveEntry[]> {
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const entries: ArchiveEntry[] = [];
      const request = db
        .transaction("archives")
        .objectStore("archives")
        .index("recent")
        .openCursor(null, "prev");
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return resolve(entries);
        const { id, name, lastOpened } = cursor.value as StoredArchive;
        entries.push({ id, name, lastOpened });
        cursor.continue();
      };
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export async function readSavedArchive(id: string): Promise<File> {
  const db = await openDatabase();
  try {
    const record = await new Promise<StoredArchive | undefined>(
      (resolve, reject) => {
        const request = db
          .transaction("archives")
          .objectStore("archives")
          .get(id);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      },
    );
    if (!record)
      throw new Error("This ZIP is no longer available in browser storage.");
    return new File([record.zip], record.name, { type: "application/zip" });
  } finally {
    db.close();
  }
}

export async function saveArchive(entry: ArchiveEntry, file: File) {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction("archives", "readwrite");
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
      const record: StoredArchive = { ...entry, zip: file };
      transaction.objectStore("archives").put(record);
    });
  } finally {
    db.close();
  }
}
