import { Fragment, type ReactNode } from "react";

type MarkdownProps = {
  conceptStatus?: (id: string) => boolean | undefined;
  text: string;
  path: string;
  openDocument: (path: string) => boolean;
};

function blocks(text: string) {
  const result: string[] = [];
  let lines: string[] = [];
  let fenced = false;
  function flush() {
    if (lines.length) result.push(lines.join("\n"));
    lines = [];
  }

  for (const line of text.split("\n")) {
    if (/^```/.test(line)) {
      if (fenced && /^```\s*$/.test(line)) {
        lines.push(line);
        flush();
        fenced = false;
      } else if (!fenced) {
        flush();
        lines.push(line);
        fenced = true;
      } else {
        lines.push(line);
      }
    } else if (fenced || line.trim()) {
      lines.push(line);
    } else {
      flush();
    }
  }
  flush();
  return result;
}

export function headings(text: string) {
  return blocks(text).flatMap((block, index) =>
    block.startsWith("```")
      ? []
      : block.split("\n").flatMap((line, offset) => {
          const title = /^#{1,6}\s+(.+)$/.exec(line)?.[1];
          return title &&
            !(index === 0 && offset === 0 && line.startsWith("# "))
            ? [{ title, id: "heading-" + index + "-" + offset }]
            : [];
        }),
  );
}

function resolveDocument(path: string, href: string) {
  if (/^[/:\\]|[:\\]/.test(href)) return "";
  const parts = path.split("/").slice(0, -1);
  const target = decodeURIComponent(href.split("#")[0]);
  if (/[:\\\u0000-\u001f]/.test(target)) return "";
  for (const part of target.split("/")) {
    if (part === "..") {
      if (!parts.length) return "";
      parts.pop();
    } else if (part && part !== ".") {
      parts.push(part);
    }
  }
  return parts.join("/");
}

function inline(text: string, props: MarkdownProps): ReactNode[] {
  if (text.length > 8192) return [text];
  return text
    .split(/(`[^`]+`|\*\*[^*]+\*\*|!?\[[^\[\]]{0,512}\]\([^()]{1,2048}\))/g)
    .map((part, index) => {
      if (index % 2 === 0) return part;
      if (part.startsWith("`"))
        return <code key={index}>{part.slice(1, -1)}</code>;
      if (part.startsWith("**"))
        return <strong key={index}>{part.slice(2, -2)}</strong>;
      const link = /^(!?)\[([^\]]*)\]\(([^)]+)\)$/.exec(part);
      if (!link) return part;
      const [, image, label, href] = link;
      if (image) return label;
      try {
        if (/^https?:\/\//i.test(href)) {
          const url = new URL(href);
          return (
            <a
              key={index}
              href={url.href}
              target="_blank"
              rel="noopener noreferrer"
            >
              {label}
            </a>
          );
        }
        const target = resolveDocument(props.path, href);
        if (/\.(md|markdown|txt|csv)$/i.test(target)) {
          return (
            <button
              type="button"
              className="inline-link"
              key={index}
              onClick={(event) => {
                if (!props.openDocument(target)) {
                  event.currentTarget.disabled = true;
                  event.currentTarget.title =
                    "This file is not in the archive.";
                }
              }}
            >
              {label}
            </button>
          );
        }
      } catch {
        return label;
      }
      return label;
    });
}

export function Markdown(props: MarkdownProps) {
  if (props.text.split("\n", 10001).length > 10000)
    return <pre className="text-preview">{props.text}</pre>;
  return (
    <div className="markdown-body">
      {blocks(props.text).map((block, index) => {
        const lines = block.trimEnd().split("\n");
        if (block.startsWith("```")) {
          const end =
            lines.length > 1 && lines.at(-1)?.startsWith("```")
              ? -1
              : undefined;
          return (
            <pre key={index}>
              <code>{lines.slice(1, end).join("\n")}</code>
            </pre>
          );
        }
        if (props.conceptStatus) {
          for (let i = 0; i < lines.length; i++) {
            lines[i] = lines[i].replace(
              /^- \[ \] ([A-Za-z\d-]+):/,
              (marker, id: string) =>
                props.conceptStatus?.(id) ? "- [x] " + id + ":" : marker,
            );
          }
        }
        const items = lines.map((line) => /^(?:[-*]|\d+\.)\s+(.*)$/.exec(line));
        if (items.every((item) => item !== null)) {
          const List = /^\d/.test(lines[0]) ? "ol" : "ul";
          return (
            <List key={index}>
              {items.map((item, offset) => (
                <li key={offset}>{inline(item![1], props)}</li>
              ))}
            </List>
          );
        }
        if (
          lines.length >= 2 &&
          lines.every((line) => line.startsWith("|")) &&
          /^\|[ :|-]+$/.test(lines[1])
        ) {
          const cells = (line: string) =>
            line.replace(/^\||\|$/g, "").split("|");
          return (
            <div className="table-scroll" key={index}>
              <table>
                <thead>
                  <tr>
                    {cells(lines[0]).map((cell, column) => (
                      <th key={column}>{inline(cell.trim(), props)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {lines.slice(2).map((line, row) => (
                    <tr key={row}>
                      {cells(line).map((cell, column) => (
                        <td key={column}>{inline(cell.trim(), props)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        return (
          <Fragment key={index}>
            {lines.map((line, offset) => {
              const heading = /^(#{1,6})\s+(.+)$/.exec(line);
              if (!heading)
                return line.trim() && <p key={offset}>{inline(line, props)}</p>;
              if (index === 0 && offset === 0 && heading[1] === "#")
                return null;
              const Tag = ("h" + Math.max(2, heading[1].length)) as
                "h2" | "h3" | "h4" | "h5" | "h6";
              return (
                <Tag key={offset} id={"heading-" + index + "-" + offset}>
                  {inline(heading[2], props)}
                </Tag>
              );
            })}
          </Fragment>
        );
      })}
    </div>
  );
}
