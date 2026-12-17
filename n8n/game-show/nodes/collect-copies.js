// Game Show letters - Collect Copies
const state = $('Plan Rows').first().json;
const sent = $('Fan Out Copies').all();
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
  if (row.state !== 'copy') return row;
  const res = outcome.get(row.row_id);
  if (res && res.statusCode === 200 && res.body && res.body.id) return { ...row, state: 'staged', doc_id: res.body.id };
  return { ...row, state: 'failed', retry: true, error: `The letter could not be copied (${describe(res)}).` };
});
return [{ json: { ...state, rows } }];
