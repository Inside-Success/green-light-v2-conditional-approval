// Game Show letters - Replace Step
// Entry point of the "fill in the name" loop. Runs again only for letters Google was too busy to fill in.
const state = $input.first().json;
return [{ json: { ...state, n_replace: state.ok ? state.rows.filter((row) => row.state === 'staged').length : 0 } }];
