# File Peek

File Peek opens ZIP archives in the browser so you can browse folders and preview Markdown, TXT, and CSV files. Optional lesson files enable quizzes and progress tracking.

## Tools

| Tool | Purpose |
| --- | --- |
| Next.js and React | App routes, static export, and the interactive reader |
| TypeScript | Strict checks for parser and UI code |
| Phosphor Icons | Navigation, buttons, loading indicators, and status icons |
| React PDF | Browser-generated PDF previews and downloads |
| Web Streams and DecompressionStream | Read stored or deflated ZIP entries in the browser |
| IndexedDB, Web Crypto, and localStorage | Save uploaded ZIPs, identify archives, and store progress per archive |

## Run locally

Use Node.js 22 LTS and npm. Open this folder in a terminal.

```powershell
npm install
npm run dev
```

Open http://localhost:3000. The viewer is also available at `/learn/`. The site includes a ZIP structure guide at `/zip-rules/` and storage details at `/privacy/`.

```powershell
npm run typecheck
npm run build
```

Deploy the resulting `out/` directory to a static web host. Use HTTPS so the browser can persist progress using an archive fingerprint.

## ZIP format

Drop one unencrypted ZIP onto the viewer or use **Choose ZIP**. Ordinary folders need no special structure. Use `outline.md` in a folder to enable the optional lesson features.

```text
MyArchive/
  README.md
  Frontend/
    HTML/
      outline.md
      quiz.md
      answer-guide.md
      interview.md
  notes.txt
  Progress.csv
```

- Markdown (`.md`, `.markdown`), TXT, and CSV files are supported. TXT is shown as text and CSV opens in a paginated table. All files and empty folders are listed. Other file types show metadata. The explorer indexes the ZIP in a worker and extracts selected text on demand. Choose Document reader for formatted documents, lessons and progress.
- Any folder may contain an `outline.md` lesson. Put optional `quiz.md`, `answer-guide.md`, and `interview.md` next to it. Use numbered prompts such as `1. Explain the difference between an element and a tag.`
- Use relative links between previewable files. Markdown supports headings, basic lists and tables, fenced code, and links. HTML remains text, and image references show their alternative text.
- Use Store or Deflate compression. Limits are 40 MiB compressed, 2,000 entries, 500 previewable files, 512 KiB per preview file, and 8 MiB of preview data in total.

### Saved archives

The viewer stores an exact copy of each uploaded ZIP in IndexedDB. Its SHA-256 ID comes from the ZIP bytes, so uploading the same file under a different name reuses the same archive. Different ZIP files can have the same filename and still keep separate progress.

The home page lists **Saved archives** and has an **Add ZIP** button. Click the File Peek name or the back arrow in the viewer to return home. Opening Document reader restores the last lesson or quiz tab. Refreshing an open viewer restores its archive when it was saved. Visiting `/learn/` directly opens the most recently used ZIP. Progress and quiz drafts are stored in localStorage under the archive ID. Earlier progress is picked up the first time you upload a ZIP you used in the previous version.

Storage is specific to the current browser profile and site address, including its port. Clearing site data removes the local copies and progress. The browser may reject storage when it is unavailable or full.

### Progress CSV

Include `Progress.csv` in the ZIP, or use any CSV filename with one of these header combinations. Header matching is case-insensitive. Extra columns are allowed.

| Headers | Behavior |
| --- | --- |
| `ID,Status` | Matches a concept checklist ID from `outline.md`. Complete, Completed, Done, and Mastered mark a concept complete. |
| `LessonPath,ReadStatus,QuizStatus` | Matches a lesson by its archive-relative `outline.md` path, such as `Frontend/HTML/outline.md`. The shared ZIP wrapper folder is omitted. Read statuses include Viewed and Completed. A Completed quiz status imports completion. |

The original curriculum CSV already uses the concept headers. For a new archive, start from `examples/Progress.csv` and fill the relevant columns. CSV progress supplies the starting state. Changes save when you leave an answer field, navigate between lessons or tabs, switch away from the page, or close it.

Use **Export progress** to preview or download a PDF, or download CSV results. The reports include reading status, quiz completion, answered question counts, and checklist totals. Quiz completion counts answered prompts and imported completed statuses. Open responses are self-reviewed.

If an older dev server reports a missing Phosphor package, stop that server and run `npm install` in this project folder before starting it again. Open the URL printed by the new dev server.

## Source map

| Path | Responsibility |
| --- | --- |
| `src/app/learn/` | Upload flow and reader state |
| `src/components/` | File tree, Markdown rendering, and reusable UI |
| `src/lib/archive.ts` | ZIP bounds, validation, and bounded decompression |
| `src/lib/archive-storage.ts` | Archive IDs, browser copies, and recent archive selection |
| `src/lib/curriculum.ts` | Document grouping and quiz parsing |
| `src/lib/progress.ts` | CSV imports, browser progress shape, and report data |
| `src/app/globals.css` | Responsive styles and palette |

## Using the archive explorer

1. Drop a ZIP or select a saved archive. Search by filename, extension or path.
2. Select a file to preview or download it. Expand a folder and choose **Select folder**, then **Download folder ZIP** to export its contents.
3. Use **Document reader** for lessons, saved quiz answers, formatted Markdown and CSV tables. Use **Export progress** for PDF and CSV reports.
4. Open **How to use File Peek and ZIP rules** on the home page for supported formats and limits.

Explorer text previews are limited to 512 KiB. Image, video and Windows executable metadata previews are limited to 16 MiB. File downloads and folder exports support up to 40 MiB expanded. Encrypted files can be listed but cannot be extracted.
