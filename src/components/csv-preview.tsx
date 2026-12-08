"use client";

import { useMemo, useState } from "react";
import { parseCsv } from "@/lib/csv";
import { Button } from "./ui/button";

const pageSize = 25;

export function CsvPreview({ text }: { text: string }) {
  const [page, setPage] = useState(0);
  const parsed = useMemo(() => {
    try {
      const rows = parseCsv(text);
      let columns = 0;
      for (const row of rows) {
        if (row.length > 50) return null;
        columns = Math.max(columns, row.length);
      }
      return { rows, columns };
    } catch {
      return null;
    }
  }, [text]);

  if (!parsed) {
    return <pre className="text-preview">{text}</pre>;
  }

  const { rows, columns } = parsed;
  const header = rows[0];
  if (!header) return <p>This CSV is empty.</p>;
  const pageCount = Math.max(1, Math.ceil((rows.length - 1) / pageSize));
  const currentPage = Math.min(page, pageCount - 1);
  const start = 1 + currentPage * pageSize;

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
          disabled={!currentPage}
          onClick={() => setPage(currentPage - 1)}
        >
          Previous rows
        </Button>
        <span>
          Page {currentPage + 1} of {pageCount}
        </span>
        <Button
          variant="secondary"
          disabled={currentPage + 1 >= pageCount}
          onClick={() => setPage(currentPage + 1)}
        >
          Next rows
        </Button>
      </div>
    </section>
  );
}
