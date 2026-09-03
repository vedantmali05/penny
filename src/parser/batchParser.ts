import { evaluateExpression, type ParsedExpression } from './evaluator';

export interface ParsedLine {
  lineNumber: number;
  rawText: string;
  parsed: ParsedExpression;
  dateHeader?: string;
  timestamp?: number;
}

export interface ParsedBatchGroup {
  dateHeader: string;
  timestamp: number;
  items: ParsedLine[];
}

/**
 * Checks if a line string is a date section header (e.g. "Sun, Aug 30, 2026" or "2026-08-30").
 */
export function isDateHeader(line: string): boolean {
  const trimmed = line.trim();
  // Matching format "Sun, Aug 30, 2026" or "Aug 30, 2026" or "2026-08-30"
  const datePattern = /^([A-Za-z]{3},\s+)?[A-Za-z]{3}\s+\d{1,2},\s+\d{4}$/;
  const isoPattern = /^\d{4}-\d{2}-\d{2}$/;
  return datePattern.test(trimmed) || isoPattern.test(trimmed);
}

/**
 * Parses multi-line text input into date-grouped batch items.
 */
export function parseBatch(rawText: string): ParsedBatchGroup[] {
  const lines = rawText.split(/\r?\n/);
  const groups: ParsedBatchGroup[] = [];

  let currentDateHeader = 'Today';
  let currentTimestamp = Date.now();
  let currentItems: ParsedLine[] = [];

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i].trim();
    if (!rawLine) continue;

    if (isDateHeader(rawLine)) {
      if (currentItems.length > 0) {
        groups.push({
          dateHeader: currentDateHeader,
          timestamp: currentTimestamp,
          items: currentItems,
        });
        currentItems = [];
      }
      currentDateHeader = rawLine;
      const parsedDate = Date.parse(rawLine);
      currentTimestamp = isNaN(parsedDate) ? Date.now() : parsedDate;
    } else {
      const parsed = evaluateExpression(rawLine);
      currentItems.push({
        lineNumber: i + 1,
        rawText: rawLine,
        parsed,
        dateHeader: currentDateHeader,
        timestamp: currentTimestamp,
      });
    }
  }

  if (currentItems.length > 0) {
    groups.push({
      dateHeader: currentDateHeader,
      timestamp: currentTimestamp,
      items: currentItems,
    });
  }

  return groups;
}
