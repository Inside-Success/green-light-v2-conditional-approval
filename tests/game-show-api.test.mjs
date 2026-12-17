import test from "node:test";
import assert from "node:assert/strict";
import { makeLetters, checkLetters, RUN_CAN_LAST_MS, MAX_CREATE_CALLS } from "../src/gameShowApi.js";

const base = { folder_group: "editors", mode: "batch", editor_name: "Syed", batch_id: "gs-20261218000000-abcdef12", batch_started_at: "2026-12-18T00:00:00Z" };
const rows = [1, 2, 3].map((n) => ({ row_id: `r00${n}`, cast_name: `Person ${n}`, package: n % 2 ? "vip" : "standard", line: n, extra: "not sent" }));
const reply = (status, payload) => ({ status, text: async () => (typeof payload === "string" ? payload : JSON.stringify(payload)) });
const made = (row, status = "created") => ({ row_id: row.row_id, ok: true, status, title: `T ${row.cast_name}`, doc_url: `https://doc/${row.row_id}`, pdf_url: `https://pdf/${row.row_id}`, error: "", retry: false });
const failed = (row, retry = true) => ({ row_id: row.row_id, ok: false, status: "failed", doc_url: "", pdf_url: "", error: "Google was too busy", retry });
const okCreate = (list) => reply(200, { ok: true, folder_id: "F1", folder_url: "https://folder/F1", folder_path: ["Syed", "Game Show", "X"], rows: list });
const verifyOf = (state) => reply(200, { ok: true, all_good: false, rows: state.map(([row, status]) => ({ row_id: row.row_id, status, doc_url: status === "ok" ? `https://doc/${row.row_id}` : "", pdf_url: "", title: "T", found_title: "T" })) });

// A fake n8n and a fake clock. `script` is a list of functions, one per request, in order.
function harness(script) {
  const calls = [];
  const clock = { t: 1_000_000 };
  const statuses = [];
  const inFlight = [];
  const deps = {
    now: () => clock.t,
    wait: async (ms) => { clock.t += ms; },
    fetchImpl: async (url, options) => {
      const body = JSON.parse(options.body);
      calls.push({ at: clock.t, action: body.action, ids: body.rows.map((r) => r.row_id), body });
      const step = script[calls.length - 1];
      if (!step) throw new Error(`unexpected request #${calls.length}`);
      clock.t += 1000;
      return step(body);
    },
  };
  return { calls, clock, statuses, inFlight, deps, opts: { url: "https://n8n/webhook", base, rows, deps, onStatus: (s) => statuses.push(s), onInFlight: (t) => inFlight.push(t) } };
}
const netError = () => { throw new TypeError("Failed to fetch"); };

test("normal group: one request, every row made, only the three fields are sent", async () => {
  const h = harness([(body) => okCreate(body.rows.map((r) => made(r)))]);
  const out = await makeLetters(h.opts);
  assert.equal(out.error, "");
  assert.equal(out.uncertainSince, 0);
  assert.deepEqual(Object.keys(out.results), ["r001", "r002", "r003"]);
  assert.ok(Object.values(out.results).every((r) => r.made && r.doc_url && r.pdf_url));
  assert.deepEqual(out.folder, { id: "F1", url: "https://folder/F1", path: ["Syed", "Game Show", "X"] });
  assert.deepEqual(h.calls[0].body.rows[0], { row_id: "r001", cast_name: "Person 1", package: "vip" });
  assert.equal(h.calls[0].body.folder_id, undefined);
  assert.equal(h.inFlight.at(-1), 0, "nothing is left in flight");
});

test("the folder found by an earlier group is passed on as a hint (batch only)", async () => {
  let h = harness([(body) => okCreate(body.rows.map((r) => made(r)))]);
  await makeLetters({ ...h.opts, folderId: "F0" });
  assert.equal(h.calls[0].body.folder_id, "F0");
  h = harness([(body) => okCreate(body.rows.map((r) => made(r)))]);
  await makeLetters({ ...h.opts, base: { ...base, mode: "single" }, folderId: "F0" });
  assert.equal(h.calls[0].body.folder_id, undefined);
});

test("rows Google was too busy for are asked again alone, after a wait", async () => {
  const h = harness([
    (body) => okCreate([made(body.rows[0]), failed(body.rows[1]), made(body.rows[2])]),
    (body) => okCreate(body.rows.map((r) => made(r))),
  ]);
  const out = await makeLetters(h.opts);
  assert.deepEqual(h.calls.map((c) => [c.action, c.ids]), [["create", ["r001", "r002", "r003"]], ["create", ["r002"]]]);
  assert.ok(h.calls[1].at - h.calls[0].at >= 20000, "waited before asking again");
  assert.equal(h.calls[1].body.folder_id, "F1");
  assert.ok(Object.values(out.results).every((r) => r.made));
});

test("a row that keeps failing ends as 'not made' with the reason, after a limited number of tries", async () => {
  const always = (body) => okCreate(body.rows.map((r) => (r.row_id === "r002" ? failed(r) : made(r))));
  const h = harness([always, always, always, always]);
  const out = await makeLetters(h.opts);
  assert.equal(h.calls.length, MAX_CREATE_CALLS);
  assert.equal(out.error, "");
  assert.deepEqual(out.results.r002, { made: false, error: "Google was too busy" });
  assert.ok(out.results.r001.made && out.results.r003.made);
});

test("a row the workflow says must not be retried is not retried", async () => {
  const h = harness([(body) => okCreate([made(body.rows[0]), failed(body.rows[1], false), made(body.rows[2])])]);
  const out = await makeLetters(h.opts);
  assert.equal(h.calls.length, 1);
  assert.equal(out.results.r002.made, false);
});

test("lost answer, letters were made: found by the read-only check, no second create", async () => {
  const h = harness([netError, () => verifyOf(rows.map((r) => [r, "ok"]))]);
  const out = await makeLetters(h.opts);
  assert.deepEqual(h.calls.map((c) => c.action), ["create", "verify"]);
  assert.ok(Object.values(out.results).every((r) => r.made && r.doc_url));
  assert.equal(out.uncertainSince, 0);
  assert.deepEqual(h.statuses, ["making", "lost", "checking"]);
});

test("lost answer, run still going: no create is sent until the first run cannot still be running", async () => {
  const script = [() => reply(502, "<html>Bad gateway</html>")];
  for (let i = 0; i < 40; i += 1) script.push(() => verifyOf([[rows[0], "ok"], [rows[1], "incomplete"], [rows[2], "missing"]]));
  const h = harness(script);
  let secondCreateAt = 0;
  const original = h.deps.fetchImpl;
  h.deps.fetchImpl = async (url, options) => {
    const body = JSON.parse(options.body);
    if (body.action === "create" && h.calls.length >= 1) {
      secondCreateAt = h.clock.t;
      h.calls.push({ at: h.clock.t, action: "create", ids: body.rows.map((r) => r.row_id), body });
      return okCreate(body.rows.map((r) => made(r, "created")));
    }
    return original(url, options);
  };
  const out = await makeLetters(h.opts);
  const firstCreateAt = h.calls[0].at;
  assert.ok(secondCreateAt - firstCreateAt >= RUN_CAN_LAST_MS, `second create came ${secondCreateAt - firstCreateAt} ms after the first`);
  const second = h.calls.at(-1);
  assert.deepEqual(second.ids, ["r002", "r003"], "only the rows that are still missing are asked for");
  assert.ok(Object.values(out.results).every((r) => r.made));
  assert.ok(h.calls.filter((c) => c.action === "verify").length >= 10);
});

test("resuming after the page was closed mid-request starts with the check, not with a create", async () => {
  const h = harness([() => verifyOf(rows.map((r) => [r, "ok"]))]);
  const out = await makeLetters({ ...h.opts, uncertainSince: h.clock.t - 5000 });
  assert.deepEqual(h.calls.map((c) => c.action), ["verify"]);
  assert.ok(Object.values(out.results).every((r) => r.made));
});

test("internet down for good: gives up with a clear message and stays 'uncertain' so the next try checks first", async () => {
  const h = harness(Array.from({ length: 200 }, () => netError));
  const out = await makeLetters(h.opts);
  assert.match(out.error, /could not be reached/);
  assert.ok(out.uncertainSince > 0);
  assert.deepEqual(out.results, {});
  assert.ok(h.calls.filter((c) => c.action === "create").length <= MAX_CREATE_CALLS);
  assert.notEqual(h.inFlight.at(-1), 0, "the in-flight marker is kept");
  const creates = h.calls.filter((c) => c.action === "create");
  for (let i = 1; i < creates.length; i += 1) assert.ok(creates[i].at - creates[i - 1].at >= RUN_CAN_LAST_MS);
});

test("workflow switched off (n8n answers 404): stops at once, nothing in doubt", async () => {
  const h = harness([() => reply(404, { code: 404, message: "The requested webhook is not registered." })]);
  const out = await makeLetters(h.opts);
  assert.match(out.error, /switched off/);
  assert.equal(out.uncertainSince, 0);
  assert.equal(h.calls.length, 1);
  assert.deepEqual(out.results, {});
});

test("validation refusal from the workflow (400): stops with the row reasons", async () => {
  const h = harness([() => reply(400, { ok: false, error: "Some rows are not valid. Nothing was created.", row_errors: [{ row_id: "r002", position: 2, error: "The name is too long to fit on one line of the letter." }] })]);
  const out = await makeLetters(h.opts);
  assert.match(out.error, /Nothing was created\. Row 2: The name is too long/);
  assert.equal(h.calls.length, 1);
  assert.deepEqual(out.results, {});
});

test("Drive did not answer the folder lookup (500, retry_safe) and a crashed run (500, no ok): asked again after a wait", async () => {
  const h = harness([
    () => reply(500, { ok: false, error: "Google Drive did not answer the folder lookup.", retry_safe: true }),
    () => reply(500, { message: "Error in workflow" }),
    (body) => okCreate(body.rows.map((r) => made(r, "already_made"))),
  ]);
  const out = await makeLetters(h.opts);
  assert.deepEqual(h.calls.map((c) => c.action), ["create", "create", "create"]);
  assert.ok(h.calls[1].at - h.calls[0].at >= 20000 && h.calls[2].at - h.calls[1].at >= 20000);
  assert.ok(Object.values(out.results).every((r) => r.made && r.reused));
});

test("final check", async () => {
  let h = harness([() => reply(200, { ok: true, all_good: true, extra: [], rows: rows.map((r) => ({ row_id: r.row_id, status: "ok", duplicate_doc_urls: [] })) })]);
  let out = await checkLetters({ url: "u", base, rows, deps: h.deps });
  assert.deepEqual([out.reached, out.allGood, out.notOk.length], [true, true, 0]);
  assert.equal(h.calls[0].body.action, "verify");
  h = harness([() => reply(200, { ok: true, all_good: false, extra: [{ title: "X", doc_url: "https://doc/x" }], rows: [{ row_id: "r001", status: "ok" }, { row_id: "r002", status: "missing" }, { row_id: "r003", status: "duplicate", duplicate_doc_urls: ["https://doc/dup"] }] })]);
  out = await checkLetters({ url: "u", base, rows, deps: h.deps });
  assert.deepEqual(out.notOk, [{ row_id: "r002", status: "missing" }, { row_id: "r003", status: "duplicate" }]);
  assert.deepEqual(out.duplicates, [{ row_id: "r003", urls: ["https://doc/dup"] }]);
  assert.equal(out.extra.length, 1);
  assert.equal(out.allGood, false);
  h = harness([netError, netError, netError]);
  out = await checkLetters({ url: "u", base, rows, deps: h.deps });
  assert.equal(out.reached, false);
  // an answer for fewer rows than were asked about is never "all good"
  h = harness([() => reply(200, { ok: true, all_good: true, rows: [{ row_id: "r001", status: "ok" }] })]);
  out = await checkLetters({ url: "u", base, rows, deps: h.deps });
  assert.equal(out.allGood, false);
});
