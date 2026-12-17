// Game show letters: the checks the dashboard runs on names, types and uploaded lists
// before it asks n8n to make any letter. No AI is involved anywhere in this flow.
// The n8n workflow runs the same name checks again (n8n/game-show/nodes/read-request.js);
// tests/game-show-rules.test.mjs keeps the two in step.
import { NAME_LIMIT_EM, NAME_WIDTH_GROUPS } from "./gameShowNameWidths.js";

export const GROUP_SIZE = 20; // letters made per request; the workflow refuses more
export const MAX_FILE_ROWS = 500; // letters in one uploaded list
export const MAX_NAME_CHARS = 60;
export const PACKAGE_LABEL = { standard: "Standard", vip: "VIP" };

const NAME_WIDTHS = new Map();
for (const [width, chars] of NAME_WIDTH_GROUPS) for (const ch of chars) NAME_WIDTHS.set(ch, width);

export function nameWidthEm(name) {
  let total = 0;
  for (const ch of name) total += NAME_WIDTHS.has(ch) ? NAME_WIDTHS.get(ch) : 1;
  return total;
}

// Control and invisible characters (zero-width spaces, direction marks, line separators) become a plain space.
const INVISIBLE = new RegExp(
  `[${["0000-001F", "007F-009F", "200B-200F", "2028-202F", "2060", "FEFF"]
    .map((range) => range.split("-").map((hex) => String.fromCharCode(parseInt(hex, 16))).join("-"))
    .join("")}]`,
  "g",
);

export function cleanCastName(value) {
  return String(value ?? "")
    .normalize("NFC")
    .replace(INVISIBLE, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Returns "" when the name can go on a letter, otherwise the reason in plain words.
export function nameProblem(value) {
  const name = cleanCastName(value);
  if (!name) return "The name is empty.";
  if (Array.from(name).length > MAX_NAME_CHARS) return `The name is longer than ${MAX_NAME_CHARS} characters.`;
  if (nameWidthEm(name) > NAME_LIMIT_EM) return "The name is too long to fit on one line of the letter.";
  return "";
}

// Not a reason to stop, only a reason to look twice.
export function nameWarning(value) {
  const name = cleanCastName(value);
  if (!name) return "";
  if (/\[|\]|cast name/i.test(name)) return "This looks like a placeholder, not a real name.";
  if (/@|https?:|www\./i.test(name)) return "This looks like an email or a link, not a name.";
  if (/\d/.test(name)) return "This name has a number in it. Please check it.";
  return "";
}

const TYPE_FILLER = /\b(the|game|show|shows|gameshow|package|packages|letter|letters|version|tier|level|type|acceptance)\b/g;

// "VIP", "v.i.p", "VIP package" -> "vip"; "Standard", "std", "standard letter" -> "standard"; anything else -> "".
export function normalizeType(value) {
  const text = String(value ?? "")
    .toLowerCase()
    .replace(/v\.?\s?i\.?\s?p\.?/g, "vip")
    .replace(TYPE_FILLER, " ")
    .replace(/[^a-z]+/g, " ")
    .trim();
  if (text === "vip") return "vip";
  if (text === "standard" || text === "std") return "standard";
  return "";
}

export function typeProblem(typeRaw, pkg) {
  if (pkg === "standard" || pkg === "vip") return "";
  const raw = String(typeRaw ?? "").trim();
  if (!raw) return "The type is missing. Choose Standard or VIP.";
  return `"${raw.slice(0, 30)}" is not a type. Choose Standard or VIP.`;
}

// ---- reading an uploaded file -------------------------------------------------------------

// CSV files saved by Excel are often not UTF-8, so accents would break if we assumed it.
export function decodeText(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (b.length >= 3 && b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) return new TextDecoder("utf-8").decode(b.subarray(3));
  if (b.length >= 2 && b[0] === 0xff && b[1] === 0xfe) return new TextDecoder("utf-16le").decode(b.subarray(2));
  if (b.length >= 2 && b[0] === 0xfe && b[1] === 0xff) return new TextDecoder("utf-16be").decode(b.subarray(2));
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(b);
  } catch {
    return new TextDecoder("windows-1252").decode(b);
  }
}

function guessDelimiter(text) {
  const firstLine = text.split(/\r\n|\n|\r/).find((line) => line.trim()) || "";
  const counts = { ",": 0, ";": 0, "\t": 0 };
  let quoted = false;
  for (const ch of firstLine) {
    if (ch === '"') quoted = !quoted;
    else if (!quoted && ch in counts) counts[ch] += 1;
  }
  if (counts["\t"] > 0 && counts["\t"] >= counts[","] && counts["\t"] >= counts[";"]) return "\t";
  return counts[";"] > counts[","] ? ";" : ",";
}

// Small CSV reader: quoted cells, doubled quotes, line breaks inside quotes, comma / semicolon / tab.
export function parseDelimited(text) {
  const source = String(text ?? "");
  if (source.charCodeAt(0) === 0xfeff) return parseDelimited(source.slice(1));
  const delimiter = guessDelimiter(source);
  const table = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (quoted) {
      if (ch === '"') {
        if (source[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"' && cell.trim() === "") {
      cell = "";
      quoted = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && source[i + 1] === "\n") i += 1;
      row.push(cell);
      table.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    table.push(row);
  }
  return table;
}

const NAME_HEADINGS = [
  "cast name", "cast names", "name", "names", "full name", "cast", "cast member", "cast member name",
  "prospect", "prospect name", "client", "client name", "customer", "customer name", "buyer", "buyer name",
];
const TYPE_HEADINGS = [
  "type", "types", "package", "package type", "letter", "letter type", "version", "tier", "level",
  "game show type", "game show package", "product", "standard vip", "standard or vip",
];
const headingKey = (value) => String(value ?? "").toLowerCase().replace(/[^a-z]+/g, " ").trim();

// Turns the raw table from a CSV or Excel file into letter rows.
// Finds the "Cast Name" and "Type" columns by their headings, or, when the file has no headings,
// by looking at which column holds only Standard / VIP.
export function tableToRows(table) {
  const lines = (Array.isArray(table) ? table : [])
    .map((cells, index) => ({
      line: index + 1,
      cells: (Array.isArray(cells) ? cells : []).map((cell) => (cell === null || cell === undefined ? "" : String(cell))),
    }))
    .filter((entry) => entry.cells.some((cell) => cleanCastName(cell)));
  if (!lines.length) return { rows: [], error: "This file is empty.", hadHeadings: false };

  let nameCol = -1;
  let typeCol = -1;
  let dataStart = 0;
  let hadHeadings = false;
  for (let i = 0; i < Math.min(lines.length, 5); i += 1) {
    const keys = lines[i].cells.map(headingKey);
    const n = keys.findIndex((key) => NAME_HEADINGS.includes(key));
    const t = keys.findIndex((key) => TYPE_HEADINGS.includes(key));
    if (n !== -1 && t !== -1 && n !== t) {
      nameCol = n;
      typeCol = t;
      dataStart = i + 1;
      hadHeadings = true;
      break;
    }
    if (n !== -1 || t !== -1) {
      // Only one of the two headings was found. Use it, and work the other column out from the data.
      const others = lines.slice(i + 1);
      const width = Math.max(...lines.map((entry) => entry.cells.length));
      if (t === -1) {
        const candidates = [];
        for (let c = 0; c < width; c += 1) {
          if (c === n) continue;
          const filled = others.map((entry) => entry.cells[c] || "").filter((cell) => cell.trim());
          if (filled.length && filled.filter((cell) => normalizeType(cell)).length / filled.length >= 0.8) candidates.push(c);
        }
        if (candidates.length !== 1) {
          return { rows: [], error: 'I found the "Cast Name" column but not the "Type" column. Please add a column with the heading Type, holding Standard or VIP.', hadHeadings: true };
        }
        nameCol = n;
        typeCol = candidates[0];
      } else {
        const candidates = [];
        for (let c = 0; c < width; c += 1) {
          if (c === t) continue;
          if (others.some((entry) => cleanCastName(entry.cells[c]))) candidates.push(c);
        }
        if (candidates.length !== 1) {
          return { rows: [], error: 'I found the "Type" column but not the "Cast Name" column. Please add a column with the heading Cast Name.', hadHeadings: true };
        }
        nameCol = candidates[0];
        typeCol = t;
      }
      dataStart = i + 1;
      hadHeadings = true;
      break;
    }
  }

  if (nameCol === -1) {
    // No headings at all: the type column is the one that holds only Standard / VIP.
    const width = Math.max(...lines.map((entry) => entry.cells.length));
    const used = [];
    const typeLike = [];
    for (let c = 0; c < width; c += 1) {
      const filled = lines.map((entry) => entry.cells[c] || "").filter((cell) => cleanCastName(cell));
      if (!filled.length) continue;
      used.push(c);
      if (filled.filter((cell) => normalizeType(cell)).length / filled.length >= 0.8) typeLike.push(c);
    }
    if (used.length !== 2 || typeLike.length !== 1) {
      return {
        rows: [],
        error: 'I could not tell which column is the name and which is the type. Please put the headings Cast Name and Type in the first row.',
        hadHeadings: false,
      };
    }
    typeCol = typeLike[0];
    nameCol = used.find((c) => c !== typeCol);
  }

  const rows = [];
  for (const entry of lines.slice(dataStart)) {
    const castName = cleanCastName(entry.cells[nameCol]);
    const typeRaw = String(entry.cells[typeCol] ?? "").replace(/\s+/g, " ").trim();
    if (!castName && !typeRaw) continue;
    rows.push({ line: entry.line, cast_name: castName, type_raw: typeRaw, package: normalizeType(typeRaw) });
  }
  if (!rows.length) return { rows: [], error: "The file has headings but no names under them.", hadHeadings };
  if (rows.length > MAX_FILE_ROWS) {
    return {
      rows: [],
      error: `This file has ${rows.length} names. One file can hold up to ${MAX_FILE_ROWS}. Please split it into smaller files.`,
      hadHeadings,
    };
  }
  return { rows, error: "", hadHeadings };
}

// ---- checking the list --------------------------------------------------------------------

// For every row: `problem` (must be fixed before letters are made) and `warning` (please look twice).
export function checkRows(rows) {
  const seen = new Map();
  rows.forEach((row, index) => {
    const key = cleanCastName(row.cast_name).toLowerCase();
    if (!key) return;
    if (!seen.has(key)) seen.set(key, []);
    seen.get(key).push(index);
  });
  return rows.map((row, index) => {
    const problem = nameProblem(row.cast_name) || typeProblem(row.type_raw, row.package);
    let warning = "";
    const same = (seen.get(cleanCastName(row.cast_name).toLowerCase()) || []).filter((other) => other !== index);
    if (same.length) {
      const twin = same.find((other) => rows[other].package === row.package);
      warning =
        twin !== undefined
          ? `Same name and type as row ${twin + 1}. Two identical letters will be made.`
          : `This name is also in row ${same[0] + 1} with a different type.`;
    }
    return { problem, warning: warning || nameWarning(row.cast_name) };
  });
}

export function countRows(rows) {
  const checks = checkRows(rows);
  return {
    total: rows.length,
    standard: rows.filter((row) => row.package === "standard").length,
    vip: rows.filter((row) => row.package === "vip").length,
    problems: checks.filter((check) => check.problem).length,
    warnings: checks.filter((check) => !check.problem && check.warning).length,
  };
}

export function splitIntoGroups(items, size = GROUP_SIZE) {
  const groups = [];
  for (let i = 0; i < items.length; i += size) groups.push(items.slice(i, i + size));
  return groups;
}

// "62 letters" -> "4 groups (20, 20, 20, 2)"
export function describeGroups(total, size = GROUP_SIZE) {
  const sizes = [];
  for (let left = total; left > 0; left -= size) sizes.push(Math.min(size, left));
  return { count: sizes.length, sizes };
}

// ---- ids ---------------------------------------------------------------------------------

// One id per batch. The workflow tags every letter with it, which is how a repeated request
// finds the letters that already exist instead of making them twice.
export function makeBatchId(date = new Date(), randomHex = "") {
  const stamp = date.toISOString().replace(/[-:T]/g, "").slice(0, 14);
  let tail = String(randomHex || "").replace(/[^a-f0-9]/gi, "").slice(0, 8).toLowerCase();
  while (tail.length < 8) tail += Math.floor(Math.random() * 16).toString(16);
  return `gs-${stamp}-${tail}`;
}

export function randomHex(length = 8) {
  try {
    const bytes = new Uint8Array(Math.ceil(length / 2));
    globalThis.crypto.getRandomValues(bytes);
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("").slice(0, length);
  } catch {
    return "";
  }
}

export const rowIdFor = (index) => `r${String(index + 1).padStart(3, "0")}`;

// ---- the list she downloads at the end -----------------------------------------------------

const BOM = String.fromCharCode(0xfeff); // tells Excel the file is UTF-8, so accents survive

function csvCell(value) {
  let text = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`; // never let a spreadsheet run a cell as a formula
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function resultsCsv(rows) {
  const lines = [["Cast Name", "Type", "Status", "Google Doc", "PDF"]];
  for (const row of rows) {
    lines.push([
      row.cast_name,
      PACKAGE_LABEL[row.package] || "",
      row.doc_url ? "Made" : row.error ? `Not made: ${row.error}` : "Not made",
      row.doc_url || "",
      row.pdf_url || "",
    ]);
  }
  return `${BOM}${lines.map((line) => line.map(csvCell).join(",")).join("\r\n")}\r\n`;
}

export const EXAMPLE_CSV = "Cast Name,Type\r\nJane Example,Standard\r\nJohn Example,VIP\r\n";
