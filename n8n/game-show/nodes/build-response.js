// Game Show letters - Build Response
const state = $input.first().json;
const docUrl = (id) => `https://docs.google.com/document/d/${id}/edit`;
const pdfUrl = (id) => `https://docs.google.com/document/d/${id}/export?format=pdf`;

if (!state.ok) {
  return [{
    json: {
      status: state.status || 500,
      response: { ok: false, error: state.error || 'The request failed.', retry_safe: true, batch_id: state.batch_id },
    },
  }];
}

if (state.action === 'verify') {
  const rows = state.rows.map((row) => {
    const found = row.state === 'done';
    const titleOk = found && row.found_title === row.title;
    const duplicates = row.duplicate_doc_ids || [];
    let status = 'ok';
    if (row.state === 'missing') status = 'missing';
    else if (row.state === 'incomplete') status = 'incomplete';
    else if (!titleOk) status = 'wrong_title';
    else if (duplicates.length) status = 'duplicate';
    return {
      row_id: row.row_id,
      cast_name: row.cast_name,
      package: row.package,
      status,
      title: row.title,
      found_title: row.found_title || '',
      doc_id: found ? row.doc_id : '',
      doc_url: found ? docUrl(row.doc_id) : '',
      pdf_url: found ? pdfUrl(row.doc_id) : '',
      duplicate_doc_urls: duplicates.map(docUrl),
    };
  });
  const count = (status) => rows.filter((row) => row.status === status).length;
  return [{
    json: {
      status: 200,
      response: {
        ok: true,
        action: 'verify',
        batch_id: state.batch_id,
        expected: rows.length,
        found_ok: count('ok'),
        missing: count('missing'),
        incomplete: count('incomplete'),
        wrong_title: count('wrong_title'),
        duplicate: count('duplicate'),
        extra: (state.extra_docs || []).map((doc) => ({ title: doc.title, doc_url: docUrl(doc.doc_id) })),
        all_good: count('ok') === rows.length && !(state.extra_docs || []).length,
        took_ms: Date.now() - state.started_ms,
        rows,
      },
    },
  }];
}

const rows = state.rows.map((row) => {
  const done = row.state === 'done';
  return {
    row_id: row.row_id,
    cast_name: row.cast_name,
    package: row.package,
    ok: done,
    status: done ? (row.reused ? 'already_made' : 'created') : 'failed',
    title: row.title,
    doc_id: done ? row.doc_id : '',
    doc_url: done ? docUrl(row.doc_id) : '',
    pdf_url: done ? pdfUrl(row.doc_id) : '',
    error: done ? '' : row.error || 'The letter was not made.',
    retry: done ? false : row.retry !== false,
  };
});
return [{
  json: {
    status: 200,
    response: {
      ok: true,
      action: 'create',
      batch_id: state.batch_id,
      editor_name: state.editor_name,
      folder_id: state.target_folder_id,
      folder_url: `https://drive.google.com/drive/folders/${state.target_folder_id}`,
      folder_path: state.folder_path,
      created: rows.filter((row) => row.status === 'created').length,
      already_made: rows.filter((row) => row.status === 'already_made').length,
      failed: rows.filter((row) => !row.ok).length,
      fill_in_attempts: state.replace_attempt,
      took_ms: Date.now() - state.started_ms,
      rows,
    },
  },
}];
