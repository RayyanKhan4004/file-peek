"use client";

import { useMemo, useState } from "react";
import { parseCsv } from "@/lib/csv";
import { Button } from "./ui/button";

const pageSize = 25;

export function CsvPreview({ text }: { text: string }) {
  const [page, setPage] = useState(0);
  const parsed = useMemo(() => {
    try {
      return parseCsv(text);
    } catch {
      return null;
    }
  }, [text]);

  if (!parsed || parsed.some((row) => row.length > 50)) {
    return <pre className="text-preview">{text}</pre>;
  }

  const [header, ...rows] = parsed;
  if (!header) return <p>This CSV is empty.</p>;
  const columns = rows.reduce(
    (max, row) => Math.max(max, row.length),
    header.length,
  );
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const start = page * pageSize;

  return (
    <section aria-label="CSV preview">
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {Array.from({ length: columns }, (_, index) => (
                <th key={index} scope="col">
                  {header[index] || "Column " + (index + 1)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(start, start + pageSize).map((row, index) => (
              <tr key={index}>
                {Array.from({ length: columns }, (_, cell) => (
                  <td key={cell}>{row[cell]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="viewer-pagination">
        <Button
          variant="secondary"
          disabled={!page}
          onClick={() => setPage(page - 1)}
        >
          Previous rows
        </Button>
        <span>
          Page {page + 1} of {pageCount}
        </span>
        <Button
          variant="secondary"
          disabled={page + 1 >= pageCount}
          onClick={() => setPage(page + 1)}
        >
          Next rows
        </Button>
      </div>
    </section>
  );
}
