import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy" };

export default function Privacy() {
  return (
    <main className="information-page">
      <Link href="/">Back to File Peek</Link>
      <h1>Privacy</h1>
      <h2>Files stay in your browser</h2>
      <p>
        When you choose or drop a ZIP, File Peek reads it on your device. File
        Peek does not upload the ZIP, its contents, or quiz answers to a server.
        The viewer requires no account and includes no analytics.
      </p>
      <h2>What File Peek saves</h2>
      <ul>
        <li>
          IndexedDB stores a copy of the original ZIP, its filename, an ID based
          on the file contents, and when you last opened it.
        </li>
        <li>
          Local storage keeps your lesson and checklist progress, quiz drafts,
          and the last document or lesson tab you opened.
        </li>
      </ul>
      <p>
        This data belongs to the browser profile and site address you used,
        including its port. Your archives do not sync to other browsers or
        devices through File Peek.
      </p>
      <h2>Exports and external links</h2>
      <p>
        PDF and CSV progress reports are generated on your device. Downloading a
        report creates a separate file. If you follow an external link from a
        document, the destination site handles that visit under its own
        policies.
      </p>
      <h2>Remove saved data</h2>
      <p>
        Clear site data for File Peek in your browser settings to remove all
        saved ZIPs, quiz drafts, and progress from that browser. Original ZIP
        files and reports in your downloads remain on your device until you
        delete them separately.
      </p>
    </main>
  );
}
