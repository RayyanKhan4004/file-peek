export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < text.length; index++) {
    const character = text[index];
    if (character === '"') {
      if (quoted && text[index + 1] === '"') {
        field += '"';
        index++;
      } else if (quoted || !field) {
        quoted = !quoted;
      } else {
        field += character;
      }
    } else if (
      !quoted &&
      (character === "," || character === "\n" || character === "\r")
    ) {
      row.push(field);
      field = "";
      if (character !== ",") {
        if (character === "\r" && text[index + 1] === "\n") index++;
        rows.push(row);
        row = [];
      }
    } else {
      field += character;
    }
  }

  if (quoted) throw new Error("This CSV has an unclosed quoted field.");
  if (row.length || field) rows.push([...row, field]);
  return rows;
}

export function writeCsv(rows: string[][]) {
  return rows
    .map((row) =>
      row.map((value) => '"' + value.replaceAll('"', '""') + '"').join(","),
    )
    .join("\r\n");
}
