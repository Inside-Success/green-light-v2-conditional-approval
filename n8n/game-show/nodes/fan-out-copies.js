// Game Show letters - Fan Out Copies
// One item per letter that has to be made. Each copy is created in the private staging folder,
// tagged with its batch and row so it can be found again.
const state = $input.first().json;
return state.rows
  .filter((row) => row.state === 'copy')
  .map((row) => ({
    json: {
      row_id: row.row_id,
      url: `https://www.googleapis.com/drive/v3/files/${row.master_id}/copy?fields=id,name,parents&supportsAllDrives=true`,
      body: {
        name: row.title,
        parents: [state.staging_folder_id],
        appProperties: { gs_batch: state.batch_id, gs_row: row.key, gs_pkg: row.package },
      },
    },
  }));
