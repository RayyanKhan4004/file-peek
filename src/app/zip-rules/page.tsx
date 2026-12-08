import Link from "next/link";
import type { Metadata } from "next";
import { archiveLimits } from "@/lib/archive";

export const metadata: Metadata = { title: "ZIP rules" };

export default function ZipRules() {
  return (
    <main className="information-page">
      <Link href="/">Back to File Peek</Link>
      <h1>How to use File Peek</h1>
      <ol>
        <li>
          Choose Add ZIP or drop a ZIP on the home page. Select a saved archive
          to reopen it.
        </li>
        <li>
          Expand folders or search by filename, extension or part of a path.
          Select a result to preview it.
        </li>
        <li>
          Use Download file for one entry. To export a folder, expand it, select
          the folder, then choose Download folder ZIP. Paths inside the selected
          folder and its empty subfolders are preserved.
        </li>
        <li>
          Choose Document reader for formatted Markdown, paginated CSV, quizzes
          and progress reports. A returning learner can resume their saved tab
          here. Choose All files to return to the explorer.
        </li>
        <li>
          Use Export progress in the reader to preview a PDF or download a CSV.
          Use the File Peek name to return home.
        </li>
      </ol>
      <h2>Preview and download rules</h2>
      <p>
        All files opens Markdown in Preview mode. Choose Source to read the
        original text. CSV opens as a table. Text and code previews support up
        to 512 KiB. HTML opens in a static preview with a Source tab. Scripts,
        links, forms, and external resources are disabled.
      </p>
      <p>
        PDF, DOCX, supported images, audio, video and Windows executable
        metadata previews support files up to 16 MiB. PDF and media display
        depend on browser support. DOCX shows document text. Use Download file
        for the original layout or when an inline preview is unavailable.
      </p>
      <p>
        Downloads support unencrypted Store and Deflate entries up to 40 MiB
        expanded per file or folder export. A folder containing a locked or
        unreadable file cannot be exported in full. Executables show header
        details only. Unknown formats show file details and a download action.
      </p>
      <h2>Browse files and folders</h2>
      <p>
        Open a ZIP to see its full folder tree, including empty folders. Select
        a file to see its path and size. For formatted Markdown, CSV tables and
        lessons, choose Document reader. That reader supports unencrypted UTF-8
        documents using Store or Deflate compression.
      </p>
      <pre>
        <code>
          {
            "Project.zip\n  README.md\n  notes/\n    meeting.txt\n    inventory.csv"
          }
        </code>
      </pre>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">File type</th>
              <th scope="col">What File Peek shows</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <code>.md</code>, <code>.markdown</code>
              </td>
              <td>
                Formatted headings, lists, tables, code blocks, and links. Image
                references show their alternative text.
              </td>
            </tr>
            <tr>
              <td>
                <code>.txt</code>
              </td>
              <td>Plain text with line breaks preserved.</td>
            </tr>
            <tr>
              <td>
                <code>.csv</code>
              </td>
              <td>A paginated table. Use the first row for column names.</td>
            </tr>
            <tr>
              <td>Other formats</td>
              <td>Listed with their path and size.</td>
            </tr>
          </tbody>
        </table>
      </div>
      <h2>Group documents into a lesson</h2>
      <p>
        Add <code>outline.md</code> to a folder to turn that folder into a
        lesson. Companion files must sit next to it. Keep one lesson per folder.
      </p>
      <pre>
        <code>
          {
            "Course.zip\n  Frontend/\n    HTML/\n      outline.md\n      quiz.md\n      answer-guide.md\n      interview.md\n  Progress.csv"
          }
        </code>
      </pre>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Filename</th>
              <th scope="col">What it enables</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <code>outline.md</code>
              </td>
              <td>
                Lesson tab and completion tracking. Checklist entries such as{" "}
                <code>- [ ] HTML-01: Elements</code> become trackable concepts.
              </td>
            </tr>
            <tr>
              <td>
                <code>quiz.md</code>
              </td>
              <td>
                Optional quiz tab. Start questions with <code>1. </code>,{" "}
                <code>2. </code>, and so on. A heading after the numbered
                section starts the follow-up notes.
              </td>
            </tr>
            <tr>
              <td>
                <code>answer-guide.md</code>
              </td>
              <td>Optional reference answers shown under the Quiz tab.</td>
            </tr>
            <tr>
              <td>
                <code>interview.md</code>
              </td>
              <td>Optional interview prep tab.</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        Without an <code>outline.md</code> alongside them, these companion files
        open as ordinary Markdown.
      </p>
      <h2>Import existing progress</h2>
      <p>
        Any CSV can seed progress when it includes one of these header
        combinations. Saved browser progress takes precedence when you reopen
        the same ZIP.
      </p>
      <ul>
        <li>
          <code>ID,Status</code> matches checklist IDs. Use{" "}
          <code>Completed</code> to mark a concept complete.
        </li>
        <li>
          <code>LessonPath,ReadStatus,QuizStatus</code> matches a lesson by its
          displayed outline path, such as <code>Frontend/HTML/outline.md</code>.
          Use <code>Viewed</code> or <code>Completed</code> for reading and{" "}
          <code>Completed</code> for a finished quiz. Include either status
          column or both.
        </li>
      </ul>
      <h2>Archive limits</h2>
      <ul>
        <li>
          {archiveLimits.upload / 1024 ** 2} MiB per ZIP and{" "}
          {archiveLimits.entries.toLocaleString("en-US")} total entries.
        </li>
        <li>
          Document reader limits: {archiveLimits.previews} previewable files,{" "}
          {archiveLimits.entry / 1024} KiB per file, and{" "}
          {archiveLimits.total / 1024 ** 2} MiB of uncompressed preview content
          in total.
        </li>
        <li>
          Use unique relative paths with forward slashes. Avoid drive letters,
          absolute paths, and parent-directory segments.
        </li>
      </ul>
    </main>
  );
}
