// Game Show letters - Collect Replaces
// A letter counts as filled in only when Google reports that exactly one "[Cast Name]" was replaced.
// "Nothing replaced" is accepted only for a letter that an earlier, unanswered attempt may already have filled in.
const state = $('Replace Step').first().json;
const sent = $('Fan Out Replaces').all();
const results = $input.all();

function describe(res) {
  const status = res && res.statusCode ? `Google answered ${res.statusCode}` : 'No answer from Google';
  const detail = res && res.body && res.body.error && res.body.error.message ? `: ${String(res.body.error.message).slice(0, 160)}` : '';
  return `${status}${detail}`;
}

const outcome = new Map();
if (results.length === sent.length) {
  sent.forEach((item, index) => outcome.set(item.json.row_id, results[index].json || {}));
}
const rows = state.rows.map((row) => {
  if (row.state !== 'staged') return row;
  const res = outcome.get(row.row_id);
  const status = res && res.statusCode;
  if (status === 200) {
    const reply = res.body && Array.isArray(res.body.replies) && res.body.replies[0] && res.body.replies[0].replaceAllText;
    const changed = reply && reply.occurrencesChanged ? reply.occurrencesChanged : 0;
    if (changed === 1 || (changed === 0 && row.lenient)) return { ...row, state: 'filled' };
    return {
      ...row,
      state: 'failed',
      retry: false,
      error: `The master letter did not have exactly one [Cast Name] to fill in (found ${changed}). The letter was not released. Tell Syed.`,
    };
  }
  if (!status || status === 429 || status >= 500 || status === 403) {
    // Unknown or "too busy": try again in this same request; the earlier attempt may have gone through.
    return { ...row, lenient: true, last_error: describe(res) };
  }
  return { ...row, state: 'failed', retry: true, error: `The name could not be filled in (${describe(res)}).` };
});
const attempt = state.replace_attempt + 1;
return [{ json: { ...state, rows, replace_attempt: attempt, n_retry: rows.filter((row) => row.state === 'staged').length } }];
