import type { ItemCreate } from "@/types";
import { parseDateInput } from "@/utils/date";

export interface ParsedTemplate {
  groupName: string;
  items: ItemCreate[];
  tax?: { mode: "percentage" | "value"; percent: number; value: number };
  discount?: {
    mode: "percentage" | "value";
    percent: number;
    value: number;
  };
}

export interface ParseError {
  line: number;
  message: string;
}

export type ParseResult =
  | { success: true; data: ParsedTemplate }
  | { success: false; errors: ParseError[] };

const TAX_DISCOUNT_REGEX =
  /^(tax|discount)\s+is\s+(\d+(?:\.\d+)?)\s*(rs|%)\s*\.?$/i;

const ITEM_REGEX =
  /^(\d+(?:\.\d+)?)\s+for\s+(.+?)\s+paid\s+by\s+(.+?)\s+on\s+(.+?)\.?$/i;

const ITEM_NO_PAYER_REGEX =
  /^(\d+(?:\.\d+)?)\s+for\s+(.+?)\s+on\s+(.+?)\.?$/i;

const DEFAULT_PAYER_REGEX = /^paid\s+by\s+(.+)$/i;

const DATE_LINE_REGEX = /^date\s+is\s+(.+?)\.?$/i;

// Trailing "at DD/MM[/YYYY]" on an item line overrides the default date
const ITEM_DATE_SUFFIX_REGEX =
  /\s+at\s+(\d{1,2}[/.-]\d{1,2}(?:[/.-]\d{2,4})?)\s*\.?$/i;

/** Split a trailing "at <date>" off an item line, if present. */
function extractItemDate(text: string): { text: string; dateRaw?: string } {
  const match = ITEM_DATE_SUFFIX_REGEX.exec(text);
  if (!match) return { text };
  return { text: text.slice(0, match.index), dateRaw: match[1] };
}

function findFriend(name: string, friends: string[]): string | null {
  const trimmed = name.trim();
  const match = friends.find(
    (f) => f.toLowerCase() === trimmed.toLowerCase()
  );
  return match ?? null;
}

export type ItemsParseResult =
  | { success: true; data: ItemCreate[] }
  | { success: false; errors: ParseError[] };

export function parseItemLines(
  text: string,
  friends: string[],
  defaultPayer?: string
): ItemsParseResult {
  const rawLines = text.split("\n");
  const lines: { text: string; originalIndex: number }[] = [];

  for (let i = 0; i < rawLines.length; i++) {
    const trimmed = rawLines[i].trim();
    if (trimmed.length > 0) {
      lines.push({ text: trimmed, originalIndex: i + 1 });
    }
  }

  if (lines.length === 0) {
    return { success: false, errors: [{ line: 1, message: "Template is empty" }] };
  }

  const errors: ParseError[] = [];
  const items: ItemCreate[] = [];
  let resolvedDefaultPayer = defaultPayer;
  let defaultDate: string | undefined;

  for (const line of lines) {
    const defaultPayerMatch = DEFAULT_PAYER_REGEX.exec(line.text);
    if (defaultPayerMatch) {
      const payerName = defaultPayerMatch[1].trim();
      const resolved = findFriend(payerName, friends);
      if (!resolved) {
        errors.push({
          line: line.originalIndex,
          message: `Default payer "${payerName}" is not a friend in this trip`,
        });
      } else {
        resolvedDefaultPayer = resolved;
      }
      continue;
    }

    const dateLineMatch = DATE_LINE_REGEX.exec(line.text);
    if (dateLineMatch) {
      const parsed = parseDateInput(dateLineMatch[1]);
      if (!parsed.ok) {
        errors.push({ line: line.originalIndex, message: parsed.message });
      } else {
        defaultDate = parsed.date;
      }
      continue;
    }

    const { text: itemText, dateRaw } = extractItemDate(line.text);
    let date = defaultDate;
    if (dateRaw) {
      const parsed = parseDateInput(dateRaw);
      if (!parsed.ok) {
        errors.push({ line: line.originalIndex, message: parsed.message });
        continue;
      }
      date = parsed.date;
    }

    const match = ITEM_REGEX.exec(itemText);
    const matchNoPayer = !match ? ITEM_NO_PAYER_REGEX.exec(itemText) : null;

    if (!match && !matchNoPayer) {
      errors.push({
        line: line.originalIndex,
        message: `Could not parse item. Expected format: "amount for friends paid by payer on itemName" or "amount for friends on itemName"`,
      });
      continue;
    }

    let amount: number;
    let splitRaw: string;
    let payerRaw: string;
    let itemName: string;

    if (match) {
      amount = parseFloat(match[1]);
      splitRaw = match[2].trim();
      payerRaw = match[3].trim();
      itemName = match[4].trim();
    } else {
      amount = parseFloat(matchNoPayer![1]);
      splitRaw = matchNoPayer![2].trim();
      itemName = matchNoPayer![3].trim();
      if (!resolvedDefaultPayer) {
        errors.push({
          line: line.originalIndex,
          message: `No "paid by" specified and no default payer set. Add a "paid by <name>" line before items.`,
        });
        continue;
      }
      payerRaw = resolvedDefaultPayer;
    }

    if (amount <= 0) {
      errors.push({ line: line.originalIndex, message: "Amount must be greater than 0" });
      continue;
    }

    if (!itemName) {
      errors.push({ line: line.originalIndex, message: "Item name is required after \"on\"" });
      continue;
    }

    const payer = findFriend(payerRaw, friends);
    if (!payer) {
      errors.push({
        line: line.originalIndex,
        message: `"${payerRaw}" is not a friend in this trip`,
      });
      continue;
    }

    let splitAmong: string[];
    if (splitRaw.toLowerCase() === "all") {
      splitAmong = [...friends];
    } else {
      const names = splitRaw.split(",").map((n) => n.trim());
      splitAmong = [];
      let hasError = false;
      for (const name of names) {
        const resolved = findFriend(name, friends);
        if (!resolved) {
          errors.push({
            line: line.originalIndex,
            message: `"${name}" is not a friend in this trip`,
          });
          hasError = true;
        } else {
          splitAmong.push(resolved);
        }
      }
      if (hasError) continue;
    }

    items.push({
      name: itemName,
      amount,
      paidBy: payer,
      splitAmong,
      ...(date && { date }),
    });
  }

  if (errors.length > 0) {
    return { success: false, errors };
  }

  return { success: true, data: items };
}

export function parseExpenseTemplate(
  text: string,
  friends: string[],
  tripDefaultPayer?: string
): ParseResult {
  const rawLines = text.split("\n");
  const lines: { text: string; originalIndex: number }[] = [];

  for (let i = 0; i < rawLines.length; i++) {
    const trimmed = rawLines[i].trim();
    if (trimmed.length > 0) {
      lines.push({ text: trimmed, originalIndex: i + 1 });
    }
  }

  if (lines.length === 0) {
    return { success: false, errors: [{ line: 1, message: "Template is empty" }] };
  }

  const groupName = lines[0].text;
  if (lines.length < 2) {
    return {
      success: false,
      errors: [{ line: 1, message: "Template must have at least a group name and one item" }],
    };
  }

  // Optional "paid by <name>" and "date is <date>" header lines after the title
  let defaultPayer: string | undefined;
  let defaultDate: string | undefined;
  let itemStartIndex = 1;

  while (itemStartIndex < lines.length) {
    const headerLine = lines[itemStartIndex];

    const defaultPayerMatch = DEFAULT_PAYER_REGEX.exec(headerLine.text);
    if (defaultPayerMatch && !defaultPayer) {
      const payerName = defaultPayerMatch[1].trim();
      const resolved = findFriend(payerName, friends);
      if (!resolved) {
        return {
          success: false,
          errors: [{
            line: headerLine.originalIndex,
            message: `Default payer "${payerName}" is not a friend in this trip`,
          }],
        };
      }
      defaultPayer = resolved;
      itemStartIndex++;
      continue;
    }

    const dateLineMatch = DATE_LINE_REGEX.exec(headerLine.text);
    if (dateLineMatch && !defaultDate) {
      const parsed = parseDateInput(dateLineMatch[1]);
      if (!parsed.ok) {
        return {
          success: false,
          errors: [{ line: headerLine.originalIndex, message: parsed.message }],
        };
      }
      defaultDate = parsed.date;
      itemStartIndex++;
      continue;
    }

    break;
  }

  if (!defaultPayer && tripDefaultPayer && friends.includes(tripDefaultPayer)) {
    defaultPayer = tripDefaultPayer;
  }

  // Parse tax/discount lines from the end
  let tax: ParsedTemplate["tax"] = undefined;
  let discount: ParsedTemplate["discount"] = undefined;
  let itemEndIndex = lines.length;

  for (let i = lines.length - 1; i >= itemStartIndex; i--) {
    const match = TAX_DISCOUNT_REGEX.exec(lines[i].text);
    if (!match) break;

    const keyword = match[1].toLowerCase();
    const amount = parseFloat(match[2]);
    const unit = match[3].toLowerCase();

    if (keyword === "tax") {
      if (tax) {
        return {
          success: false,
          errors: [{ line: lines[i].originalIndex, message: "Duplicate tax line" }],
        };
      }
      tax = {
        mode: unit === "%" ? "percentage" : "value",
        percent: unit === "%" ? amount : 0,
        value: unit === "rs" ? amount : 0,
      };
    } else {
      if (discount) {
        return {
          success: false,
          errors: [{ line: lines[i].originalIndex, message: "Duplicate discount line" }],
        };
      }
      discount = {
        mode: unit === "%" ? "percentage" : "value",
        percent: unit === "%" ? amount : 0,
        value: unit === "rs" ? amount : 0,
      };
    }

    itemEndIndex = i;
  }

  // Parse item lines
  const errors: ParseError[] = [];
  const items: ItemCreate[] = [];
  const itemLines = lines.slice(itemStartIndex, itemEndIndex);

  if (itemLines.length === 0) {
    errors.push({ line: lines[0].originalIndex, message: "No item lines found" });
    return { success: false, errors };
  }

  for (const line of itemLines) {
    const { text: itemText, dateRaw } = extractItemDate(line.text);
    let date = defaultDate;
    if (dateRaw) {
      const parsed = parseDateInput(dateRaw);
      if (!parsed.ok) {
        errors.push({ line: line.originalIndex, message: parsed.message });
        continue;
      }
      date = parsed.date;
    }

    const match = ITEM_REGEX.exec(itemText);
    const matchNoPayer = !match ? ITEM_NO_PAYER_REGEX.exec(itemText) : null;

    if (!match && !matchNoPayer) {
      errors.push({
        line: line.originalIndex,
        message: `Could not parse item. Expected format: "amount for friends paid by payer on itemName" or "amount for friends on itemName"`,
      });
      continue;
    }

    let amount: number;
    let splitRaw: string;
    let payerRaw: string;
    let itemName: string;

    if (match) {
      amount = parseFloat(match[1]);
      splitRaw = match[2].trim();
      payerRaw = match[3].trim();
      itemName = match[4].trim();
    } else {
      amount = parseFloat(matchNoPayer![1]);
      splitRaw = matchNoPayer![2].trim();
      itemName = matchNoPayer![3].trim();
      if (!defaultPayer) {
        errors.push({
          line: line.originalIndex,
          message: `No "paid by" specified and no default payer set. Add "paid by <name>" after the title.`,
        });
        continue;
      }
      payerRaw = defaultPayer;
    }

    if (amount <= 0) {
      errors.push({ line: line.originalIndex, message: "Amount must be greater than 0" });
      continue;
    }

    if (!itemName) {
      errors.push({ line: line.originalIndex, message: "Item name is required after \"on\"" });
      continue;
    }

    // Resolve paidBy
    const payer = findFriend(payerRaw, friends);
    if (!payer) {
      errors.push({
        line: line.originalIndex,
        message: `"${payerRaw}" is not a friend in this trip`,
      });
      continue;
    }

    // Resolve splitAmong
    let splitAmong: string[];
    if (splitRaw.toLowerCase() === "all") {
      splitAmong = [...friends];
    } else {
      const names = splitRaw.split(",").map((n) => n.trim());
      splitAmong = [];
      let hasError = false;
      for (const name of names) {
        const resolved = findFriend(name, friends);
        if (!resolved) {
          errors.push({
            line: line.originalIndex,
            message: `"${name}" is not a friend in this trip`,
          });
          hasError = true;
        } else {
          splitAmong.push(resolved);
        }
      }
      if (hasError) continue;
    }

    items.push({
      name: itemName,
      amount,
      paidBy: payer,
      splitAmong,
      ...(date && { date }),
    });
  }

  if (errors.length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    data: { groupName, items, tax, discount },
  };
}
