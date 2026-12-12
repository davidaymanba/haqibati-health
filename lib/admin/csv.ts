/**
 * CSV for admin exports. Opens in Excel with Arabic intact (UTF-8 BOM, CRLF), and cells that a
 * spreadsheet would run as a formula (= + - @, tab, CR) are prefixed with ' (CSV injection).
 */
export type CsvValue = string | number | boolean | Date | null | undefined;

export function csvCell(value: CsvValue): string {
  if (value === null || value === undefined) return "";
  let text = value instanceof Date ? value.toISOString() : String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function csvRow(values: CsvValue[]): string {
  return values.map(csvCell).join(",") + "\r\n";
}

export const CSV_BOM = "﻿";

export function toCsv(header: string[], rows: CsvValue[][]): string {
  return CSV_BOM + csvRow(header) + rows.map(csvRow).join("");
}
