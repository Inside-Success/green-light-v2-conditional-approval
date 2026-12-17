// Game Show letters - Folder Created
const state = $('Pick Folder').first().json;
const res = $input.first().json || {};
const file = res.statusCode === 200 && res.body && res.body.id ? res.body : null;
if (!file) {
  return [{
    json: {
      ...state,
      ok: false,
      status: 500,
      need_create: false,
      error: 'Google Drive could not create the folder for these letters. No letter was created by this request. Please try again.',
    },
  }];
}
const next = { ...state, parent_id: file.id, level_index: state.level_index + 1, folder_path: [...state.folder_path, file.name], need_create: false };
delete next.create_body;
return [{ json: next }];
