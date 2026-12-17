// Game Show letters - Read Request
// Checks the request and builds the one "state" item that travels through the whole workflow.
// No AI and no transcript: a game show letter is a copy of a fixed master doc with the name filled in.
const CONFIG = {
  editorsParentFolderId: '1p5OoD3QlqhhHA0V0Eg02ZI4fkUQ13HwN', // "Client's PDFs Green Light Letter"
  repsParentFolderId: '1X_CY7Rx2CW0XYF9xk1i98cQkCi6qHcYq', // its "Reps" subfolder
  stagingFolderId: '1gzwAx4jrm0sGf9pxbHf6WHUF8l6phb7Y', // private; letters are built here, then moved out
  masters: {
    standard: '1SMaXxFpoSollXeX_Zxzsuk1DRe2bwRReN68cAoRYSxM',
    vip: '1FAGRIOegQv4G5gVAyDYdzNBO8GS1a_pUMIvtQroYgz4',
  },
};
const PACKAGE_LABEL = { standard: 'Standard', vip: 'VIP' };
const MAX_ROWS = 20; // letters made per request
const MAX_VERIFY_ROWS = 500;
const MAX_NAME_CHARS = 60;
const DEFAULT_EDITOR_NAME = 'Adedokun Adedoyin';

// Width of each character of the "Cast Name" line (Plus Jakarta Sans Bold 14pt), in em, measured from real
// letters on 2026-12-18 (see n8n/game-show/name-widths.json). The line holds 27.39 em after "Cast Name:  ".
// A name wider than NAME_LIMIT_EM would wrap onto a second line and push every page after it down,
// so it is refused instead. Characters that are not in the table count as 1 em (the widest normal case).
const NAME_LIMIT_EM = 26.5;
const NAME_WIDTH_GROUPS = [[0.178," "],[0.228,"\u00ed\u00ee\u00ef"],[0.252,"ijl"],[0.279,"I\u00cc\u00cd\u00ce\u00cf"],[0.288,"\u00ec"],[0.311,"'"],[0.357,",\u2018\u2019"],[0.371,"!"],[0.374,"r"],[0.378,".:\u00b7"],[0.379,"()"],[0.391,"f"],[0.393,"J"],[0.398,";"],[0.403,"1"],[0.413,"t"],[0.481,"z\u017e"],[0.506,"/"],[0.514,"s\u0161"],[0.54,"*"],[0.542,"T"],[0.543,"L"],[0.558,"x"],[0.559,"7"],[0.56,"\u201c\u201d"],[0.566,"v"],[0.571,"Z\u017d"],[0.576,"F"],[0.577,"k"],[0.58,"a\u00e0\u00e1\u00e2\u00e3\u00e4\u00e5"],[0.583,"?"],[0.586,"y\u00fd\u00ff"],[0.593,"hnu\u00f1\u00f9\u00fa\u00fb\u00fc"],[0.595,"E\u00c8\u00c9\u00ca\u00cb"],[0.597,"2"],[0.6,"-"],[0.602,"69"],[0.608,"c\u00e7"],[0.611,"3"],[0.612,"e\u00e8\u00e9\u00ea\u00eb"],[0.615,"5"],[0.63,"\u0178"],[0.632,"8"],[0.641,"\u00df"],[0.642,"$"],[0.647,"S\u0160"],[0.648,"P"],[0.652,"go\u00f2\u00f3\u00f4\u00f5\u00f6\u00f8"],[0.654,"4"],[0.655,"\u2013"],[0.66,"+=Y\u00dd"],[0.661,"RX"],[0.663,"_"],[0.672,"bdpq"],[0.679,"K"],[0.691,"B"],[0.697,"V"],[0.708,"0"],[0.712,"A\u00c0\u00c1\u00c2\u00c3\u00c4\u00c5"],[0.718,"U\u00d9\u00da\u00db\u00dc"],[0.733,"H"],[0.74,"D"],[0.741,"N\u00d1"],[0.774,"C\u00c7"],[0.793,"&"],[0.807,"G"],[0.877,"OQ\u00d2\u00d3\u00d4\u00d5\u00d6\u00d8"],[0.882,"w"],[0.892,"M"],[0.914,"#"],[0.923,"m"],[0.924,"@"],[0.967,"\u00e6"],[0.985,"\u2014"],[0.99,"\u00c6"],[1.019,"W"],[1.045,"%"],[1.054,"\u0153"],[1.22,"\u0152"]];
const NAME_WIDTHS = new Map();
for (const [width, chars] of NAME_WIDTH_GROUPS) for (const ch of chars) NAME_WIDTHS.set(ch, width);
function nameWidthEm(name) {
  let total = 0;
  for (const ch of name) total += NAME_WIDTHS.has(ch) ? NAME_WIDTHS.get(ch) : 1;
  return total;
}

const body = ($input.first().json || {}).body || {};

function reject(status, error, extra = {}) {
  return [{ json: { ok: false, status, response: { ok: false, error, ...extra } } }];
}

function cleanFolderName(value) {
  return String(value || '')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Control and invisible characters (zero-width spaces, direction marks, line separators) become a plain space.
const INVISIBLE = new RegExp(
  `[${['0000-001F', '007F-009F', '200B-200F', '2028-202F', '2060', 'FEFF']
    .map((range) => range.split('-').map((hex) => String.fromCharCode(parseInt(hex, 16))).join('-'))
    .join('')}]`,
  'g',
);

function cleanCastName(value) {
  return String(value ?? '')
    .normalize('NFC')
    .replace(INVISIBLE, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Small stable hash, so a row whose name or package changed is never matched to an older letter.
function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    h = Math.imul(h ^ (code & 0xff), 0x01000193) >>> 0;
    h = Math.imul(h ^ (code >> 8), 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

// Batch folder name: date and time in US Eastern time, for example "2026-12-17 10.15 PM ET".
function batchFolderName(value) {
  let date = new Date(value || Date.now());
  if (Number.isNaN(date.getTime())) date = new Date();
  const parts = {};
  for (const part of new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).formatToParts(date)) {
    parts[part.type] = part.value;
  }
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}.${parts.minute} ${String(parts.dayPeriod || '').toUpperCase()} ET`;
}

const action = body.action === undefined ? 'create' : String(body.action);
if (!['create', 'verify'].includes(action)) return reject(400, 'Unknown action.');

const batchId = String(body.batch_id || '');
if (!/^[A-Za-z0-9_-]{8,48}$/.test(batchId)) return reject(400, 'batch_id is missing or not valid.');

const folderGroup = body.folder_group === 'reps' ? 'reps' : 'editors';
const mode = body.mode === 'batch' ? 'batch' : 'single';
if (folderGroup === 'reps' && mode === 'batch') return reject(400, 'Batches are not available on the rep page.');

let editorName = cleanFolderName(body.editor_name).slice(0, 80).trim();
if (!editorName) {
  if (folderGroup === 'reps') return reject(400, 'The rep name is missing.');
  editorName = DEFAULT_EDITOR_NAME;
}

const rawRows = Array.isArray(body.rows) ? body.rows : [];
const maxRows = action === 'verify' ? MAX_VERIFY_ROWS : MAX_ROWS;
if (!rawRows.length) return reject(400, 'No letters were requested.');
if (rawRows.length > maxRows) {
  return reject(400, `Too many letters in one request (${rawRows.length}). The limit is ${maxRows}.`);
}

const rows = [];
const rowErrors = [];
const seenIds = new Set();
rawRows.forEach((raw, index) => {
  const source = raw && typeof raw === 'object' ? raw : {};
  const rowId = String(source.row_id ?? '');
  const castName = cleanCastName(source.cast_name);
  const pkg = String(source.package ?? '').trim().toLowerCase();
  let error = '';
  if (!/^[A-Za-z0-9_-]{1,24}$/.test(rowId)) error = 'row_id is missing or not valid.';
  else if (seenIds.has(rowId)) error = 'row_id is used twice.';
  else if (!castName) error = 'The name is empty.';
  else if (Array.from(castName).length > MAX_NAME_CHARS) error = `The name is longer than ${MAX_NAME_CHARS} characters.`;
  else if (nameWidthEm(castName) > NAME_LIMIT_EM) error = 'The name is too long to fit on one line of the letter.';
  else if (!CONFIG.masters[pkg]) error = 'The type must be Standard or VIP.';
  if (error) {
    rowErrors.push({ row_id: rowId, position: index + 1, error });
    return;
  }
  seenIds.add(rowId);
  rows.push({
    row_id: rowId,
    cast_name: castName,
    package: pkg,
    title: `Game Show ${PACKAGE_LABEL[pkg]} x ${castName}`,
    master_id: CONFIG.masters[pkg],
    key: `${rowId}.${hash(`${pkg}|${castName}`)}`,
    state: 'new',
  });
});
if (rowErrors.length) {
  return reject(400, 'Some rows are not valid. Nothing was created.', { row_errors: rowErrors });
}

const levels = [{ name: editorName, key: editorName.toLowerCase() }];
if (folderGroup === 'editors') {
  levels.push({ name: 'Game Show', key: 'game show' });
  if (mode === 'batch') {
    const name = batchFolderName(body.batch_started_at);
    levels.push({ name, key: name.toLowerCase(), tag: batchId });
  }
}

const hint = mode === 'batch' && /^[A-Za-z0-9_-]{10,80}$/.test(String(body.folder_id || '')) ? String(body.folder_id) : '';

return [{
  json: {
    ok: true,
    status: 200,
    action,
    route: action === 'verify' ? 'verify' : hint ? 'hint' : 'lookup',
    started_ms: Date.now(),
    folder_group: folderGroup,
    mode,
    editor_name: editorName,
    batch_id: batchId,
    staging_folder_id: CONFIG.stagingFolderId,
    parent_id: folderGroup === 'reps' ? CONFIG.repsParentFolderId : CONFIG.editorsParentFolderId,
    levels,
    level_index: 0,
    folder_path: [],
    hint_folder_id: hint,
    target_folder_id: '',
    replace_attempt: 0,
    rows,
  },
}];
