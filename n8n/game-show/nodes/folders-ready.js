// Game Show letters - Folders Ready
// The folder the finished letters go into is now known (not needed for a verify request).
const state = $input.first().json;
return [{ json: { ...state, target_folder_id: state.ok && state.action === 'create' ? state.parent_id : '' } }];
