// Game Show letters - Collect Moves
const state = $('Move Step').first().json;
const sent = $('Fan Out Moves').all();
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
  if (row.state !== 'filled') return row;
  const res = outcome.get(row.row_id);
  const parents = res && res.body && Array.isArray(res.body.parents) ? res.body.parents : [];
  if (res && res.statusCode === 200 && parents.includes(state.target_folder_id) && !parents.includes(state.staging_folder_id)) {
    return { ...row, state: 'done' };
  }
  return { ...row, state: 'failed', retry: true, error: `The finished letter could not be moved into the folder (${describe(res)}).` };
});
return [{ json: { ...state, rows } }];
