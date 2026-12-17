# Green Light V2 Conditional Approval

Separate content-first dashboard for the V2 Inside Success TV Conditional Casting Approval letter.

## Boundaries

- This app is separate from the current production Green Light dashboard.
- It calls only the V2 n8n webhooks configured in `VITE_V2_N8N_WEBHOOK_URL` and `VITE_V2_N8N_SAVE_WEBHOOK_URL`.
- Draft generation does not create a Google Doc. The edited draft is sent to Google Drive only after clicking the save button.
- Generated documents are named with `V2`.
- The V2 workflow uses Rudy's Conditional Casting Approval template and Rudy Framework Brief for content slot filling.
- Links inside a letter must never point at this site's address (it has no login). Media packs live in Google Drive, owned by Syed, view-only for anyone with the link. The pictures under `public/workflow-assets/` must stay where they are: Google fetches them when a letter is built, and letters sent before 2026-12-18 link to the `media-kit` pictures there.

## Game show letters

The sixth show variant, Game Show, makes the Standard and VIP game show letters. They are a fixed template: no AI and no transcript, only the cast name and the type.

- One letter, or many from a CSV or Excel file with two columns (Cast Name, Type), made 20 at a time.
- The media pack link in these letters opens a PDF in Google Drive (owned by Syed, view-only for anyone with the link), not a file on this site.
- It calls a separate n8n workflow (`VITE_GAME_SHOW_N8N_WEBHOOK_URL`, default `https://insidesuccess.app.n8n.cloud/webhook/green-light-game-show-letters`), which copies a private master Google Doc. The V2 letter workflow is not involved.
- Code: `src/GameShow.jsx`, `src/gameShowRules.js`, `src/gameShowApi.js`, tests in `tests/`. Details: `n8n/WORKFLOW_CHANGELOG.md`, entry of 2026-12-18.

## Local Commands

```bash
npm install
npm run build
npm run lint
npm test
```

Do not use a local dev server for this project unless explicitly approved.
