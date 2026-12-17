// Game Show letters - Fan Out Moves
const state = $input.first().json;
return state.rows
  .filter((row) => row.state === 'filled')
  .map((row) => ({
    json: {
      row_id: row.row_id,
      url: `https://www.googleapis.com/drive/v3/files/${row.doc_id}?addParents=${state.target_folder_id}&removeParents=${state.staging_folder_id}&fields=id,name,parents&supportsAllDrives=true`,
      body: { name: row.title },
    },
  }));
