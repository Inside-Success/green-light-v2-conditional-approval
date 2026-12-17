// Game Show letters - Fan Out Replaces
const state = $input.first().json;
return state.rows
  .filter((row) => row.state === 'staged')
  .map((row) => ({
    json: {
      row_id: row.row_id,
      url: `https://docs.googleapis.com/v1/documents/${row.doc_id}:batchUpdate`,
      body: {
        requests: [{ replaceAllText: { containsText: { text: '[Cast Name]', matchCase: true }, replaceText: row.cast_name } }],
      },
    },
  }));
