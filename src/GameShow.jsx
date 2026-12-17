import { useEffect, useMemo, useRef, useState } from "react";
import { checkLetters, makeLetters } from "./gameShowApi.js";
import {
  EXAMPLE_CSV,
  GROUP_SIZE,
  MAX_FILE_ROWS,
  PACKAGE_LABEL,
  checkRows,
  cleanCastName,
  countRows,
  decodeText,
  describeGroups,
  makeBatchId,
  nameProblem,
  parseDelimited,
  randomHex,
  resultsCsv,
  rowIdFor,
  tableToRows,
} from "./gameShowRules.js";

// Game show letters (Standard and VIP). No AI and no transcript: each letter is a copy of a fixed
// master document with the cast name filled in, made by a separate n8n workflow.
const GAME_SHOW_WEBHOOK_URL =
  import.meta.env.VITE_GAME_SHOW_N8N_WEBHOOK_URL ||
  "https://insidesuccess.app.n8n.cloud/webhook/green-light-game-show-letters";

const BATCH_STORAGE_KEY = "green-light-game-show-batch-v1";
const SINGLE_STORAGE_KEY = "green-light-game-show-single-v1";
const MADE_STORAGE_KEY = "green-light-game-show-made-v1";
const MIN_GAP_BETWEEN_GROUPS_MS = 25 * 1000; // keeps us well under Google's per-minute limit
const MAX_FILE_BYTES = 5 * 1024 * 1024;

const STATUS_TEXT = {
  making: "Making the letters. This usually takes 15 to 45 seconds.",
  retrying: "Trying again for the letters that are not made yet.",
  busy: "Google is busy. Waiting 20 seconds, then trying again for the letters that are left.",
  lost: "The connection dropped. Checking which letters were made, so nothing is made twice.",
  checking: "Checking which letters already exist, so nothing is made twice. This can take up to 3 minutes. Please keep this page open.",
};

function readStored(storage, key) {
  try {
    return JSON.parse(storage.getItem(key) || "null");
  } catch {
    return null;
  }
}

function writeStored(storage, key, value) {
  try {
    if (value === null || value === undefined) storage.removeItem(key);
    else storage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage is a safety net only; making letters must keep working without it.
  }
}

function readStoredBatch() {
  const batch = readStored(window.localStorage, BATCH_STORAGE_KEY);
  if (!batch || batch.version !== 1 || !batch.base || !Array.isArray(batch.rows) || !batch.rows.length) return null;
  return { ...batch, results: batch.results || {} };
}

function downloadText(fileName, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function readTable(file) {
  const name = String(file.name || "").toLowerCase();
  if (file.size > MAX_FILE_BYTES) throw new Error("This file is larger than 5 MB. A list of names should be much smaller. Please check the file.");
  if (name.endsWith(".xlsx")) {
    const { readSheet } = await import("read-excel-file/browser");
    try {
      return await readSheet(file);
    } catch {
      try {
        return await readSheet(file, { worker: false });
      } catch {
        throw new Error("I could not read this Excel file. Please save it again as Excel Workbook (.xlsx) or CSV and upload it again.");
      }
    }
  }
  if (name.endsWith(".xls")) {
    throw new Error("Old Excel files (.xls) cannot be read. In Excel choose File, Save As, then Excel Workbook (.xlsx) or CSV, and upload that file.");
  }
  if (name.endsWith(".csv") || name.endsWith(".tsv") || name.endsWith(".txt")) {
    return parseDelimited(decodeText(new Uint8Array(await file.arrayBuffer())));
  }
  throw new Error("Please upload a CSV file or an Excel file (.xlsx).");
}

const formatTime = (iso) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
};

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

export default function GameShowPanel({ editorName, onBusyChange }) {
  const [storedBatch] = useState(readStoredBatch);
  const [storedSingle] = useState(() => readStored(window.sessionStorage, SINGLE_STORAGE_KEY));
  const [mode, setMode] = useState(storedBatch ? "batch" : "single");

  // ---- one letter ----
  const [castName, setCastName] = useState(storedSingle?.row?.cast_name || "");
  const [pkg, setPkg] = useState(storedSingle?.row?.package || "");
  const [singleBusy, setSingleBusy] = useState(false);
  const [singleStatus, setSingleStatus] = useState("");
  const [singleError, setSingleError] = useState("");
  const [madeList, setMadeList] = useState(() => readStored(window.sessionStorage, MADE_STORAGE_KEY) || []);
  const singleJobRef = useRef(storedSingle && storedSingle.base && storedSingle.row ? storedSingle : null);
  const [singleInterrupted, setSingleInterrupted] = useState(Boolean(storedSingle && storedSingle.base && storedSingle.row && storedSingle.uncertainSince));

  // ---- many letters ----
  const [draft, setDraft] = useState(null);
  const [fileBusy, setFileBusy] = useState(false);
  const [fileError, setFileError] = useState("");
  const [batch, setBatch] = useState(storedBatch);
  const batchRef = useRef(storedBatch);
  const runningRef = useRef(false);
  const [running, setRunning] = useState(false);
  const [statusText, setStatusText] = useState("");
  const [groupError, setGroupError] = useState("");
  const [checking, setChecking] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const nextKeyRef = useRef(1);

  const busy = singleBusy || running || checking || fileBusy;

  useEffect(() => {
    if (onBusyChange) onBusyChange(busy);
  }, [busy, onBusyChange]);

  useEffect(
    () => () => {
      if (onBusyChange) onBusyChange(false);
    },
    [onBusyChange],
  );

  useEffect(() => {
    if (!singleBusy && !running) return undefined;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [running, singleBusy]);

  const updateBatch = (patch) => {
    const next = patch === null ? null : { ...(batchRef.current || {}), ...patch };
    batchRef.current = next;
    setBatch(next);
    writeStored(window.localStorage, BATCH_STORAGE_KEY, next);
  };

  const saveSingleJob = (job) => {
    singleJobRef.current = job;
    writeStored(window.sessionStorage, SINGLE_STORAGE_KEY, job);
  };

  // ================================ one letter ================================

  const typedName = cleanCastName(castName);
  // The list of made letters is a shortcut kept in this browser tab only. Removing rows never touches Google Drive.
  const saveMadeList = (next) => {
    writeStored(window.sessionStorage, MADE_STORAGE_KEY, next.length ? next : null);
    return next;
  };
  const handleRemoveMade = (docUrl) => setMadeList((current) => saveMadeList(current.filter((entry) => entry.doc_url !== docUrl)));
  const handleClearMadeList = () => {
    const ok = window.confirm(
      `Clear the list of ${plural(madeList.length, "letter")} from this screen? Nothing is deleted: the letters stay in Google Drive.`,
    );
    if (ok) setMadeList(() => saveMadeList([]));
  };

  const typedNameProblem = typedName ? nameProblem(typedName) : "";

  const handleCreateSingle = async () => {
    if (busy) return;
    const problem = nameProblem(typedName) || (pkg ? "" : "Choose Standard or VIP.");
    if (problem) {
      setSingleError(problem === "The name is empty." ? "Type the cast name first." : problem);
      return;
    }
    let job = singleJobRef.current;
    if (!job || job.row.cast_name !== typedName || job.row.package !== pkg || job.base.editor_name !== editorName) {
      job = {
        base: {
          folder_group: "editors",
          mode: "single",
          editor_name: editorName,
          batch_id: makeBatchId(new Date(), randomHex()),
          batch_started_at: new Date().toISOString(),
        },
        row: { row_id: "r001", cast_name: typedName, package: pkg },
        uncertainSince: 0,
      };
    }
    saveSingleJob(job);
    setSingleInterrupted(false);
    setSingleBusy(true);
    setSingleError("");
    setSingleStatus(STATUS_TEXT.making);
    const out = await makeLetters({
      url: GAME_SHOW_WEBHOOK_URL,
      base: job.base,
      rows: [job.row],
      uncertainSince: job.uncertainSince,
      onStatus: (status) => setSingleStatus(STATUS_TEXT[status] || ""),
      onInFlight: (startedAt) => saveSingleJob({ ...job, uncertainSince: startedAt }),
    });
    const result = out.results[job.row.row_id];
    if (result && result.made) {
      const entry = {
        cast_name: job.row.cast_name,
        package: job.row.package,
        title: result.title,
        doc_url: result.doc_url,
        pdf_url: result.pdf_url,
        folder_url: out.folder ? out.folder.url : "",
        folder_path: out.folder ? out.folder.path : [],
        at: new Date().toISOString(),
      };
      setMadeList((current) => {
        const next = [entry, ...current].slice(0, 50);
        writeStored(window.sessionStorage, MADE_STORAGE_KEY, next);
        return next;
      });
      saveSingleJob(null);
      setCastName("");
      setPkg("");
    } else {
      saveSingleJob({ ...job, uncertainSince: out.uncertainSince });
      setSingleError(out.error || (result && result.error) || "The letter was not made. Please try again.");
    }
    setSingleStatus("");
    setSingleBusy(false);
  };

  // ================================ many letters ================================

  const draftChecks = useMemo(() => (draft ? checkRows(draft.rows) : []), [draft]);
  const draftCounts = useMemo(() => (draft ? countRows(draft.rows) : null), [draft]);

  const handleFile = async (event) => {
    const file = event.target.files && event.target.files[0];
    event.target.value = "";
    if (!file || busy) return;
    setFileBusy(true);
    setFileError("");
    try {
      const parsed = tableToRows(await readTable(file));
      if (parsed.error) setFileError(parsed.error);
      else {
        setDraft({
          fileName: file.name,
          rows: parsed.rows.map((row) => {
            nextKeyRef.current += 1;
            return { ...row, key: nextKeyRef.current };
          }),
        });
      }
    } catch (error) {
      setFileError(error && error.message ? error.message : "I could not read this file.");
    }
    setFileBusy(false);
  };

  const updateDraftRow = (key, patch) => {
    setDraft((current) => current && { ...current, rows: current.rows.map((row) => (row.key === key ? { ...row, ...patch } : row)) });
  };

  const removeDraftRow = (key) => {
    setDraft((current) => {
      if (!current) return current;
      const rows = current.rows.filter((row) => row.key !== key);
      return rows.length ? { ...current, rows } : null;
    });
  };

  const runCheck = async () => {
    const current = batchRef.current;
    if (!current) return;
    setChecking(true);
    const out = await checkLetters({ url: GAME_SHOW_WEBHOOK_URL, base: current.base, rows: current.rows });
    if (!out.reached) {
      updateBatch({ check: { at: Date.now(), failed: true } });
    } else {
      // A letter the check cannot find is treated as not made, so it can be made again.
      const results = { ...batchRef.current.results };
      const gone = out.notOk.filter((item) => item.status === "missing" || item.status === "incomplete");
      for (const item of gone) results[item.row_id] = { made: false, error: "The final check did not find this letter." };
      updateBatch({
        results,
        check: {
          at: Date.now(),
          allGood: out.allGood,
          gone: gone.length,
          wrongTitle: out.notOk.filter((item) => item.status === "wrong_title").map((item) => item.row_id),
          duplicates: out.duplicates,
          extra: out.extra,
        },
      });
    }
    setChecking(false);
  };

  const runRows = async (rowsToSend) => {
    if (runningRef.current || !batchRef.current || !rowsToSend.length) return;
    runningRef.current = true;
    setRunning(true);
    setGroupError("");
    setStatusText(STATUS_TEXT.making);
    updateBatch({ lastGroupStartedAt: Date.now(), check: null });
    const current = batchRef.current;
    const out = await makeLetters({
      url: GAME_SHOW_WEBHOOK_URL,
      base: current.base,
      rows: rowsToSend,
      folderId: current.folder ? current.folder.id : "",
      uncertainSince: current.uncertainSince,
      onStatus: (status) => setStatusText(STATUS_TEXT[status] || ""),
      onInFlight: (startedAt) => updateBatch({ uncertainSince: startedAt }),
    });
    updateBatch({
      results: { ...batchRef.current.results, ...out.results },
      folder: out.folder || batchRef.current.folder,
      uncertainSince: out.uncertainSince,
    });
    setGroupError(out.error);
    setStatusText("");
    runningRef.current = false;
    setRunning(false);
    setNow(Date.now());
    const after = batchRef.current;
    if (!out.error && after.rows.every((row) => after.results[row.row_id] && after.results[row.row_id].made)) await runCheck();
  };

  const handleStartBatch = () => {
    if (busy || !draft || !draftCounts || draftCounts.problems) return;
    const rows = draft.rows.map((row, index) => ({
      row_id: rowIdFor(index),
      cast_name: cleanCastName(row.cast_name),
      package: row.package,
    }));
    updateBatch(null);
    updateBatch({
      version: 1,
      fileName: draft.fileName,
      base: {
        folder_group: "editors",
        mode: "batch",
        editor_name: editorName,
        batch_id: makeBatchId(new Date(), randomHex()),
        batch_started_at: new Date().toISOString(),
      },
      rows,
      results: {},
      folder: null,
      uncertainSince: 0,
      lastGroupStartedAt: 0,
      check: null,
    });
    setDraft(null);
    setFileError("");
    runRows(rows.slice(0, GROUP_SIZE));
  };

  const untried = batch ? batch.rows.filter((row) => !batch.results[row.row_id]) : [];
  const failed = batch ? batch.rows.filter((row) => batch.results[row.row_id] && !batch.results[row.row_id].made) : [];
  const madeCount = batch ? batch.rows.filter((row) => batch.results[row.row_id] && batch.results[row.row_id].made).length : 0;
  const groups = batch ? describeGroups(batch.rows.length) : { count: 0, sizes: [] };
  const groupNumber = batch ? Math.min(groups.count, Math.floor((batch.rows.length - untried.length) / GROUP_SIZE) + 1) : 0;
  const nextGroup = untried.slice(0, GROUP_SIZE);
  const waitMs = batch && untried.length ? Math.max(0, (batch.lastGroupStartedAt || 0) + MIN_GAP_BETWEEN_GROUPS_MS - now) : 0;
  const batchFinished = Boolean(batch) && !untried.length && !failed.length;

  useEffect(() => {
    if (running || waitMs <= 0) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [running, waitMs]);

  const handleNewBatch = () => {
    if (busy) return;
    if (batch && !batchFinished) {
      const sure = window.confirm(
        `${plural(batch.rows.length - madeCount, "letter")} in this list ${batch.rows.length - madeCount === 1 ? "is" : "are"} not made yet. Start a new list anyway? The letters already made stay in Google Drive.`,
      );
      if (!sure) return;
    }
    updateBatch(null);
    setGroupError("");
    setDraft(null);
    setFileError("");
  };

  const handleDownloadResults = () => {
    if (!batch) return;
    const rows = batch.rows.map((row) => {
      const result = batch.results[row.row_id] || {};
      return { ...row, doc_url: result.made ? result.doc_url : "", pdf_url: result.made ? result.pdf_url : "", error: result.made ? "" : result.error || "" };
    });
    const stamp = batch.folder && batch.folder.path && batch.folder.path.length ? batch.folder.path[batch.folder.path.length - 1] : batch.base.batch_id;
    downloadText(`Game show letters ${stamp}.csv`.replace(/[\\/:*?"<>|]/g, " "), resultsCsv(rows), "text/csv;charset=utf-8");
  };

  const stopEnter = (event) => {
    if (event.key === "Enter") event.preventDefault();
  };

  const groupsSentence = (total) => {
    const info = describeGroups(total);
    if (info.count <= 1) return "";
    const sizes = info.sizes.length > 6 ? `${info.count - 1} groups of ${GROUP_SIZE} and one of ${info.sizes[info.sizes.length - 1]}` : info.sizes.join(", ");
    return `Letters are made ${GROUP_SIZE} at a time, to keep Google Docs and our automation safe. This list has ${total} letters, so it will be made in ${info.count} groups (${sizes}). When a group is finished, you click one button to start the next group.`;
  };

  return (
    <div className="gs-panel">
      <p className="gs-intro">
        Game show letters are a fixed template. Nothing is written by AI and no transcript is needed: you give the cast name and the
        type, and the letter is saved to Google Drive as a Google Doc.
      </p>

      <label className="field-label" htmlFor="gs-mode">
        How many letters?
      </label>
      <div className="segmented-control" id="gs-mode">
        <button type="button" className={mode === "single" ? "selected" : ""} disabled={busy} onClick={() => setMode("single")}>
          One letter
        </button>
        <button type="button" className={mode === "batch" ? "selected" : ""} disabled={busy} onClick={() => setMode("batch")}>
          Many letters (upload a list)
        </button>
      </div>

      {mode === "single" && (
        <div className="gs-section">
          <div className="controls-grid">
            <div>
              <label className="field-label" htmlFor="gs-cast-name">
                Cast name
              </label>
              <input
                id="gs-cast-name"
                value={castName}
                onChange={(event) => {
                  setCastName(event.target.value);
                  setSingleError("");
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    handleCreateSingle();
                  }
                }}
                placeholder="Exactly as it should appear on the letter"
                disabled={singleBusy}
                autoComplete="off"
              />
            </div>
            <div>
              <label className="field-label" htmlFor="gs-type">
                Type
              </label>
              <div className="segmented-control" id="gs-type">
                {["standard", "vip"].map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={pkg === value ? "selected" : ""}
                    disabled={singleBusy}
                    onClick={() => {
                      setPkg(value);
                      setSingleError("");
                    }}
                  >
                    {PACKAGE_LABEL[value]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {singleInterrupted && !singleBusy && (
            <div className="notice warning">
              <p>This letter was being made when the page was closed. Press Create letter to finish it. It will not be made twice.</p>
            </div>
          )}

          <div className="action-row single-action">
            <button className="primary-action" type="button" onClick={handleCreateSingle} disabled={busy || !typedName || !pkg || Boolean(typedNameProblem)}>
              {singleBusy ? "Creating letter..." : pkg && typedName ? `Create ${PACKAGE_LABEL[pkg]} letter` : "Create letter"}
            </button>
          </div>

          {singleBusy && singleStatus && (
            <div className="generation-status" role="status" aria-live="polite">
              {singleStatus}
            </div>
          )}

          {(singleError || typedNameProblem) && (
            <div className="notice error" role="alert">
              <p>{singleError || typedNameProblem}</p>
            </div>
          )}

          {madeList.length > 0 && (
            <div className="gs-made-list">
              <div className="gs-made-head">
                <p className="field-label">Letters made in this session</p>
                <button className="secondary-action gs-small-action" type="button" onClick={handleClearMadeList}>
                  Clear list
                </button>
              </div>
              <p className="gs-help gs-made-note">
                This list is only a shortcut on this screen. Removing a letter from it, or clearing it, does not delete anything: every
                letter stays in Google Drive.
              </p>
              {madeList.map((entry) => {
                const entryTitle = entry.title || `Game Show ${PACKAGE_LABEL[entry.package]} x ${entry.cast_name}`;
                return (
                  <div className="gs-made-row" key={entry.doc_url}>
                    <div>
                      <strong>{entryTitle}</strong>
                      <span>
                        {formatTime(entry.at)}
                        {entry.folder_path && entry.folder_path.length ? ` · Folder: ${entry.folder_path.join(" / ")}` : ""}
                      </span>
                    </div>
                    <div className="gs-links">
                      <a className="doc-link" href={entry.doc_url} target="_blank" rel="noreferrer">
                        Open Doc
                      </a>
                      <a className="doc-link" href={entry.pdf_url} target="_blank" rel="noreferrer">
                        PDF
                      </a>
                      {entry.folder_url && (
                        <a className="doc-link" href={entry.folder_url} target="_blank" rel="noreferrer">
                          Open folder
                        </a>
                      )}
                      <button
                        className="gs-remove"
                        type="button"
                        onClick={() => handleRemoveMade(entry.doc_url)}
                        aria-label={`Remove ${entryTitle} from this list`}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {mode === "batch" && !batch && !draft && (
        <div className="gs-section">
          <p className="gs-step">Step 1 of 3: upload the list</p>
          <p className="gs-help">
            Upload a CSV or Excel (.xlsx) file with two columns: <strong>Cast Name</strong> and <strong>Type</strong>. Type must be
            Standard or VIP. One file can hold up to {MAX_FILE_ROWS} names. Nothing is made until you have checked the list on the next
            step.
          </p>
          <div className="gs-upload-row">
            <label className={`primary-action gs-file-button ${busy ? "disabled" : ""}`} htmlFor="gs-file">
              {fileBusy ? "Reading the file..." : "Choose a file"}
            </label>
            <input id="gs-file" className="gs-file-input" type="file" accept=".csv,.xlsx,.tsv,.txt" onChange={handleFile} disabled={busy} />
            <button className="secondary-action" type="button" onClick={() => downloadText("game-show-list-example.csv", EXAMPLE_CSV, "text/csv;charset=utf-8")}>
              Download an example file
            </button>
          </div>
          {fileError && (
            <div className="notice error" role="alert">
              <p>{fileError}</p>
            </div>
          )}
        </div>
      )}

      {mode === "batch" && !batch && draft && draftCounts && (
        <div className="gs-section">
          <p className="gs-step">Step 2 of 3: check the list</p>
          <p className="gs-help">
            <strong>{draft.fileName}</strong>: {plural(draftCounts.total, "letter")} ({draftCounts.standard} Standard, {draftCounts.vip} VIP
            {draftCounts.total - draftCounts.standard - draftCounts.vip > 0 ? `, ${draftCounts.total - draftCounts.standard - draftCounts.vip} with no type yet` : ""}).
            You can correct a name or a type here, or remove a row. Nothing is made until you press the button below.
          </p>

          {draftCounts.problems > 0 && (
            <div className="notice error" role="alert">
              <p>
                {plural(draftCounts.problems, "row")} must be fixed or removed before any letter is made. {draftCounts.problems === 1 ? "It is" : "They are"} marked in red.
              </p>
            </div>
          )}
          {draftCounts.warnings > 0 && (
            <div className="notice warning">
              <p>{plural(draftCounts.warnings, "row")} should be looked at (marked in yellow). You can still continue.</p>
            </div>
          )}
          {draftCounts.total > GROUP_SIZE && (
            <div className="notice gs-info">
              <p>{groupsSentence(draftCounts.total)}</p>
            </div>
          )}

          <div className="gs-table-wrap">
            <table className="gs-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Cast name</th>
                  <th>Type</th>
                  <th>Note</th>
                  <th aria-label="Remove" />
                </tr>
              </thead>
              <tbody>
                {draft.rows.map((row, index) => {
                  const check = draftChecks[index] || {};
                  return (
                    <tr key={row.key} className={check.problem ? "gs-row-problem" : check.warning ? "gs-row-warning" : ""}>
                      <td>{index + 1}</td>
                      <td>
                        <input
                          value={row.cast_name}
                          aria-label={`Cast name, row ${index + 1}`}
                          onChange={(event) => updateDraftRow(row.key, { cast_name: event.target.value })}
                          onBlur={(event) => updateDraftRow(row.key, { cast_name: cleanCastName(event.target.value) })}
                          onKeyDown={stopEnter}
                        />
                      </td>
                      <td>
                        <select
                          value={row.package}
                          aria-label={`Type, row ${index + 1}`}
                          onChange={(event) => updateDraftRow(row.key, { package: event.target.value, type_raw: PACKAGE_LABEL[event.target.value] || "" })}
                        >
                          <option value="">Choose...</option>
                          <option value="standard">Standard</option>
                          <option value="vip">VIP</option>
                        </select>
                      </td>
                      <td className="gs-note">{check.problem || check.warning || ""}</td>
                      <td>
                        <button className="gs-remove" type="button" onClick={() => removeDraftRow(row.key)} aria-label={`Remove row ${index + 1}`}>
                          Remove
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p className="gs-help">
            The letters will be saved in the folder <strong>{editorName} / Game Show</strong>, in a new subfolder named with today&apos;s date and time.
          </p>
          <div className="action-row">
            <button className="primary-action" type="button" onClick={handleStartBatch} disabled={busy || draftCounts.problems > 0}>
              {draftCounts.total > GROUP_SIZE ? `Make the first ${GROUP_SIZE} letters (group 1 of ${describeGroups(draftCounts.total).count})` : `Make ${plural(draftCounts.total, "letter")}`}
            </button>
            <button className="secondary-action" type="button" onClick={() => setDraft(null)} disabled={busy}>
              Choose another file
            </button>
          </div>
        </div>
      )}

      {mode === "batch" && batch && (
        <div className="gs-section">
          <p className="gs-step">Step 3 of 3: make the letters</p>
          <p className="gs-help">
            {batch.fileName ? <strong>{batch.fileName}</strong> : "List"} · started {formatTime(batch.base.batch_started_at)} · folder:{" "}
            <strong>{batch.folder && batch.folder.path && batch.folder.path.length ? batch.folder.path.join(" / ") : `${batch.base.editor_name} / Game Show`}</strong>
          </p>

          <div className="gs-progress" role="progressbar" aria-valuemin={0} aria-valuemax={batch.rows.length} aria-valuenow={madeCount}>
            <div style={{ width: `${Math.round((madeCount / batch.rows.length) * 100)}%` }} />
          </div>
          <p className="gs-progress-text">
            <strong>
              {madeCount} of {plural(batch.rows.length, "letter")} made
            </strong>
            {groups.count > 1 && untried.length > 0 && ` · group ${groupNumber} of ${groups.count}${running ? " is being made" : " is next"}`}
          </p>

          {running && (
            <div className="notice gs-info" role="status" aria-live="polite">
              <p>
                <span className="gs-spinner" aria-hidden="true" /> {statusText || STATUS_TEXT.making}
              </p>
              <p>Please keep this page open.</p>
            </div>
          )}

          {!running && groupError && (
            <div className="notice error" role="alert">
              <p>{groupError}</p>
            </div>
          )}

          {!running && untried.length > 0 && (
            <>
              {!groupError && batch.uncertainSince > 0 && (
                <div className="notice warning">
                  <p>The page was closed while a group was being made. Press the button below. It first checks which of those letters already exist, so nothing is made twice.</p>
                </div>
              )}
              {groups.count > 1 && madeCount + failed.length > 0 && !groupError && !batch.uncertainSince && (
                <div className="notice success">
                  <p>
                    Group {groupNumber - 1} of {groups.count} is finished. Click the button to make the next {plural(nextGroup.length, "letter")}.
                  </p>
                </div>
              )}
              <div className="action-row single-action">
                <button className="primary-action" type="button" onClick={() => runRows(nextGroup)} disabled={busy || waitMs > 0}>
                  {waitMs > 0
                    ? `Ready in ${Math.ceil(waitMs / 1000)} seconds (a short pause keeps Google happy)`
                    : groupError || batch.uncertainSince > 0
                      ? `Try again: make ${plural(nextGroup.length, "letter")} (group ${groupNumber} of ${groups.count})`
                      : madeCount + failed.length === 0
                        ? `Make ${plural(nextGroup.length, "letter")}${groups.count > 1 ? ` (group 1 of ${groups.count})` : ""}`
                        : `Make the next ${plural(nextGroup.length, "letter")} (group ${groupNumber} of ${groups.count})`}
                </button>
              </div>
            </>
          )}

          {!running && failed.length > 0 && (
            <>
              <div className="notice error" role="alert">
                <p>
                  {plural(failed.length, "letter")} {failed.length === 1 ? "was" : "were"} not made. {failed.length === 1 ? "It is" : "They are"} marked in red in the list below. Trying again is safe: a letter is never made twice.
                </p>
              </div>
              {untried.length === 0 && (
                <div className="action-row single-action">
                  <button className="primary-action" type="button" onClick={() => runRows(failed.slice(0, GROUP_SIZE))} disabled={busy}>
                    Try again for {failed.length > GROUP_SIZE ? `the first ${GROUP_SIZE} of the ${failed.length} letters` : plural(failed.length, "letter")} not made
                  </button>
                </div>
              )}
            </>
          )}

          {batchFinished && checking && (
            <div className="notice gs-info" role="status" aria-live="polite">
              <p>
                <span className="gs-spinner" aria-hidden="true" /> All letters are made. Checking every letter one more time...
              </p>
            </div>
          )}
          {batchFinished && !checking && batch.check && batch.check.allGood && (
            <div className="notice success" role="status">
              <p>
                <strong>All {plural(batch.rows.length, "letter")} are made and checked.</strong> Every letter is in the folder with the right name and type.
              </p>
            </div>
          )}
          {batchFinished && !checking && batch.check && batch.check.failed && (
            <div className="notice warning">
              <p>All letters are made, but the final check could not be run. Press Check again.</p>
            </div>
          )}
          {batchFinished && !checking && batch.check && !batch.check.failed && !batch.check.allGood && (
            <div className="notice warning" role="alert">
              <p>All letters are made, but the final check found something to look at:</p>
              {batch.check.duplicates.map((item) => {
                const row = batch.rows.find((candidate) => candidate.row_id === item.row_id);
                return (
                  <p key={item.row_id}>
                    {row ? row.cast_name : item.row_id} has an extra copy:{" "}
                    {item.urls.map((url, index) => (
                      <a key={url} href={url} target="_blank" rel="noreferrer">
                        extra copy {index + 1}
                      </a>
                    ))}
                    . Please move the extra copy to the bin.
                  </p>
                );
              })}
              {batch.check.wrongTitle.length > 0 && <p>{plural(batch.check.wrongTitle.length, "letter")} has a title that was changed after it was made.</p>}
              {batch.check.extra.map((item) => (
                <p key={item.doc_url}>
                  A letter that is not on this list is in the same batch:{" "}
                  <a href={item.doc_url} target="_blank" rel="noreferrer">
                    {item.title}
                  </a>
                </p>
              ))}
            </div>
          )}
          {batchFinished && !checking && (!batch.check || batch.check.failed || !batch.check.allGood) && (
            <div className="action-row single-action">
              <button className="secondary-action" type="button" onClick={runCheck} disabled={busy}>
                Check again
              </button>
            </div>
          )}

          <div className="gs-result-actions">
            {batch.folder && batch.folder.url && (
              <a className="doc-link" href={batch.folder.url} target="_blank" rel="noreferrer">
                Open the folder
              </a>
            )}
            <button className="secondary-action" type="button" onClick={handleDownloadResults} disabled={madeCount === 0}>
              Download the list with links (CSV)
            </button>
            <button className="secondary-action" type="button" onClick={handleNewBatch} disabled={busy}>
              Start a new list
            </button>
          </div>

          <div className="gs-table-wrap">
            <table className="gs-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Cast name</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Links</th>
                </tr>
              </thead>
              <tbody>
                {batch.rows.map((row, index) => {
                  const result = batch.results[row.row_id];
                  return (
                    <tr key={row.row_id} className={result && !result.made ? "gs-row-problem" : ""}>
                      <td>{index + 1}</td>
                      <td>{row.cast_name}</td>
                      <td>{PACKAGE_LABEL[row.package]}</td>
                      <td className="gs-note">{!result ? "Waiting" : result.made ? "Made" : `Not made: ${result.error}`}</td>
                      <td>
                        {result && result.made && (
                          <span className="gs-links">
                            <a href={result.doc_url} target="_blank" rel="noreferrer">
                              Doc
                            </a>
                            <a href={result.pdf_url} target="_blank" rel="noreferrer">
                              PDF
                            </a>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
