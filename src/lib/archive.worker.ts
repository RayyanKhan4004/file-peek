import { indexArchive } from "./archive";

self.onmessage = async (event: MessageEvent<File>) => {
  try {
    self.postMessage({ entries: await indexArchive(event.data) });
  } catch (error) {
    self.postMessage({
      error: error instanceof Error ? error.message : "Could not index ZIP.",
    });
  }
};
