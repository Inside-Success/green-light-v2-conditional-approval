import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as rules from "../src/gameShowRules.js";
import { NAME_LIMIT_EM, NAME_WIDTH_GROUPS } from "../src/gameShowNameWidths.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const nodeCode = fs.readFileSync(path.join(root, "n8n/game-show/nodes/read-request.js"), "utf8");

// Runs the real n8n "Read Request" code on one name and returns "" or the row error.
async function serverSays(name, pkg = "vip") {
  const body = { batch_id: "gs-20261218000000-abcdef12", rows: [{ row_id: "r001", cast_name: name, package: pkg }] };
  const run = new Function("$input", `return (async () => {${nodeCode}\n})()`);
  const out = (await run({ first: () => ({ json: { body } }) }))[0].json;
  if (out.ok) return { error: "", name: out.rows[0].cast_name };
  return { error: (out.response.row_errors || [{ error: out.response.error }])[0].error, name: "" };
}

test("the dashboard and the n8n workflow use the same width table and limit", () => {
  const saved = JSON.parse(fs.readFileSync(path.join(root, "n8n/game-show/name-widths.json"), "utf8"));
  assert.deepEqual(NAME_WIDTH_GROUPS, saved.groups);
  assert.equal(NAME_LIMIT_EM, saved.limit_em);
  assert.ok(nodeCode.includes(`const NAME_LIMIT_EM = ${saved.limit_em};`));
  assert.ok(nodeCode.includes(`const NAME_WIDTH_GROUPS = ${JSON.stringify(saved.groups)};`.replace(/[^\x20-\x7e]/g, (ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, "0")}`)));
});

test("the dashboard and the n8n workflow agree on every name", async () => {
  const names = [
    "Ann Lee", "  Ann   Lee  ", "", "   ", "Jos\u00e9 O\u2019Brien", "Jose\u0301 Combining", "Zero\u200bWidth Name", "Line\nBreak Name",
    "W".repeat(25), "W".repeat(26), "W".repeat(27), "i".repeat(60), "i".repeat(61), "M".repeat(29), "M".repeat(30),
    "Maximiliano Alejandro Fernandez de la Vega Rodriguez", "Dr. Alexandria Katherine Montgomery-Fitzgerald",
    "\u674e\u5c0f\u9f8d", "\u674e".repeat(26), "\u674e".repeat(27), "Smith & Sons (Team)", "\ufeffBom Name", "Tab\tName",
  ];
  for (const name of names) {
    const server = await serverSays(name);
    assert.equal(rules.nameProblem(name), server.error, `problem for ${JSON.stringify(name)}`);
    if (!server.error) assert.equal(rules.cleanCastName(name), server.name, `cleaned ${JSON.stringify(name)}`);
  }
});

test("types", () => {
  for (const v of ["VIP", "vip", " Vip ", "V.I.P", "V.I.P.", "VIP package", "Game Show VIP", "vip letter", "V I P"]) assert.equal(rules.normalizeType(v), "vip", v);
  for (const v of ["Standard", "standard", "STANDARD ", "std", "Standard Package", "Game Show Standard", "standard letter"]) assert.equal(rules.normalizeType(v), "standard", v);
  for (const v of ["", "premium", "gold", "standard vip", "vip standard", "yes", "1", "standart", "v", "non vip", "not standard"]) assert.equal(rules.normalizeType(v), "", v);
  assert.equal(rules.typeProblem("", ""), "The type is missing. Choose Standard or VIP.");
  assert.match(rules.typeProblem("Gold", ""), /"Gold" is not a type/);
  assert.equal(rules.typeProblem("VIP", "vip"), "");
});

test("CSV reading: quotes, delimiters, line endings, encodings", () => {
  assert.deepEqual(rules.parseDelimited('Cast Name,Type\r\n"Lee, Ann",VIP\r\n"Say ""Hi""",Standard\r\n'), [["Cast Name", "Type"], ["Lee, Ann", "VIP"], ['Say "Hi"', "Standard"]]);
  assert.deepEqual(rules.parseDelimited("Cast Name;Type\nAnn Lee;VIP"), [["Cast Name", "Type"], ["Ann Lee", "VIP"]]);
  assert.deepEqual(rules.parseDelimited("Cast Name\tType\rAnn Lee\tVIP\r"), [["Cast Name", "Type"], ["Ann Lee", "VIP"]]);
  assert.deepEqual(rules.parseDelimited('a,"multi\nline",c\n'), [["a", "multi\nline", "c"]]);
  assert.deepEqual(rules.parseDelimited("O'Brien \"The Rock\" Jones,VIP"), [["O'Brien \"The Rock\" Jones", "VIP"]]);
  assert.deepEqual(rules.parseDelimited(""), []);
  const utf8 = new TextEncoder().encode("Jos\u00e9,VIP");
  assert.equal(rules.decodeText(utf8), "Jos\u00e9,VIP");
  assert.equal(rules.decodeText(new Uint8Array([0xef, 0xbb, 0xbf, ...utf8])), "Jos\u00e9,VIP");
  assert.equal(rules.decodeText(new Uint8Array([0x4a, 0x6f, 0x73, 0xe9, 0x2c, 0x56, 0x49, 0x50])), "Jos\u00e9,VIP", "Windows-1252 from Excel");
  assert.equal(rules.decodeText(new Uint8Array([0xff, 0xfe, 0x4a, 0, 0xe9, 0])), "J\u00e9", "UTF-16 from Excel 'Unicode Text'");
  assert.deepEqual(rules.parseDelimited(String.fromCharCode(0xfeff) + "a,b"), [["a", "b"]]);
});

const rowsOf = (table) => rules.tableToRows(table);

test("finding the two columns", () => {
  let r = rowsOf([["Cast Name", "Type"], ["Ann Lee", "VIP"], ["Bob Ray", "standard"]]);
  assert.equal(r.error, "");
  assert.deepEqual(r.rows.map((x) => [x.line, x.cast_name, x.package]), [[2, "Ann Lee", "vip"], [3, "Bob Ray", "standard"]]);
  // swapped, extra columns, different heading words, blank lines, a title line above the headings
  r = rowsOf([["Game show buyers 18 Dec"], [], ["Email", "PACKAGE", "Full Name", "Paid"], ["a@x.com", "VIP", "Ann Lee", "yes"], [null, null, null, null], ["b@x.com", "Standard", "Bob Ray", "yes"]]);
  assert.equal(r.error, "");
  assert.deepEqual(r.rows.map((x) => [x.line, x.cast_name, x.package]), [[4, "Ann Lee", "vip"], [6, "Bob Ray", "standard"]]);
  // no headings: the type column is recognised from its values, either order
  r = rowsOf([["Ann Lee", "VIP"], ["Bob Ray", "Standard"]]);
  assert.deepEqual(r.rows.map((x) => [x.cast_name, x.package]), [["Ann Lee", "vip"], ["Bob Ray", "standard"]]);
  r = rowsOf([["VIP", "Ann Lee"], ["Standard", "Bob Ray"]]);
  assert.deepEqual(r.rows.map((x) => [x.cast_name, x.package]), [["Ann Lee", "vip"], ["Bob Ray", "standard"]]);
  // only one heading recognised
  r = rowsOf([["Cast Name", "Which one"], ["Ann Lee", "VIP"], ["Bob Ray", "Standard"]]);
  assert.deepEqual(r.rows.map((x) => [x.cast_name, x.package]), [["Ann Lee", "vip"], ["Bob Ray", "standard"]]);
  r = rowsOf([["Person", "Type"], ["Ann Lee", "VIP"]]);
  assert.deepEqual(r.rows.map((x) => [x.cast_name, x.package]), [["Ann Lee", "vip"]]);
  // a bad type is kept and flagged, never guessed
  r = rowsOf([["Cast Name", "Type"], ["Ann Lee", "Gold"], ["Bob Ray", ""], ["", "VIP"]]);
  assert.deepEqual(r.rows.map((x) => [x.cast_name, x.type_raw, x.package]), [["Ann Lee", "Gold", ""], ["Bob Ray", "", ""], ["", "VIP", "vip"]]);
  assert.deepEqual(rules.checkRows(r.rows).map((c) => Boolean(c.problem)), [true, true, true]);
  // numbers and dates from Excel cells do not crash
  r = rowsOf([["Cast Name", "Type"], [12345, "VIP"]]);
  assert.equal(r.rows[0].cast_name, "12345");
});

test("files that cannot be used give a clear reason", () => {
  assert.match(rowsOf([]).error, /empty/);
  assert.match(rowsOf([["Cast Name", "Type"]]).error, /no names/);
  assert.match(rowsOf([["Ann Lee"], ["Bob Ray"]]).error, /could not tell/);
  assert.match(rowsOf([["Ann Lee", "x@y.com", "VIP"], ["Bob Ray", "z@y.com", "Standard"]]).error, /could not tell/);
  assert.match(rowsOf([["Cast Name", "Email"], ["Ann Lee", "a@x.com"]]).error, /not the "Type" column/);
  const many = [["Cast Name", "Type"]];
  for (let i = 0; i < 501; i += 1) many.push([`Person ${i}`, "VIP"]);
  assert.match(rowsOf(many).error, /501 names/);
  many.pop();
  assert.equal(rowsOf(many).rows.length, 500);
});

test("checking rows: problems, duplicates, warnings, counts", () => {
  const rows = [
    { cast_name: "Ann Lee", type_raw: "VIP", package: "vip" },
    { cast_name: "ann  lee", type_raw: "VIP", package: "vip" },
    { cast_name: "Ann Lee", type_raw: "Standard", package: "standard" },
    { cast_name: "Bob Ray", type_raw: "Standard", package: "standard" },
    { cast_name: "[Cast Name]", type_raw: "VIP", package: "vip" },
    { cast_name: "W".repeat(40), type_raw: "VIP", package: "vip" },
    { cast_name: "Bob Ray 2", type_raw: "vip", package: "vip" },
  ];
  const checks = rules.checkRows(rows);
  assert.match(checks[0].warning, /Same name and type as row 2/);
  assert.match(checks[1].warning, /Same name and type as row 1/);
  assert.match(checks[2].warning, /also in row 1 with a different type/);
  assert.deepEqual([checks[3].problem, checks[3].warning], ["", ""]);
  assert.match(checks[4].warning, /placeholder/);
  assert.match(checks[5].problem, /too long to fit/);
  assert.match(checks[6].warning, /number/);
  assert.deepEqual(rules.countRows(rows), { total: 7, standard: 2, vip: 5, problems: 1, warnings: 5 });
});

test("groups, ids and the results file", () => {
  assert.deepEqual(rules.describeGroups(62), { count: 4, sizes: [20, 20, 20, 2] });
  assert.deepEqual(rules.describeGroups(20), { count: 1, sizes: [20] });
  assert.deepEqual(rules.describeGroups(21).sizes, [20, 1]);
  assert.deepEqual(rules.splitIntoGroups([...Array(45).keys()]).map((g) => g.length), [20, 20, 5]);
  const id = rules.makeBatchId(new Date("2026-12-18T05:06:07Z"), "ABCDEF12");
  assert.equal(id, "gs-20261218050607-abcdef12");
  assert.match(rules.makeBatchId(), /^gs-\d{14}-[a-f0-9]{8}$/);
  assert.match(rules.makeBatchId(), /^[A-Za-z0-9_-]{8,48}$/);
  assert.equal(rules.rowIdFor(0), "r001");
  assert.match(rules.rowIdFor(499), /^[A-Za-z0-9_-]{1,24}$/);
  assert.match(rules.randomHex(8), /^[a-f0-9]{8}$/);
  const csv = rules.resultsCsv([
    { cast_name: 'Lee, "Ann"', package: "vip", doc_url: "https://d/1", pdf_url: "https://p/1" },
    { cast_name: "=cmd()", package: "standard", error: "Google was busy" },
  ]);
  assert.equal(csv.charCodeAt(0), 0xfeff);
  assert.equal(csv.slice(1), 'Cast Name,Type,Status,Google Doc,PDF\r\n"Lee, ""Ann""",VIP,Made,https://d/1,https://p/1\r\n\'=cmd(),Standard,Not made: Google was busy,,\r\n');
  assert.deepEqual(rules.tableToRows(rules.parseDelimited(rules.EXAMPLE_CSV)).rows.map((x) => x.package), ["standard", "vip"]);
});
