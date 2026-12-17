// Game Show letters - Check Hinted Folder
// Later groups of a batch send back the batch folder id they were given by the first group.
// It is used only if Drive confirms it is the folder that was created for this same batch;
// otherwise the folders are looked up by name as usual.
const state = $('Read Request').first().json;
const res = $input.first().json || {};
const file = res.statusCode === 200 && res.body && typeof res.body === 'object' ? res.body : null;
const valid = Boolean(
  file &&
    file.id === state.hint_folder_id &&
    file.mimeType === 'application/vnd.google-apps.folder' &&
    file.trashed !== true &&
    file.appProperties &&
    file.appProperties.gs_batch === state.batch_id,
);
if (!valid) return [{ json: { ...state, hint_folder_id: '' } }];
return [{
  json: {
    ...state,
    parent_id: file.id,
    level_index: state.levels.length,
    folder_path: state.levels.map((level, index) => (index === state.levels.length - 1 ? file.name : level.name)),
  },
}];
