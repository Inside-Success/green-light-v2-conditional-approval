// Game Show letters - Pick Folder
// Finds the wanted folder among the subfolders of the current parent, or asks for it to be created.
const state = $('Folder Step').first().json;
const res = $input.first().json || {};
if (!state.ok) return [{ json: state }];

function cleanFolderName(value) {
  return String(value || '')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

if (!Array.isArray(res.files)) {
  return [{
    json: {
      ...state,
      ok: false,
      status: 500,
      need_create: false,
      error: 'Google Drive did not answer the folder lookup. No letter was created by this request. Please try again.',
    },
  }];
}

const level = state.levels[state.level_index];
const sameName = res.files
  .filter((file) => cleanFolderName(file.name).toLowerCase() === level.key)
  .sort((a, b) => String(a.createdTime || '').localeCompare(String(b.createdTime || '')));
// A batch folder is matched by the batch it was created for, never by name alone:
// two batches started in the same minute must not share a folder.
const match = level.tag
  ? res.files.find((file) => file.appProperties && file.appProperties.gs_batch === level.tag)
  : sameName[0];

if (match) {
  return [{
    json: {
      ...state,
      parent_id: match.id,
      level_index: state.level_index + 1,
      folder_path: [...state.folder_path, match.name],
      need_create: false,
    },
  }];
}

const name = level.tag && sameName.length ? `${level.name} (${state.batch_id.slice(-4)})` : level.name;
const createBody = { name, mimeType: 'application/vnd.google-apps.folder', parents: [state.parent_id] };
if (level.tag) createBody.appProperties = { gs_batch: level.tag };
return [{ json: { ...state, need_create: true, create_body: createBody } }];
