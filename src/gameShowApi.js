// Game show letters: talking to the n8n workflow in a way that can never make a letter twice.
//
// The workflow tags every letter with the batch id and the row, so asking again for the same row
// returns the letter that already exists. The one thing that must never happen is two requests for
// the same rows running at the same moment. So when an answer is lost (connection dropped, page
// closed, timeout) this code does not simply ask again. It first asks the workflow which letters
// exist ("verify", read only), and only asks for the rest once the first request can no longer be
// running.

export const WAIT_AFTER_BUSY_MS = 20 * 1000;
export const UNCERTAIN_POLL_MS = 15 * 1000;
export const RUN_CAN_LAST_MS = 190 * 1000; // the workflow stops itself after 180 seconds
export const REQUEST_TIMEOUT_MS = 150 * 1000;
export const GIVE_UP_AFTER_MS = 8 * 60 * 1000;
export const MAX_CREATE_CALLS = 4;

const defaultDeps = {
  fetchImpl: (...args) => fetch(...args),
  wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  now: () => Date.now(),
};

// One POST. The answer is sorted into:
//   reply   - the workflow answered properly (its JSON has ok: true or ok: false)
//   refused - n8n itself turned the request down before the workflow ran (for example the workflow is off)
//   ended   - the workflow started and crashed; it is no longer running
//   lost    - no usable answer; the workflow may still be running
async function post(url, body, deps) {
  const controller = typeof AbortController === "undefined" ? null : new AbortController();
  const timer = controller ? setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS) : null;
  try {
    const response = await deps.fetchImpl(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller ? controller.signal : undefined,
    });
    const text = await response.text();
    let payload = null;
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
    const isObject = payload && typeof payload === "object" && !Array.isArray(payload);
    if (isObject && typeof payload.ok === "boolean") return { kind: "reply", status: response.status, payload };
    if (isObject && [400, 404, 405, 413, 422].includes(response.status)) {
      return { kind: "refused", status: response.status, message: String(payload.message || "") };
    }
    if (isObject && response.status === 500) return { kind: "ended", status: 500 };
    return { kind: "lost", reason: `no proper answer (HTTP ${response.status})` };
  } catch (error) {
    return { kind: "lost", reason: error && error.name === "AbortError" ? "no answer in time" : "the connection dropped" };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const pickRow = (row) => ({ row_id: row.row_id, cast_name: row.cast_name, package: row.package });

// Asks the workflow to make the letters for `rows` (20 at most) and keeps going until every row
// is either made or has a clear reason why not.
//
// Returns { results, folder, error, uncertainSince }:
//   results[row_id] = { made: true, doc_url, pdf_url, title, reused } or { made: false, error }
//   error           = "" or a plain-words reason why the whole group stopped (rows without a result were not tried)
//   uncertainSince  = 0, or the time of a request whose outcome is still unknown; pass it back in on the next call
export async function makeLetters({
  url,
  base,
  rows,
  folderId = "",
  uncertainSince = 0,
  onStatus = () => {},
  onInFlight = () => {},
  deps = {},
}) {
  const d = { ...defaultDeps, ...deps };
  const results = {};
  let folder = null;
  let pending = rows.map(pickRow);
  const lastError = {};
  let lastStart = Number(uncertainSince) || 0;
  let uncertain = lastStart > 0;
  let createCalls = 0;
  const begun = d.now();

  const finish = (error = "") => {
    for (const row of pending) {
      if (!error && !uncertain) results[row.row_id] = { made: false, error: lastError[row.row_id] || "The letter was not made." };
    }
    if (!uncertain) onInFlight(0);
    return { results, folder, error, uncertainSince: uncertain ? lastStart : 0 };
  };

  const absorbVerify = (payload) => {
    const made = new Set();
    for (const row of Array.isArray(payload.rows) ? payload.rows : []) {
      if (row && row.doc_url && ["ok", "duplicate", "wrong_title"].includes(row.status)) {
        results[row.row_id] = { made: true, doc_url: row.doc_url, pdf_url: row.pdf_url || "", title: row.found_title || row.title || "", reused: true };
        made.add(row.row_id);
      }
    }
    pending = pending.filter((row) => !made.has(row.row_id));
  };

  while (pending.length) {
    if (d.now() - begun > GIVE_UP_AFTER_MS) {
      return finish("The letter service could not be reached. Check your internet connection and try again. Nothing will be made twice.");
    }

    if (uncertain) {
      // A request went out and its answer never arrived. Look at what exists before asking again.
      onStatus("checking");
      const check = await post(url, { ...base, action: "verify", rows: pending }, d);
      if (check.kind === "reply" && check.payload.ok) {
        absorbVerify(check.payload);
        if (!pending.length) {
          uncertain = false;
          break;
        }
      }
      if (d.now() - lastStart < RUN_CAN_LAST_MS) {
        await d.wait(UNCERTAIN_POLL_MS);
        continue;
      }
      uncertain = false; // the first request cannot still be running, so asking again is safe
    }

    if (createCalls >= MAX_CREATE_CALLS) return finish();
    createCalls += 1;
    lastStart = d.now();
    onInFlight(lastStart);
    onStatus(createCalls === 1 ? "making" : "retrying");
    const body = { ...base, action: "create", rows: pending };
    const hint = (folder && folder.id) || folderId;
    if (hint && base.mode === "batch") body.folder_id = hint;
    const answer = await post(url, body, d);

    if (answer.kind === "lost") {
      uncertain = true;
      onStatus("lost");
      await d.wait(UNCERTAIN_POLL_MS);
      continue;
    }
    if (answer.kind === "refused") {
      return finish(
        answer.status === 404
          ? "The game show letter service is switched off. No letter was made. Please tell Syed."
          : `The letter service refused the request (${answer.message || `HTTP ${answer.status}`}). No letter was made.`,
      );
    }
    if (answer.kind === "ended") {
      // The run is over, so asking again is safe; anything it finished is returned as already made.
      onStatus("busy");
      await d.wait(WAIT_AFTER_BUSY_MS);
      continue;
    }

    const payload = answer.payload;
    if (!payload.ok) {
      if (payload.retry_safe) {
        onStatus("busy");
        await d.wait(WAIT_AFTER_BUSY_MS);
        continue;
      }
      const rowErrors = Array.isArray(payload.row_errors) ? payload.row_errors : [];
      for (const rowError of rowErrors) lastError[rowError.row_id] = rowError.error;
      const detail = rowErrors.length ? ` ${rowErrors.map((rowError) => `Row ${rowError.position}: ${rowError.error}`).join(" ")}` : "";
      return finish(`${payload.error || "The letter service answered with an error."}${detail}`);
    }

    if (payload.folder_id) folder = { id: payload.folder_id, url: payload.folder_url || "", path: payload.folder_path || [] };
    const stillPending = [];
    const answered = new Map((Array.isArray(payload.rows) ? payload.rows : []).map((row) => [row.row_id, row]));
    for (const row of pending) {
      const got = answered.get(row.row_id);
      if (got && got.ok && got.doc_url) {
        results[row.row_id] = { made: true, doc_url: got.doc_url, pdf_url: got.pdf_url || "", title: got.title || "", reused: got.status === "already_made" };
      } else if (got && got.retry === false) {
        results[row.row_id] = { made: false, error: got.error || "The letter was not made." };
      } else {
        lastError[row.row_id] = (got && got.error) || "The letter service did not answer for this row.";
        stillPending.push(row);
      }
    }
    pending = stillPending;
    if (pending.length && createCalls < MAX_CREATE_CALLS) {
      onStatus("busy");
      await d.wait(WAIT_AFTER_BUSY_MS);
    }
  }
  return finish();
}

// The final check of a whole batch: read only, makes nothing.
// Returns { reached, allGood, notOk: [{row_id, status}], duplicates: [{row_id, urls}], extra: [{title, doc_url}], rows }
export async function checkLetters({ url, base, rows, deps = {} }) {
  const d = { ...defaultDeps, ...deps };
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const answer = await post(url, { ...base, action: "verify", rows: rows.map(pickRow) }, d);
    if (answer.kind === "reply" && answer.payload.ok) {
      const list = Array.isArray(answer.payload.rows) ? answer.payload.rows : [];
      return {
        reached: true,
        allGood: answer.payload.all_good === true && list.length === rows.length,
        notOk: list.filter((row) => row.status !== "ok").map((row) => ({ row_id: row.row_id, status: row.status })),
        duplicates: list
          .filter((row) => (row.duplicate_doc_urls || []).length)
          .map((row) => ({ row_id: row.row_id, urls: row.duplicate_doc_urls })),
        extra: Array.isArray(answer.payload.extra) ? answer.payload.extra : [],
        rows: list,
      };
    }
    if (answer.kind === "reply" || answer.kind === "refused") break;
    await d.wait(5000);
  }
  return { reached: false, allGood: false, notOk: [], duplicates: [], extra: [], rows: [] };
}
