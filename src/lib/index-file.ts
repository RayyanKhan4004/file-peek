import type { IndexedEntry } from "./archive";

export function indexFile(file: File): Promise<IndexedEntry[]> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./archive.worker.ts", import.meta.url));
    worker.onmessage = ({ data }) => {
      worker.terminate();
      if (data.error) reject(new Error(data.error));
      else resolve(data.entries);
    };
    worker.onerror = () => {
      worker.terminate();
      reject(new Error("Could not start the ZIP reader."));
    };
    worker.postMessage(file);
  });
}
