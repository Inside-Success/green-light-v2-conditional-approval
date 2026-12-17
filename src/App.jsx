import { useEffect, useMemo, useState } from "react";
import { validateClientPayload } from "./validation.js";
import GameShowPanel from "./GameShow.jsx";

const V2_WEBHOOK_URL =
  import.meta.env.VITE_V2_N8N_WEBHOOK_URL ||
  "https://insidesuccess.app.n8n.cloud/webhook/green-light-v2-conditional-approval";

const V2_ASYNC_WEBHOOK_URL =
  import.meta.env.VITE_V2_N8N_ASYNC_WEBHOOK_URL ||
  "https://insidesuccess.app.n8n.cloud/webhook/green-light-v2-conditional-approval-start";

const V2_STATUS_WEBHOOK_URL =
  import.meta.env.VITE_V2_N8N_STATUS_WEBHOOK_URL ||
  "https://insidesuccess.app.n8n.cloud/webhook/green-light-v2-conditional-approval-status";

const V2_SAVE_WEBHOOK_URL =
  import.meta.env.VITE_V2_N8N_SAVE_WEBHOOK_URL ||
  "https://insidesuccess.app.n8n.cloud/webhook/green-light-v2-conditional-approval-save";

const V2_REFINE_WEBHOOK_URL =
  import.meta.env.VITE_V2_N8N_REFINE_WEBHOOK_URL ||
  "https://insidesuccess.app.n8n.cloud/webhook/green-light-v2-conditional-approval-refine";

const DEFAULT_DEADLINE = "Sunday 11.59pm EST";
const SESSION_STORAGE_KEY = "green-light-v2-dashboard-session-v1";
const EDITOR_STORAGE_KEY = "green-light-v2-editor-settings-v1";
const DEFAULT_EDITOR_NAME = "Adedokun Adedoyin";
const EDITOR_OPTIONS = [DEFAULT_EDITOR_NAME, "Syed", "Sheena"];
const FIRST_POLL_DELAY_MS = 15000;
const POLL_INTERVAL_MS = 5000;
const MAX_GENERATION_WAIT_MS = 10 * 60 * 1000;
const SLOW_GENERATION_NOTICE_MS = 90 * 1000;

const wait = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

async function readJsonResponse(response) {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    return { message: text };
  }
}

function readSessionState() {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.sessionStorage.getItem(SESSION_STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

function normalizeEditorName(value) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim();
}

function readEditorSettings() {
  if (typeof window === "undefined") {
    return { selectedEditorName: DEFAULT_EDITOR_NAME };
  }

  try {
    const parsed = JSON.parse(window.localStorage.getItem(EDITOR_STORAGE_KEY) || "{}");
    const selectedEditorName = normalizeEditorName(parsed.selectedEditorName);
    const allowedName = EDITOR_OPTIONS.find(
      (name) => name.toLowerCase() === selectedEditorName.toLowerCase(),
    );

    return {
      selectedEditorName: allowedName || DEFAULT_EDITOR_NAME,
    };
  } catch {
    return { selectedEditorName: DEFAULT_EDITOR_NAME };
  }
}

const SHOW_TYPE_LABELS = {
  normal: "Normal",
  nlceo: "Next Level CEO",
  reality: "Reality Show",
  mansion: "Mansion of Money",
  island: "Entrepreneurs Island",
  gameshow: "Game Show",
};
// Game show letters are a fixed template made by their own workflow: no transcript, no AI, no draft.
const GAME_SHOW_TYPE = "gameshow";
const SHOW_TYPES_WITHOUT_DEADLINE = ["nlceo", "mansion", "island"];
const MANSION_PATTERN = /\bmansion\s+of\s+money\b/i;
const ISLAND_PATTERN = /\bentrepreneur(?:'|’)?s?\s+island\b/i;
const MANSION_LOOSE_PATTERN = /\bmansion\b/i;
const ISLAND_LOOSE_PATTERN = /\bisland\b/i;
// The Normal-show pitch name-drops "Love Island", so it must not count as an Island mention.
const LOVE_ISLAND_PATTERN = /\blove\s+island\b/gi;
const NLCEO_PATTERN = /\bnext\s*level\s*ceo\b|\bnlceo\b/i;
const REALITY_SHOW_NAME_PATTERN =
  /\b(business race|flipping for fortune|startup lockdown|millionaire match house|love or business)\b/i;
const REALITY_GENERIC_PATTERN = /\breality\s+(?:show|series|tv|television|competition)\b/gi;

function getTranscriptMentions(transcript) {
  const value = transcript.toLowerCase();
  return {
    nlceo: NLCEO_PATTERN.test(value),
    mansion: MANSION_PATTERN.test(value),
    mansionLoose: MANSION_LOOSE_PATTERN.test(value),
    island: ISLAND_PATTERN.test(value),
    islandLoose: ISLAND_LOOSE_PATTERN.test(value.replace(LOVE_ISLAND_PATTERN, " ")),
    otherRealityShow: REALITY_SHOW_NAME_PATTERN.test(value),
    genericReality: (value.match(REALITY_GENERIC_PATTERN) || []).length >= 2,
  };
}

function getTranscriptShowSignal(transcript) {
  const mentions = getTranscriptMentions(transcript);
  if (mentions.nlceo) {
    return "nlceo";
  }
  if (mentions.mansion && !mentions.island) {
    return "mansion";
  }
  if (mentions.island && !mentions.mansion) {
    return "island";
  }
  if ((mentions.mansion && mentions.island) || mentions.otherRealityShow || mentions.genericReality) {
    return "reality";
  }
  return "normal";
}

function describeShowSignal(signal) {
  if (signal === "nlceo") return "Next Level CEO";
  if (signal === "mansion") return "Mansion of Money";
  if (signal === "island") return "Entrepreneurs Island";
  if (signal === "reality") return "a reality show";
  return "a normal show";
}

// Only warn on a clear contradiction between the transcript and the selected variant, so the
// warning means "wrong transcript pasted" rather than "the call also mentioned another show".
// - Mansion / Island: fine when the transcript mentions the selected show in any form (even just
//   "the mansion" / "the island"); warn only when it never does AND the transcript points at another
//   show (the other branded show in any form, a named reality show, or Next Level CEO).
// - Reality: fine with any reality-show mention (incl. Mansion / Island); warn only on Next Level CEO.
// - Normal / Next Level CEO: unchanged, warn whenever the transcript signal differs.
function getVariantWarning(transcript, showType) {
  if (!transcript.trim()) {
    return "";
  }
  const mentions = getTranscriptMentions(transcript);
  const selectedLabel = SHOW_TYPE_LABELS[showType] || "Normal";
  const warn = (subject) => `Transcript appears to mention ${subject}, but the selected variant is ${selectedLabel}.`;
  if (showType === "mansion" || showType === "island") {
    const mentionsSelected = showType === "mansion"
      ? mentions.mansion || mentions.mansionLoose
      : mentions.island || mentions.islandLoose;
    if (mentionsSelected) {
      return "";
    }
    if (showType === "mansion" && (mentions.island || mentions.islandLoose)) return warn("Entrepreneurs Island");
    if (showType === "island" && (mentions.mansion || mentions.mansionLoose)) return warn("Mansion of Money");
    if (mentions.otherRealityShow) return warn("a different reality show");
    if (mentions.nlceo) return warn("Next Level CEO");
    return "";
  }
  if (showType === "reality") {
    const mentionsAnyRealityShow =
      mentions.mansion || mentions.island || mentions.otherRealityShow || mentions.genericReality;
    return mentions.nlceo && !mentionsAnyRealityShow ? warn("Next Level CEO") : "";
  }
  const showSignal = getTranscriptShowSignal(transcript);
  return showSignal !== showType ? warn(describeShowSignal(showSignal)) : "";
}

function StatusPill({ status }) {
  const label =
    status === "success"
      ? "Validated"
      : status === "error"
        ? "Blocked"
        : status === "refining"
          ? "Refining"
        : status === "saving"
          ? "Saving"
        : status === "loading"
          ? "Generating"
          : "Ready";

  return <span className={`status-pill ${status || "idle"}`}>{label}</span>;
}

function createRestoredDraft(savedState) {
  if (!savedState?.draftText) return [];
  return [
    {
      id: "restored-draft",
      label: savedState.result?.guest_name || savedState.clientName || "Draft",
      payload: savedState.result || null,
      draftText: savedState.draftText || "",
      savedDoc: savedState.savedDoc || null,
      saveError: "",
      multiClient: false,
      targetClientName: savedState.clientName || "",
      targetClientPosition: 1,
      letterCount: 1,
      clientNames: savedState.clientName ? [savedState.clientName] : [],
    },
  ];
}

export default function App() {
  const [savedState] = useState(readSessionState);
  const [savedEditorSettings] = useState(readEditorSettings);
  const [selectedEditorName, setSelectedEditorName] = useState(
    savedEditorSettings.selectedEditorName,
  );
  const [transcript, setTranscript] = useState(savedState.transcript || "");
  const [clientName, setClientName] = useState(savedState.clientName || "");
  const [showType, setShowType] = useState(savedState.showType || "normal");
  const [multiClientEnabled, setMultiClientEnabled] = useState(
    Boolean(savedState.multiClientEnabled),
  );
  const [multiClientLetterCount, setMultiClientLetterCount] = useState(
    savedState.multiClientLetterCount || 2,
  );
  const [targetClientName, setTargetClientName] = useState(savedState.targetClientName || "");
  const [clientOneName, setClientOneName] = useState(savedState.clientOneName || "");
  const [clientTwoName, setClientTwoName] = useState(savedState.clientTwoName || "");
  const deadlineText = DEFAULT_DEADLINE;
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isRefining, setIsRefining] = useState(false);
  const [refineInstructions, setRefineInstructions] = useState("");
  const [drafts, setDrafts] = useState(
    Array.isArray(savedState.drafts) && savedState.drafts.length
      ? savedState.drafts
      : createRestoredDraft(savedState),
  );
  const [activeDraftIndex, setActiveDraftIndex] = useState(savedState.activeDraftIndex || 0);
  const [error, setError] = useState("");
  const [generationStatus, setGenerationStatus] = useState("");
  const [saveNotice, setSaveNotice] = useState(null);
  const [gameShowBusy, setGameShowBusy] = useState(false);
  const isGameShow = showType === GAME_SHOW_TYPE;

  const clientValidation = useMemo(
    () =>
      validateClientPayload({
        transcript,
        showType,
        deadlineText,
        multiClientEnabled,
        multiClientLetterCount,
        targetClientName,
      }),
    [deadlineText, multiClientEnabled, multiClientLetterCount, showType, targetClientName, transcript],
  );

  const variantWarning = useMemo(
    () => getVariantWarning(transcript, showType),
    [showType, transcript],
  );

  useEffect(() => {
    const activeDraft = drafts[activeDraftIndex] || null;
    const titleName =
      activeDraft?.savedDoc?.guest_name ||
      activeDraft?.payload?.guest_name ||
      activeDraft?.targetClientName ||
      clientName.trim() ||
      "Ready";
    document.title = `V2 Green Light - ${titleName}`;
  }, [activeDraftIndex, clientName, drafts]);

  useEffect(() => {
    const nextState = {
      transcript,
      clientName,
      showType,
      multiClientEnabled,
      multiClientLetterCount,
      targetClientName,
      clientOneName,
      clientTwoName,
      drafts,
      activeDraftIndex,
    };
    try {
      window.sessionStorage.setItem(
        SESSION_STORAGE_KEY,
        JSON.stringify(nextState),
      );
    } catch {
      // Session restore is a convenience only; generation must keep working.
    }
  }, [
    activeDraftIndex,
    clientName,
    clientOneName,
    clientTwoName,
    drafts,
    multiClientEnabled,
    multiClientLetterCount,
    showType,
    targetClientName,
    transcript,
  ]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        EDITOR_STORAGE_KEY,
        JSON.stringify({ selectedEditorName }),
      );
    } catch {
      // Editor persistence is a convenience only; saving still defaults safely.
    }
  }, [selectedEditorName]);

  const activeDraft = drafts[activeDraftIndex] || null;
  const draftText = activeDraft?.draftText || "";
  const savedDoc = activeDraft?.savedDoc || null;
  const saveError = activeDraft?.saveError || "";

  const updateActiveDraft = (patch) => {
    setDrafts((currentDrafts) =>
      currentDrafts.map((draft, index) =>
        index === activeDraftIndex ? { ...draft, ...patch } : draft,
      ),
    );
  };

  const handleEditorChange = (event) => {
    const nextValue = normalizeEditorName(event.target.value);
    const allowedName = EDITOR_OPTIONS.find(
      (name) => name.toLowerCase() === nextValue.toLowerCase(),
    );
    setSelectedEditorName(allowedName || DEFAULT_EDITOR_NAME);
  };

  const buildGenerationRequests = () => {
    if (!multiClientEnabled) {
      const cleanClientName = clientName.trim();
      return [
        {
          label: cleanClientName || "Draft",
          clientName: cleanClientName,
          targetClientName: cleanClientName,
          targetClientPosition: 1,
          multiClient: false,
          letterCount: 1,
          clientNames: cleanClientName ? [cleanClientName] : [],
        },
      ];
    }

    if (Number(multiClientLetterCount) === 1) {
      const targetName = targetClientName.trim();
      return [
        {
          label: targetName,
          clientName: targetName,
          targetClientName: targetName,
          targetClientPosition: 1,
          multiClient: true,
          letterCount: 1,
          clientNames: [targetName],
        },
      ];
    }

    const clientNames = [clientOneName.trim(), clientTwoName.trim()];
    return [0, 1].map((index) => ({
      label: clientNames[index] || `Client ${index + 1}`,
      clientName: clientNames[index],
      targetClientName: clientNames[index],
      targetClientPosition: index + 1,
      multiClient: true,
      letterCount: 2,
      clientNames: clientNames.filter(Boolean),
    }));
  };

  const pollGenerationJob = async (jobId, label) => {
    const startedAt = Date.now();
    let transientFailures = 0;
    let isFirstPoll = true;

    while (Date.now() - startedAt < MAX_GENERATION_WAIT_MS) {
      await wait(isFirstPoll ? FIRST_POLL_DELAY_MS : POLL_INTERVAL_MS);
      isFirstPoll = false;

      let response;
      let payload;
      try {
        const statusUrl = new URL(V2_STATUS_WEBHOOK_URL);
        statusUrl.searchParams.set("job_id", jobId);
        statusUrl.searchParams.set("_", String(Date.now()));

        response = await fetch(statusUrl.toString(), {
          method: "GET",
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        payload = await readJsonResponse(response);
      } catch (caughtError) {
        transientFailures += 1;
        if (transientFailures >= 8) {
          throw new Error(
            caughtError.message ||
              "V2 generation is still running, but the dashboard could not reconnect to the status endpoint.",
          );
        }
        setGenerationStatus(`${label}: still generating, reconnecting to status...`);
        continue;
      }

      transientFailures = 0;

      if (!response.ok) {
        throw new Error(
          payload?.error ||
            payload?.message ||
            `V2 status check failed with status ${response.status}`,
        );
      }

      if (payload?.status === "complete" || payload?.mode === "draft") {
        return payload;
      }

      if (payload?.status === "failed" || payload?.ok === false) {
        throw new Error(
          payload?.error ||
            payload?.message ||
            "V2 generation failed before a draft was ready.",
        );
      }

      const elapsedMs = Date.now() - startedAt;
      if (elapsedMs > SLOW_GENERATION_NOTICE_MS) {
        const elapsedSeconds = Math.round(elapsedMs / 1000);
        setGenerationStatus(
          `${label}: still generating after ${elapsedSeconds}s. This is longer than usual (most drafts take under a minute). Keep this tab open; if nothing arrives within 10 minutes the dashboard will stop and you can generate again.`,
        );
        continue;
      }

      setGenerationStatus(
        `${label}: ${payload?.progress || "Still generating with Sonnet 4.6..."}`,
      );
    }

    throw new Error(
      `${label}: no draft arrived within 10 minutes. The generation may have finished in the background but its result could not be retrieved. Please generate this letter again; if it happens repeatedly, let Syed know.`,
    );
  };

  const requestDraftPayload = async (requestBody, label) => {
    if (V2_ASYNC_WEBHOOK_URL && V2_STATUS_WEBHOOK_URL) {
      let startResponse;
      let startPayload;
      try {
        setGenerationStatus(`${label}: starting background generation...`);
        startResponse = await fetch(V2_ASYNC_WEBHOOK_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(requestBody),
        });
        startPayload = await readJsonResponse(startResponse);
      } catch (caughtError) {
        throw new Error(
          caughtError.message ||
            "The dashboard could not start V2 generation. Please try again.",
        );
      }

      if (!startResponse.ok || !startPayload?.job_id) {
        throw new Error(
          startPayload?.error ||
            startPayload?.message ||
            `V2 async start failed with status ${startResponse.status}`,
        );
      }

      setGenerationStatus(`${label}: generating with Sonnet 4.6...`);
      return await pollGenerationJob(startPayload.job_id, label);
    }

    const response = await fetch(V2_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(requestBody),
    });
    const payload = await readJsonResponse(response);

    if (!response.ok || payload?.ok === false) {
      const message =
        payload?.error ||
        payload?.message ||
        `V2 workflow failed with status ${response.status}`;
      throw new Error(message);
    }

    return payload;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    // Game show letters have their own buttons; pressing Enter there must never start an AI letter.
    if (isGameShow) return;
    setDrafts([]);
    setActiveDraftIndex(0);
    setError("");
    setGenerationStatus("");
    setSaveNotice(null);
    setRefineInstructions("");

    if (!clientValidation.ok) {
      setError(clientValidation.errors[0]);
      return;
    }

    setIsGenerating(true);
    try {
      const generationRequests = buildGenerationRequests();
      const generatedDrafts = [];

      for (const [index, generationRequest] of generationRequests.entries()) {
        const label =
          generationRequests.length > 1
            ? `Draft ${index + 1} of ${generationRequests.length}`
            : "Draft";
        const payload = await requestDraftPayload(
          {
            content: transcript,
            transcript,
            client_name: generationRequest.clientName,
            show_type: showType,
            deadline_text: SHOW_TYPES_WITHOUT_DEADLINE.includes(showType) ? "" : deadlineText.trim(),
            requested_output: "v2_conditional_casting_approval",
            multi_client: generationRequest.multiClient,
            multi_client_letter_count: generationRequest.letterCount,
            target_client_name: generationRequest.targetClientName,
            target_client_position: generationRequest.targetClientPosition,
            client_names: generationRequest.clientNames,
            timestamp: new Date().toISOString(),
          },
          label,
        );

        const generatedDraft =
          payload?.draft_text || payload?.preview || payload?.letter_text || "";

        generatedDrafts.push({
          id: `${Date.now()}-${index}`,
          label: payload?.guest_name || generationRequest.label,
          payload,
          draftText: generatedDraft,
          savedDoc: null,
          saveError: "",
          multiClient: generationRequest.multiClient,
          targetClientName: generationRequest.targetClientName,
          targetClientPosition: generationRequest.targetClientPosition,
          letterCount: generationRequest.letterCount,
          clientNames: generationRequest.clientNames,
        });
      }

      setGenerationStatus("Draft ready.");
      setDrafts(generatedDrafts);
      setActiveDraftIndex(0);
    } catch (caughtError) {
      const message = caughtError.message || "V2 generation failed.";
      setError(
        message === "Failed to fetch"
          ? "The dashboard could not reach n8n. Please check the connection and try again."
          : message,
      );
    } finally {
      setIsGenerating(false);
      window.setTimeout(() => setGenerationStatus(""), 1200);
    }
  };

  const handleSaveToDrive = async () => {
    if (!activeDraft) {
      setError("Generate a V2 letter before sending to Google Drive.");
      return;
    }

    updateActiveDraft({ saveError: "", savedDoc: null });

    const cleanDraft = draftText.trim();
    if (!cleanDraft) {
      updateActiveDraft({
        saveError: "Generate or paste an edited V2 letter before sending to Google Drive.",
      });
      return;
    }

    setIsSaving(true);
    try {
      const cleanEditorName = normalizeEditorName(selectedEditorName) || DEFAULT_EDITOR_NAME;
      const response = await fetch(V2_SAVE_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          letter_text: cleanDraft,
          draft_text: cleanDraft,
          show_type: activeDraft.payload?.show_type || showType,
          guest_name: activeDraft.payload?.guest_name || "",
          client_name: activeDraft.targetClientName || clientName.trim(),
          doc_title: activeDraft.payload?.doc_title || "",
          warnings: activeDraft.payload?.warnings || [],
          multi_client: Boolean(activeDraft.multiClient),
          multi_client_letter_count: activeDraft.letterCount || 1,
          target_client_name: activeDraft.targetClientName || "",
          target_client_position: activeDraft.targetClientPosition || 1,
          editor_name: cleanEditorName,
          editorName: cleanEditorName,
          requested_output: "v2_conditional_casting_approval_save",
          timestamp: new Date().toISOString(),
        }),
      });

      const text = await response.text();
      let payload;
      try {
        payload = JSON.parse(text);
      } catch {
        payload = { message: text };
      }

      if (!response.ok || payload?.ok === false) {
        const message =
          payload?.error ||
          payload?.message ||
          `V2 save workflow failed with status ${response.status}`;
        throw new Error(message);
      }

      updateActiveDraft({ savedDoc: payload, saveError: "" });
      setSaveNotice({
        docTitle: payload?.doc_title || "Google Doc",
        documentUrl: payload?.document_url || "",
        editorName: payload?.editor_name || cleanEditorName,
      });
    } catch (caughtError) {
      setSaveNotice(null);
      updateActiveDraft({ saveError: caughtError.message || "V2 Google Drive save failed." });
    } finally {
      setIsSaving(false);
    }
  };

  const handleRefineDraft = async (event) => {
    event?.preventDefault?.();

    if (!activeDraft) {
      setError("Generate a V2 letter before using AI refine.");
      return;
    }

    const cleanDraft = draftText.trim();
    const cleanInstructions = refineInstructions.trim();
    if (!cleanDraft) {
      updateActiveDraft({
        saveError: "Generate or paste an edited V2 letter before using AI refine.",
      });
      return;
    }
    if (!cleanInstructions) {
      updateActiveDraft({ saveError: "Enter what you want AI to refine first." });
      return;
    }

    setIsRefining(true);
    setError("");
    setSaveNotice(null);
    updateActiveDraft({ saveError: "" });

    try {
      const response = await fetch(V2_REFINE_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          draft_text: cleanDraft,
          letter_text: cleanDraft,
          instructions: cleanInstructions,
          query: cleanInstructions,
          transcript,
          content: transcript,
          show_type: activeDraft.payload?.show_type || showType,
          guest_name: activeDraft.payload?.guest_name || "",
          client_name: activeDraft.targetClientName || clientName.trim(),
          doc_title: activeDraft.payload?.doc_title || "",
          warnings: activeDraft.payload?.warnings || [],
          multi_client: Boolean(activeDraft.multiClient),
          multi_client_letter_count: activeDraft.letterCount || 1,
          target_client_name: activeDraft.targetClientName || "",
          target_client_position: activeDraft.targetClientPosition || 1,
          timestamp: new Date().toISOString(),
        }),
      });

      const payload = await readJsonResponse(response);
      if (!response.ok || payload?.ok === false) {
        throw new Error(
          payload?.error ||
            payload?.message ||
            `V2 refine workflow failed with status ${response.status}`,
        );
      }

      const refinedDraft = payload?.draft_text || payload?.preview || "";
      if (!refinedDraft.trim()) {
        throw new Error("V2 refine returned an empty draft.");
      }

      updateActiveDraft({
        draftText: refinedDraft,
        savedDoc: null,
        saveError: "",
        label: payload?.guest_name || activeDraft.label,
        payload: {
          ...(activeDraft.payload || {}),
          ...payload,
          warnings: Array.isArray(payload?.warnings)
            ? payload.warnings
            : activeDraft.payload?.warnings || [],
        },
      });
      setRefineInstructions("");
    } catch (caughtError) {
      updateActiveDraft({ saveError: caughtError.message || "V2 AI refine failed." });
    } finally {
      setIsRefining(false);
    }
  };

  const handleStartNew = () => {
    setTranscript("");
    setClientName("");
    setShowType("normal");
    setMultiClientEnabled(false);
    setMultiClientLetterCount(2);
    setTargetClientName("");
    setClientOneName("");
    setClientTwoName("");
    setDrafts([]);
    setActiveDraftIndex(0);
    setError("");
    setGenerationStatus("");
    setSaveNotice(null);
    setRefineInstructions("");
  };

  const draftWarnings = (activeDraft?.payload?.warnings || []).filter(Boolean);
  const hasDraft = draftText.trim().length > 0;
  const activeDoc = savedDoc || activeDraft?.payload;
  const showOutputPanel = drafts.length > 0 || Boolean(saveError);
  const warnings = [
    ...(clientValidation.warnings || []),
    ...(variantWarning ? [variantWarning] : []),
    ...(showOutputPanel ? [] : draftWarnings),
  ];

  return (
    <main className="app-shell">
      <section className="top-bar" aria-label="Green Light V2 status">
        <div>
          <p className="eyebrow">Inside Success TV</p>
          <h1>Green Light V2</h1>
        </div>
        <div className="top-actions">
          <label className="editor-select-wrap" htmlFor="editor-select">
            <span>Editor</span>
            <select
              id="editor-select"
              value={selectedEditorName}
              onChange={handleEditorChange}
              disabled={isGenerating || isSaving || isRefining || gameShowBusy}
            >
              {EDITOR_OPTIONS.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <button
            className="secondary-action top-start-button"
            type="button"
            onClick={handleStartNew}
            disabled={isGenerating || isSaving || isRefining || gameShowBusy}
          >
            Start New
          </button>
          <StatusPill
            status={
              isGenerating
                ? "loading"
                : isRefining
                  ? "refining"
                : isSaving
                  ? "saving"
                : error || saveError
                  ? "error"
                  : savedDoc || activeDraft?.payload
                    ? "success"
                    : "idle"
            }
          />
        </div>
      </section>

      {saveNotice && (
        <div className="top-notice success" role="status" aria-live="polite">
          <div>
            <strong>Google Doc sent successfully.</strong>
            <span>{saveNotice.docTitle}</span>
            {saveNotice.editorName && <span>Folder: {saveNotice.editorName}</span>}
          </div>
          <div className="top-notice-actions">
            {saveNotice.documentUrl && (
              <a href={saveNotice.documentUrl} target="_blank" rel="noreferrer">
                Open Doc
              </a>
            )}
            <button type="button" onClick={() => setSaveNotice(null)}>
              Close
            </button>
          </div>
        </div>
      )}

      {(isGenerating || isRefining) && (
        <div className="loading-overlay" role="status" aria-live="assertive">
          <div className="loading-dialog">
            <div className="loading-spinner" aria-hidden="true" />
            <p>{isRefining ? "Refining V2 Letter" : "Generating V2 Letter"}</p>
            <span>
              {isRefining
                ? "Applying AI changes only to editable story/name sections..."
                : generationStatus || "Preparing your draft..."}
            </span>
          </div>
        </div>
      )}

      <form className="generator-grid" onSubmit={handleSubmit}>
        {showOutputPanel && !isGameShow && <section className="panel output-panel">
          <div className="output-header">
            <div>
              <h2>Review Letter</h2>
            </div>

            <div className="output-actions">
              <button
                className="primary-action"
                type="button"
                disabled={isGenerating || isSaving || isRefining || !hasDraft}
                onClick={handleSaveToDrive}
              >
                {isSaving ? "Sending..." : "Send to Google Drive"}
              </button>

              {savedDoc?.document_url && (
                <a className="doc-link" href={savedDoc.document_url} target="_blank" rel="noreferrer">
                  Open Doc
                </a>
              )}
            </div>
          </div>

          {(activeDoc?.doc_title || activeDoc?.validation_status) && (
            <div className="metadata-strip">
              {activeDoc?.doc_title && <span>{activeDoc.doc_title}</span>}
              {activeDoc?.validation_status && <strong>{activeDoc.validation_status}</strong>}
            </div>
          )}

          {drafts.length > 1 && (
            <div className="draft-tabs" aria-label="Generated drafts">
              {drafts.map((draft, index) => (
                <button
                  key={draft.id}
                  type="button"
                  className={activeDraftIndex === index ? "selected" : ""}
                  onClick={() => setActiveDraftIndex(index)}
                >
                  {draft.label || `Client ${index + 1}`}
                </button>
              ))}
            </div>
          )}

          {draftWarnings.length > 0 && (
            <div className="notice warning output-warning" role="alert">
              {draftWarnings.map((warning) => (
                <p key={warning}>{warning}</p>
              ))}
            </div>
          )}

          <div className="refine-box">
            <label className="field-label" htmlFor="refine-instructions">
              AI refine
            </label>
            <div className="refine-row">
              <input
                id="refine-instructions"
                value={refineInstructions}
                onChange={(event) => setRefineInstructions(event.target.value)}
                placeholder="Example: improve the story flow, or fix the client name"
                disabled={isGenerating || isSaving || isRefining || !hasDraft}
              />
              <button
                className="secondary-action"
                type="button"
                onClick={handleRefineDraft}
                disabled={
                  isGenerating ||
                  isSaving ||
                  isRefining ||
                  !hasDraft
                }
              >
                {isRefining ? "Refining..." : "Refine"}
              </button>
            </div>
          </div>

          <label className="field-label" htmlFor="draft-editor">
            Draft
          </label>
          <textarea
            id="draft-editor"
            className="draft-editor"
            value={draftText}
            onChange={(event) => {
              setSaveNotice(null);
              updateActiveDraft({
                draftText: event.target.value,
                savedDoc: null,
                saveError: "",
                payload: {
                  ...(activeDraft.payload || {}),
                  validation_status: "edited",
                },
              });
            }}
            placeholder="Generated V2 letter draft will appear here. You can edit it before sending it to Google Drive."
            spellCheck="true"
          />

          {saveError && (
            <div className="notice error">
              <p>{saveError}</p>
            </div>
          )}

          {savedDoc?.document_url && (
            <div className="notice success">
              <p>V2 Google Doc created successfully.</p>
            </div>
          )}
        </section>}

        <section className={`panel input-panel ${showOutputPanel && !isGameShow ? "input-panel-compact" : ""}`}>
          <div className="section-header">
            <div>
              <h2>{isGameShow ? "Game Show Letter" : showOutputPanel ? "Regenerate" : "Generate Letter"}</h2>
            </div>
          </div>

          <div className="controls-grid">
            <div className="show-variant-field">
              <label className="field-label" htmlFor="show-type">
                Show variant
              </label>
              <div className="segmented-control six" id="show-type">
                {["normal", "nlceo", "reality", "mansion", "island", GAME_SHOW_TYPE].map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={showType === value ? "selected" : ""}
                    onClick={() => setShowType(value)}
                    disabled={gameShowBusy}
                  >
                    {SHOW_TYPE_LABELS[value]}
                  </button>
                ))}
              </div>
            </div>

            {!isGameShow && <div>
              <label className="field-label" htmlFor="client-name">
                Client name <span className="optional-label">optional</span>
              </label>
              <input
                id="client-name"
                value={clientName}
                onChange={(event) => setClientName(event.target.value)}
                placeholder="AI detects it if blank"
                disabled={multiClientEnabled}
              />
            </div>}

          </div>

          {isGameShow && (
            <GameShowPanel editorName={selectedEditorName} onBusyChange={setGameShowBusy} />
          )}

          {!isGameShow && <>
          <div className="multi-client-box">
            <div className="toggle-row">
              <div>
                <p className="toggle-title">Multi-client transcript</p>
                <p className="toggle-copy">Use only when one transcript contains more than one client.</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={multiClientEnabled}
                className={`switch-button ${multiClientEnabled ? "on" : ""}`}
                onClick={() => {
                  setMultiClientEnabled((enabled) => !enabled);
                  setDrafts([]);
                  setActiveDraftIndex(0);
                  setError("");
                }}
              >
                <span />
              </button>
            </div>

            {multiClientEnabled && (
              <div className="multi-client-fields">
                <label className="field-label" htmlFor="letter-count">
                  How many letters?
                </label>
                <div className="segmented-control compact" id="letter-count">
                  <button
                    type="button"
                    className={Number(multiClientLetterCount) === 1 ? "selected" : ""}
                    onClick={() => setMultiClientLetterCount(1)}
                  >
                    1 Letter
                  </button>
                  <button
                    type="button"
                    className={Number(multiClientLetterCount) === 2 ? "selected" : ""}
                    onClick={() => setMultiClientLetterCount(2)}
                  >
                    2 Letters
                  </button>
                </div>

                {Number(multiClientLetterCount) === 1 ? (
                  <div>
                    <label className="field-label" htmlFor="target-client-name">
                      Target client name
                    </label>
                    <input
                      id="target-client-name"
                      value={targetClientName}
                      onChange={(event) => setTargetClientName(event.target.value)}
                      placeholder="Required when generating one letter"
                    />
                  </div>
                ) : (
                  <div className="client-name-grid">
                    <div>
                      <label className="field-label" htmlFor="client-one-name">
                        Client 1 name <span className="optional-label">optional</span>
                      </label>
                      <input
                        id="client-one-name"
                        value={clientOneName}
                        onChange={(event) => setClientOneName(event.target.value)}
                        placeholder="Optional but recommended"
                      />
                    </div>
                    <div>
                      <label className="field-label" htmlFor="client-two-name">
                        Client 2 name <span className="optional-label">optional</span>
                      </label>
                      <input
                        id="client-two-name"
                        value={clientTwoName}
                        onChange={(event) => setClientTwoName(event.target.value)}
                        placeholder="Optional but recommended"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <label className="field-label" htmlFor="transcript">
            Transcript
          </label>
          <textarea
            id="transcript"
            value={transcript}
            onChange={(event) => setTranscript(event.target.value)}
            placeholder="Paste the full casting call transcript here..."
            spellCheck="false"
          />

          <div className="action-row single-action">
            <button
              className="primary-action"
              type="submit"
              disabled={isGenerating || isRefining || !clientValidation.ok}
            >
              {isGenerating ? "Generating V2 Letter..." : "Generate V2 Letter"}
            </button>
          </div>

          {isGenerating && generationStatus && (
            <div className="generation-status" role="status" aria-live="polite">
              {generationStatus}
            </div>
          )}

          {(error || warnings.length > 0) && (
            <div className={error ? "notice error" : "notice warning"}>
              {error && <p>{error}</p>}
              {warnings.map((warning) => (
                <p key={warning}>{warning}</p>
              ))}
            </div>
          )}
          </>}
        </section>
      </form>
    </main>
  );
}
