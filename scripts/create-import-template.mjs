// Builds public/shelf-import-template.xlsx. Run with: node scripts/create-import-template.mjs
import ExcelJS from "exceljs";

const columns = [
  ["Title", 32], ["Shelf", 12], ["Format", 14], ["Subtitle", 24], ["Authors", 24],
  ["Description", 40], ["Categories", 24], ["ISBN", 16], ["Cover image URL", 30], ["Page count", 11],
  ["Publisher", 20], ["Published date", 15], ["Start date", 13], ["End date", 13], ["Rating", 14], ["Comments", 40],
];
const lists = {
  Shelf: ["Reading", "Wish list", "Finished", "DNF"],
  Format: ["Paper", "E-book", "Audio", "Library loan"],
  Rating: ["Masterpiece", "Great", "Good", "Average", "Appalling"],
};

const workbook = new ExcelJS.Workbook();
workbook.creator = "Shelf";
const sheet = workbook.addWorksheet("Books", { views: [{ state: "frozen", ySplit: 1 }] });
sheet.columns = columns.map(([header, width]) => ({ header, key: header, width }));

const head = sheet.getRow(1);
head.font = { bold: true, color: { argb: "FFFFFFFF" } };
head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF8A1A45" } };

sheet.addRow({
  Title: "The Night Garden", Shelf: "Finished", Format: "Paper", Authors: "R. Ellery",
  Categories: "Fantasy, Literary fiction", "Page count": 342, "Start date": "2026-01-04",
  "End date": "2026-01-20", Rating: "Great", Comments: "Example row. Delete it before importing.",
});

const lastRow = 1000;
for (const [heading, values] of Object.entries(lists)) {
  const col = sheet.getColumn(heading).letter;
  for (let r = 2; r <= lastRow; r++) {
    sheet.getCell(`${col}${r}`).dataValidation = {
      type: "list", allowBlank: heading === "Rating", formulae: [`"${values.join(",")}"`],
      showErrorMessage: true, errorTitle: `Choose a ${heading.toLowerCase()}`, error: `Use one of: ${values.join(", ")}.`,
    };
  }
}
for (const heading of ["Published date", "Start date", "End date"]) {
  const col = sheet.getColumn(heading).letter;
  for (let r = 2; r <= lastRow; r++) {
    const cell = sheet.getCell(`${col}${r}`);
    cell.numFmt = "@"; // Keep dates as typed text (YYYY-MM-DD).
  }
}

const help = workbook.addWorksheet("How to fill this in");
help.getColumn(1).width = 100;
[
  "Shelf import template",
  "",
  "Required columns: Title, Shelf, Format.",
  "Shelf: Reading, Wish list, Finished or DNF. Format: Paper, E-book, Audio or Library loan.",
  "Separate several authors or categories with commas.",
  "Write dates as YYYY-MM-DD, for example 2026-01-20.",
  "Rating: Masterpiece, Great, Good, Average or Appalling (optional).",
  "Delete the example row, then upload this file on your Account page.",
].forEach((line, i) => {
  const cell = help.getCell(`A${i + 1}`);
  cell.value = line;
  if (i === 0) cell.font = { bold: true, size: 14 };
});

await workbook.xlsx.writeFile("public/shelf-import-template.xlsx");
console.log("Wrote public/shelf-import-template.xlsx");
