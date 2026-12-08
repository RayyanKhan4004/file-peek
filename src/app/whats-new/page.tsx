import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "What’s new",
  description: "See what changed in each version of File Peek.",
};

const updates = [
  {
    version: "1.0.0",
    title: "File Peek Release 1",
    changes: [
      "Browse a ZIP in All files, or open Document reader for lessons, quizzes, and progress reports.",
      "Reopen a saved course and pick up your lesson, quiz drafts, and checklist in the same browser.",
    ],
  },
  {
    version: "0.5.1",
    title: "More reliable previews and exports",
    changes: [
      "Fixed HTML previews appearing blank or briefly showing a previously selected file.",
      "ZIP entries are checked against their original checksum before preview, download, or re-export.",
      "Folder export explains when a locked file, an unsupported entry, or a conflicting path prevents download.",
    ],
  },
  {
    version: "0.5.0",
    title: "HTML preview",
    changes: [
      "Open HTML and HTM files in a sandboxed Preview and switch to Source to read the original markup.",
      "Static previews support inline styling. Scripts, forms, and external resources are blocked.",
    ],
  },
  {
    version: "0.4.1",
    title: "A more responsive reader",
    changes: [
      "Reduced repeated work when searching archives and counting completed lessons.",
      "Progress reports are prepared when opened, and CSV previews render one page at a time.",
    ],
  },
  {
    version: "0.4.0",
    title: "More file previews",
    changes: [
      "Added PDF, DOCX text, audio, and additional image and video previews. Media playback depends on the browser.",
      "Markdown opens formatted with a Source option, and CSV opens as a table.",
      "Aligned the explorer with the document reader layout and clarified the imported progress label.",
    ],
  },
  {
    version: "0.3.0",
    title: "Searchable archive explorer",
    changes: [
      "Browse ZIP folders, search by file or folder name, and download individual entries or folders as ZIPs.",
      "Added previews for supported media and file details with a download option for other formats.",
      "Restored keyboard focus after closing the export dialog and synced outline checkmarks with the lesson checklist.",
    ],
  },
  {
    version: "0.2.2",
    title: "Dependency maintenance",
    changes: ["Updated the source-map-js dependency to 1.3.0."],
  },
  {
    version: "0.2.1",
    title: "File Peek identity",
    changes: ["Added the File Peek icon and browser favicon."],
  },
  {
    version: "0.2.0",
    title: "Saved archive library",
    changes: [
      "Added a home page for saved ZIPs and guides for preparing archives and understanding local storage.",
      "Reopen an archive in the same browser without choosing the ZIP again.",
    ],
  },
  {
    version: "0.1.0",
    title: "First course viewer",
    changes: [
      "Opened course ZIPs locally to read lessons and search their contents.",
      "Added quiz drafts, lesson checklists, CSV progress import, and CSV and PDF progress reports.",
    ],
  },
];

export default function WhatsNew() {
  return (
    <main className="information-page">
      <Link href="/">Back to File Peek</Link>
      <h1>What’s new</h1>
      <p className="muted">
        Versions before 1.0.0 mark development milestones.
      </p>
      {updates.map(({ version, title, changes }) => (
        <section key={version} aria-labelledby={`version-${version}`}>
          <h2 id={`version-${version}`}>
            {version} {title}
          </h2>
          <ul>
            {changes.map((change) => (
              <li key={change}>{change}</li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
