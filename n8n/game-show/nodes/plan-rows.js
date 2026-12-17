// Game Show letters - Plan Rows
// Looks at the letters that already exist for this batch, so a repeated request never makes a second
// letter for the same person. A letter still in the private staging folder is unfinished; a letter
// anywhere else is finished.
const state = $('Folders Ready').first().json;
const res = $input.first().json || {};
const none = { n_copy: 0, n_replace: 0, n_move: 0 };
if (!state.ok) return [{ json: { ...state, ...none } }];
if (!Array.isArray(res.files)) {
  return [{
    json: {
      ...state,
      ...none,
      ok: false,
      status: 500,
      error: 'Google Drive did not answer the check for letters already made. No letter was created by this request. Please try again.',
    },
  }];
}

const byKey = new Map();
const sorted = [...res.files].sort((a, b) => String(a.createdTime || '').localeCompare(String(b.createdTime || '')));
for (const file of sorted) {
  const key = file.appProperties && file.appProperties.gs_row;
  if (!key) continue;
  if (!byKey.has(key)) byKey.set(key, []);
  byKey.get(key).push(file);
}
const isStaged = (file) => Array.isArray(file.parents) && file.parents.includes(state.staging_folder_id);

const expectedKeys = new Set();
const rows = state.rows.map((row) => {
  expectedKeys.add(row.key);
  const files = byKey.get(row.key) || [];
  const finished = files.filter((file) => !isStaged(file));
  const staged = files.filter(isStaged);
  if (finished.length) {
    return {
      ...row,
      state: 'done',
      reused: true,
      doc_id: finished[0].id,
      found_title: finished[0].name,
      duplicate_doc_ids: finished.slice(1).map((file) => file.id),
    };
  }
  if (staged.length) return { ...row, state: state.action === 'verify' ? 'incomplete' : 'staged', lenient: true, doc_id: staged[0].id };
  return { ...row, state: state.action === 'verify' ? 'missing' : 'copy' };
});

const extra = sorted
  .filter((file) => !isStaged(file) && !(file.appProperties && expectedKeys.has(file.appProperties.gs_row)))
  .map((file) => ({ doc_id: file.id, title: file.name }));

return [{
  json: {
    ...state,
    rows,
    extra_docs: state.action === 'verify' ? extra : [],
    n_copy: rows.filter((row) => row.state === 'copy').length,
    n_replace: 0,
    n_move: 0,
  },
}];
