// Game Show letters - Move Step
// Letters that are filled in are moved out of staging into the folder. Anything still unfinished stays private.
const state = $input.first().json;
const rows = state.rows.map((row) =>
  row.state === 'staged'
    ? { ...row, state: 'failed', retry: true, error: `Google was too busy to fill in the name (${row.last_error || 'no answer'}). The letter was not released.` }
    : row,
);
return [{ json: { ...state, rows, n_move: state.ok ? rows.filter((row) => row.state === 'filled').length : 0 } }];
