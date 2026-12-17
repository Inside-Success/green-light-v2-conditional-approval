# V2 Workflow Changelog

## 2026-12-18 - Mansion and Island letters: media pack link moved to Google Drive

Reason: same as the game show entry below. The "View the ... Media Pack" link showed the generator's own address (`green-light-v2-conditional-approval.vercel.app/workflow-assets/<show>/media-kit-2026-12.jpg`), and the generator has no login. Syed's decision (2026-12-18): the media packs live in Google Drive, owned by him, view-only for anyone with the link.

What changed:

- New folder in Syed's Drive: `Mansion and Island media packs - PUBLIC VIEW ONLY (linked from letters: never move, rename or delete)` (`16_E6lThKQhGNIpxu95PW9ZokSm8-LX9E`). It holds Boris's own one-page media pack PDFs, taken from the Dropbox links in his design docs and byte-identical to them (sha256 checked after upload): Mansion `1nUr-4asF5_wXb2KfCqcf05B_Fn6In1Q9` (26 MB), Island `19MrSQRMeL-shoOw3BTJQuyEpJE0mVdYU` (12 MB). Sharing: anyone with the link can view, owner Syed. Rendered at 2400x3300 they match the pictures hosted until now (mean difference about 2 of 255, JPEG noise), so a Prospect sees the same page as before, now as a PDF.
- One node changed, `Prepare V2 Google Doc Body` (`n8n/nodes/prepare-v2-google-doc-body.js` and its copy `n8n/v2-designed-doc-formatter.js`): each of the two shows has a new setting `mediaKitUrl`, and the link uses it. The `mediaKit` file name was removed from the two `files` settings. Nothing else in the node changed.
- The files are too large for the Drive connector (about 7 MB limit), so they were copied into Drive by a temporary private n8n helper that could only fetch those two Dropbox files into that one folder. It was deleted afterwards.

Checks before the deploy:

- Offline replay of six real saved letters (2 Mansion, 2 Island, 1 Normal, 1 Next Level CEO) through the old and the new node code: the old code reproduces each live run byte for byte; the new code gives the same output with exactly one difference, the link address, for Mansion and Island, and a byte-identical output for Normal and Next Level CEO. A Reality Show variant of the Normal run is also byte-identical. No Reality Show save was among the last 300 runs to replay directly.
- A private copy of the workflow with the new code: the same made-up Mansion and Island letters saved on the live workflow (old code) and on the copy. All 8 pages are pixel-identical, text positions are identical, and the only difference is the link.

Deployed 2026-12-17T22:26:23Z (workflow `updatedAt`), 50 nodes, active, connections, settings and name unchanged, only this node differs, published version is the new one. No run was in progress. After the deploy, on the live workflow:

- The same made-up Mansion and Island letters saved again: pixel-identical to the "before" letters on all 8 pages, link is the Drive PDF, the generator address appears nowhere in the PDF.
- Editors' dashboard: a Mansion and an Island letter generated from a made-up transcript and sent to Google Drive: 8 pages, same headings on the same pages, same picture counts, correct Drive link.
- Rep page in Magic Mike (production, signed in): a Mansion and an Island letter generated from a pasted made-up transcript and finalised: the same result.
- Editors' dashboard: a Normal letter generated and saved, to confirm the other letter types still save.
- Both Drive links open without a Google sign-in, also at phone width.

Letters made before the deploy keep the old link and are not touched, so `public/workflow-assets/<show>/media-kit-2026-12.jpg` and `media-kit.jpg` must stay hosted. The pictures inside the letter (header, banner, graphics) are still fetched by Google from `workflow-assets` when a letter is built; they are embedded in the document and their address does not appear in it.

Rollback: restore `n8n/backups/TfpAYWYtDpOLWo2M-before-media-pack-drive-link-2026-12-17T22-26-23Z.json` (or put the previous code of this one node back).

Also on 2026-12-18:

- Editors' dashboard, Game Show section (`src/GameShow.jsx`, `src/styles.css`, commit `ebef4b9`): the "Letters made in this session" list has a "Clear list" button, a "Remove" per row and an "Open folder" link per row, with a line saying that nothing is deleted from Google Drive. The list is still kept only in the browser tab.
- The repository was made private and then public again the same hour: with a private repository Vercel refuses to deploy commits whose Git author (`moonishaider`) is not a member of the Vercel team ("Git author must have access to the project on Vercel"). Before making it private again, that GitHub account has to be added to, or connected with, a member of the Vercel team.

## 2026-12-18 - Game show letters: media pack link moved to Google Drive

Reason: Adedokun noticed (Slack, 2026-12-18) that the media pack link in the letter shows the generator's own address (`green-light-v2-conditional-approval.vercel.app/workflow-assets/gameshow/...`). Anyone who removes the end of that link lands on the editors' dashboard, which has no login. Syed's decision: put the media packs in Google Drive, owned by him, viewable by anyone with the link and editable only by him. Boris also asked for the media pack to be a PDF.

What changed:

- New folder in Syed's Drive, outside the letters folder: `Game Show media packs - PUBLIC VIEW ONLY (linked from letters: never move, rename or delete)` (`1h0jm1b6d7m9nOtchcK7xtd7Cc6vcKHUy`). It holds copies of Boris's two PDFs, byte-identical to his files (checked by hash): Standard `1BR-j-5omGwf7Ap4hwd-9FQy5o_pSEtzu`, VIP `1a5nKdikt6uERgu5Jw-5ciG0ER01gH2dQ`. Sharing on each file: anyone with the link can view, owner Syed. They are our own copies, so a change to Boris's files does not affect them.
- In the two private master docs, the link on "View the Inside Success Media Pack" now points to `https://drive.google.com/file/d/<id>/view`. Only the link address was changed: the update sent every other style value back unchanged, was first run on a trial copy of each master, and the document body before and after is identical apart from the address.
- No workflow, dashboard or rep page change: the link lives only in the masters. The letter workflow and the game show workflow are unchanged.

Checks:

- One Standard and one VIP test letter made on the live workflow: 6 pages, name once, no layout difference against the reference, the Drive link on page 6, the generator address nowhere in the PDF. Pages 2 to 6 are pixel-identical to the letters made before the change; page 1 differs only where the name is.
- Both Drive links open without a Google sign-in (also at phone width) and show the right media pack. The other link in the letter (the episode on insidesuccess.tv) opens.
- The masters are still owner-only. The test letters and trial copies were binned, and the temporary helper workflow used for the edit was deleted.

Still on the old address (not changed here):

- Letters made before this change, including every Mansion of Money and Entrepreneurs Island letter since 2026-11-06, keep the old link. A link inside a sent letter cannot be changed, so the pictures under `public/workflow-assets/` must stay where they are.
- New Mansion and Island letters still get the old link, because theirs is set in `Prepare V2 Google Doc Body` in the letter workflow. Moving it is a change to the live workflow and is planned as its own step.
- The editors' dashboard still has no login (Syed's decision for now). When a login is added it must leave `/workflow-assets/` open, or the links in letters already sent stop working.
- The two hosted game show pictures (`public/workflow-assets/gameshow/`) are no longer linked from new letters. They stay, because the sample letters made on 2026-12-17 link to them.

Rollback: put the old address back on the link in the two masters (one value each).

## 2026-12-18 - Game show letters (Standard and VIP): new, separate workflow

Source: Slack group DM of 2026-12-17 (Adedokun, Boris, Luke, Syed). Adedokun asked for the game show acceptance letter in the generator, in two versions, Standard and VIP: a fixed template where only the name changes. The design docs she shared: Standard `1hwJpn5G-X-J4HhFChs3ldBEhDp7bXZqVIhoO32_ILc8`, VIP `1kZIoe1S970cnIUWjyyqqAUPKTdh7B7ZR7Mvpzh9Hq_Y`.

The letter workflow `TfpAYWYtDpOLWo2M` was **not changed** (still 50 nodes, `updatedAt` 2026-12-15T15:12:54Z). Everything here is additive.

### How it works

- No AI and no transcript. A new workflow, **"Green Light - Game Show Letters"** (`iYDGZ1cmCnEi8K5p`, 35 nodes, webhook path `green-light-game-show-letters`), copies a master Google Doc, replaces `[Cast Name]` with the name, and moves the copy into the right folder. Google makes the copy on its own side, so no pictures or document contents pass through n8n: only names and document IDs do.
- It is a separate workflow on purpose: if it ever fails or is switched off, the AI letters are not affected, and the other way round.
- **Our own master copies.** The letters are copied from two docs in a private folder in Syed's Drive (`1PEdrhSZhlROLaryI20P1eLwv1NPO14-G`, owner only, not link-shared): `MASTER - Game Show Standard letter` (`1SMaXxFpoSollXeX_Zxzsuk1DRe2bwRReN68cAoRYSxM`) and `MASTER - Game Show VIP letter` (`1FAGRIOegQv4G5gVAyDYdzNBO8GS1a_pUMIvtQroYgz4`). The shared design docs are never read at run time, so an edit to them cannot change a letter. The same folder holds an untouched snapshot of each doc as received on 2026-12-17, and the private staging folder (`1gzwAx4jrm0sGf9pxbHf6WHUF8l6phb7Y`) where a letter is built before it is moved out. Files made through the API in this Workspace get an automatic "anyone at Inside Success can view" permission; it was removed from the folder, the masters, the snapshots and the staging folder, and checked again on 2026-12-18.
- **Four corrections on our masters** (Syed's decision of 2026-12-17, not waiting for Boris; everything else is the doc as received):
  1. Page 2: "participants may be challenged to, cast members may be challenged to:" now reads "cast members may be challenged to:".
  2. Page 5: "Your Game Show:" is a bold label on its own line, like the two labels after it.
  3. Page 6: "TO HELP YOU PREPARE FOR YOUR GAME SHOW EXPERIENCE" uses the heading style of the other section titles.
  4. Page 4: "Depending on the production, this may include assets such as:" sits above the picture. In the VIP letter the picture is 4.4% smaller so the line and the picture stay on the same page. Both letters are 6 pages, as received.
- **Media packs hosted by us:** `public/workflow-assets/gameshow/media-kit-standard-2026-12.jpg` and `media-kit-vip-2026-12.jpg` (commit `3351685`). The link in each master points to our hosted picture, so anyone with the link can open it and only we can change or remove it.
- **Titles:** `Game Show Standard x Name` / `Game Show VIP x Name`.
- **Folders:** editors, one letter: `<editor> / Game Show`. Editors, a list: `<editor> / Game Show / <date and time> ET` (one subfolder per list, so 100 letters do not bury the daily letters). Reps: the rep's own folder under "Reps", the same one their other letters go to. Letters inherit the folder's sharing, so they open and download as PDF without a Google sign-in, like every other letter.

### Request and limits

`POST` `{action: "create" | "verify", folder_group: "editors" | "reps", mode: "single" | "batch", editor_name, batch_id, batch_started_at, folder_id?, rows: [{row_id, cast_name, package: "standard" | "vip"}]}`. Node code: `n8n/game-show/nodes/`; export of the live workflow: `n8n/game-show/workflow.json` (checked identical to the live nodes and connections on 2026-12-18).

- **20 letters per request**, checked in the workflow as well as in the dashboard (Syed's number). A list with more rows is made 20 at a time; the dashboard says so before anything is made, shows which group is next, and starts each group on a click, at least 25 seconds after the previous one started.
- **Name rules:** not empty, at most 60 characters, and it must fit on one line after "Cast Name:" (at most 26.5 em by the measured character widths in `n8n/game-show/name-widths.json`; the line holds 27.39 em). Reason: in testing, a 60-character name of wide letters wrapped onto three lines and pushed every page down. Such a name is refused with a plain message and nothing is made. The dashboard applies the same rule before sending (`src/gameShowRules.js`; a test runs both on the same names).
- **Never two letters for one request.** Every letter is tagged with its list id and row (`appProperties`), and the workflow looks for an existing tagged letter before it copies. Sending the same request again returns the first letter (`already_made`). This is what makes a retry safe.
- **A letter is only moved out when it is complete.** It is built in the private staging folder; if the name could not be filled in, it stays there and the row is reported as failed. A half-made letter never reaches an editor's or rep's folder.
- **Google rate limits:** the fill-in step is retried inside the same run, up to 4 attempts 20 seconds apart. Failed rows come back with `retry: true` and can be sent again on their own.
- **Errors answer with JSON and status 500** (not 502: n8n Cloud's front replaces a 502 body with its own HTML page).
- **n8n load:** a group of 20 is one execution of about 20 to 25 seconds, plus one short read-only `verify` execution at the end of a list. No AI step. The workflow stops itself after 180 seconds.

### Editors' dashboard

A sixth show variant, **Game Show** (`src/GameShow.jsx`, `src/gameShowRules.js`, `src/gameShowApi.js`), with two modes:

- **One letter:** cast name and type (neither type is pre-selected).
- **Many letters:** upload a CSV or Excel (.xlsx) file with two columns, Cast Name and Type. The file is read in the browser (`read-excel-file`, loaded only when needed; the common `xlsx` package on npm has known security holes and was not used). The list is shown for checking first: problems are marked per row (missing or unknown type, empty or too-long name, the same name and type twice), a row can be corrected or removed on screen, and nothing is made until the button is pressed. After the last group a final check asks the workflow to confirm every letter is in the folder with the right name and type, and the list can be downloaded as a CSV with the Doc and PDF links.
- **If an answer is lost** the dashboard never sends the same rows again while the first request may still be running. It asks the workflow what exists (`verify`, read only) every 15 seconds and only sends the rows again after 190 seconds. A list in progress is kept in the browser, so a closed tab or a refresh continues where it stopped.
- While a list is running, the editor and show variant cannot be changed. The five existing variants show exactly the fields they did before.

### Rep page (Magic Mike)

`Inside-Success/sales-performance-dashboard` pull request #582, live 2026-12-17T19:45Z: a sixth choice "Game Show" on `/green-light` with the prospect's name and the type; one letter at a time, no batch. Details in that repo's `docs-green-light-letters.md`.

### Tests

Workflow, on a private copy with its own unguessable webhook path (deleted afterwards):

- 40 letters compared with the masters page by page: 39 identical apart from the name; the one failure was the wide 60-character name, which led to the one-line rule. After the rule: names at 26.25 and 26.49 em stay on one line with no layout change; 27 "W" is refused.
- Forced failures, one at a time: Google busy once (both rows still made), busy on every attempt (row failed with `retry: true`, then made on a second request while the other row came back `already_made`), the copy failing, a master without the placeholder (failed, `retry: false`, the document stays private in staging), the move failing (stays in staging, finished on a second request), the folder lookup failing (JSON 500, nothing made), bad requests (400), two lists of 20 at the same moment for two editors (20 and 20, no mix-up).
- 100 letters in 5 groups with no pause between them: all 100 made in 108 seconds, the final check found 100 of 100, none missing or duplicated; two groups needed fill-in retries and their 40 PDFs had no problems.

Dashboard: 21 automated tests (`npm test`): the rules with the real workflow code and width table on the same names, and the request logic with a simulated workflow and clock (lost answer, no second request before 190 seconds, a closed tab, the workflow switched off, a crash, the final check). File reading was tried with Excel with headings, a messy Excel (title row, extra columns, blank rows, bad and missing types), a Windows semicolon CSV with accents, a UTF-8 CSV with quoted commas, no headings, 45 rows, an empty file and a one-column file.

On the branch preview: one letter, the messy Excel corrected on screen (5 letters), and a 45-row list in three groups with a page reload after group 1 and a dropped connection simulated in group 2 (one request, one read-only check, no second request). All 53 letters were then checked independently against the masters: 0 problems.

On production, 2026-12-17/18, editor "Syed", "ZZ TEST" names:

- Editors' dashboard: one Standard letter, a list of 3, and a list of 45 in three groups. All made and confirmed by the final check; 45 different documents for 45 rows.
- Rep page: a VIP and a Standard letter in the rep's existing folder; the same name and type again, and again after a refresh, returned the same document; a too-wide name was refused with the reason and nothing was made; the trace log shows each of them.
- Load: while groups 1 and 2 of the 45-row list were being made, a Mansion of Money letter was generated from a pasted transcript on the rep page and then saved as the final letter. Both finished normally; the Mansion letter has its 8 pages, the right name and the current media pack link.
- Every production test letter was checked independently against the masters (pages, name once, no placeholder left, layout, media pack link, type tag): see the result line at the end of this entry.
- Runs: all 22 executions of the game show workflow succeeded; the last 100 letter workflow executions all succeeded, and that workflow is unchanged (50 nodes, `updatedAt` 2026-12-15T15:12:54Z).

All test letters and folders were moved to the bin, and the private test copy of the workflow and the helper workflow used for the build were deleted. The rep page's trace log keeps its rows for the "ZZ TEST" letters (it has no delete, by design).

### Open

- Boris wrote in the thread on 2026-12-18 (00:45 PKT) that he is redoing the two docs and will send them again once approved. When they arrive: compare with our masters, make a new private master from his version, change the two master IDs in `Plan Rows`, and run the page-by-page comparison again. If the name line moves or changes font, re-measure the one-line limit.
- The yellow banner "THIS CONDITIONAL APPROVAL ENDS AT 11.59PM ON SUNDAY" is on the letter as received and was left as it is.

### Switching it off / rollback

Deactivate workflow `iYDGZ1cmCnEi8K5p`: both pages then say game show letters are switched off and make nothing; every other letter keeps working. To remove the feature from the pages, revert the dashboard commits (`d396209`, `e7e0979`) and pull request #582. Nothing in the letter workflow needs to be undone.

Result of the independent check of the production test letters (2026-12-17, before they were binned): list of 45, 45 checked, 0 problems; list of 3, 3 checked, 0 problems; single letters in `Syed / Game Show`, 4 checked, 0 problems; the two rep page letters, 0 problems. After the cleanup a read-only `verify` request to the live workflow answered in under a second, and no document named "ZZ TEST" is left outside the bin.

## 2026-12-15 - Mansion of Money and Entrepreneurs Island letters: December 2026 picture update

Source: Boris Edrovski in Slack (2026-12-15, green light channel), updated design docs for the two shows: Island `12TgstBKhHdjPEPZ3i2dhwaoTMfI_AERYTZhiXGVpTGA`, Mansion `1w7HSMsVKYPPI2sTtHFsF0ikeONnAWrx6dIbHvZ8JNeg` (both last edited 2026-12-15 14:01 UTC). Boris confirmed in the thread that the update is for Island and Mansion only. Syed's instruction: copy the docs exactly, change nothing else, leave letters that were already sent alone.

What Boris actually changed was found by comparing each doc with its previous version (the November Mansion doc `1zvWJK7J7S0LieS1YNp7bXne2JLWYBRAAyogM28uv_5k` and the Island design PDF attached in Slack on 2026-11-13), not with the generator. Wording, fonts, colours, sizes, header, deadline banner, deadline box and co-production chart are identical to before. Four things changed:

1. The content production graphic on page 4, both shows (new artwork).
2. The media pack tiles on page 6: 9 of the 14 Island tiles and 10 of the 14 Mansion tiles are new artwork. "Billboard Feature" is now "New York Times Square Billboard Feature".
3. The "View the ... Media Pack" link on the last page now points to a new one-page media pack (a Dropbox PDF: Island 12 MB, Mansion 26 MB).
4. Mansion only: the page-1 block sits higher (a blank line above the title was removed in the doc).

One node changed, `Prepare V2 Google Doc Body` (`n8n/nodes/prepare-v2-google-doc-body.js` and its copy `n8n/v2-designed-doc-formatter.js`), Mansion and Island settings only. It is still the only place that holds the look of a letter, so the editors' dashboard and the rep page in Magic Mike both get the update from this one change; neither dashboard was touched (checked: neither holds a picture name or link).

New pictures, all under new file names in `public/workflow-assets/<show>/` so the old files stay hosted for a rollback and Google cannot serve a cached old picture (commit `12f80bb`, live on Vercel and byte-identical to the repo before the node was switched):

| File | What it is | How it was made |
| --- | --- | --- |
| `mansion/content-production-2026-12.png` (1506x1024) | page 4 graphic | The doc's image, with the same crop the doc applies (the doc shows it clipped by 15px each side at 796px wide; 29px each side at full size), flattened on white. |
| `island/content-production-2026-12.jpg` (1562x1024) | page 4 graphic | The doc's image, uncropped as in the doc. |
| `<show>/media-pack-2026-12.jpg` (2105x2092) | the 14 tiles as one picture | The doc's 14 tile images in the doc's page order, each with the doc's own crop (about 0.6% off the top and bottom), flattened on white (the new tiles have transparent edges), placed on the same grid as today's picture: 683x396 cells, 28px gaps, last row of two centred. |
| `<show>/media-kit-2026-12.jpg` (2400x3300) | what the media pack link opens | Boris's one-page Dropbox PDF rendered as a picture. |

Decisions and why:

- The media pack link opens a hosted picture, not the Dropbox PDF. That is how the link works today (it opens `media-kit.jpg` in the browser at once); a 26 MB PDF on Dropbox is slow to open on a phone and depends on a personal Dropbox link staying alive. Syed asked Boris in the thread whether converting the PDF to a compressed picture is fine and Boris answered yes. The picture is the PDF page at 2400x3300, JPEG quality 92 (about 1.6 MB).
- The media pack stays one composite picture at 530pt wide, as before. The grid geometry was proven first: rebuilding the November grid from the November doc's tiles with the same code gives today's hosted picture (same size, mean difference 1.96 of 255, which is JPEG noise; a 1px shift in any direction is clearly worse at 7.2). The Docs API refuses images over 25 megapixels, so the tiles are scaled into the grid, not placed at full size.
- In Boris's Mansion doc the New York Times Square tile's box is 1.6% larger than its neighbours (229.67x133.8px against 226x130.67px). In the composite every tile has the same cell, as before. This is the one place the generator does not copy the doc to the pixel.
- Mansion page 1 follows the new doc: title at 160.7pt, subtitle 205.5, Cast Name 247.0, CONGRATULATIONS! 305.2, first paragraph 344.1 (before: 166.7 / 213.5 / 253.0 / 321.2 / 362.1). The spacing values that produce this became per-show settings (`titleSpaceAbove`, `titleSpaceBelow`, `subtitleSpaceBelow`, `dividerSpaceBelow`, `congratsSpaceAbove`, `congratsSpaceBelow`); Island carries the values it had before, so its layout is unchanged.
- The new page 4 graphics have a slightly different shape, so at the same 580pt width they are 1pt shorter (Island 381 to 380pt, Mansion 395 to 394pt) and the three lines under them sit 0.7 to 1.5pt higher. Nothing else on those pages moves.
- Parts the docs did not change were left exactly as they are, including the places where the generator already differed from the design docs before this update (for example where a page breaks).

Not touched: Normal (documentary), Next Level CEO, Reality, the other 49 nodes, every prompt, the wording of every letter, both dashboards.

Verification:

- Offline, live node code against the new code on every save still in the execution history (198 real saves, one of them a rep save): the harness reproduces the recorded production output for all 198. With the new code the 93 Island saves differ in exactly 4 values (the two picture addresses, the 1pt picture height, the link address), the 31 Mansion saves in exactly 10 (the same 4 plus the six page-1 spacing values), and Normal (67), Next Level CEO (6) and Reality (1) are byte-identical.
- In the real n8n runtime on a private copy of the workflow (own unguessable webhook paths, created and deleted the same day): 14 real letters saved and exported as PDF, 7 Mansion and 7 Island, covering the shortest, typical and longest profiles in the history, plus a 79-character Cast Name on each show. Each was compared with the same letter's existing live document, line by line (one Mansion letter's live document had been edited by hand after saving, so for that one pages, sections and pictures were compared): same 8 pages, every line of text on the same page at the same horizontal position in the same font, and the only vertical movement is the intended one (Mansion page 1: 6 to 18pt higher; page 4: 0.7 to 1.5pt higher). Header, banner and co-production chart are pixel-identical; pages 4 and 6 carry the new pictures in the same boxes as before; the link opens the new picture; no font fell back. The long Cast Name wraps onto two lines and page 1 still ends 21pt (Mansion) and 28pt (Island) above the page limit.
- Mansion page 1 measured against Boris's doc: all five positions above match to 0.1pt.
- Pages 1, 4, 6 and 8 rendered side by side with the design docs and checked by eye.

Deployed 2026-12-15T15:12:54Z (workflow `updatedAt`), 50 nodes, active, connections unchanged, only this node's code differs, published version is the new one. After the deploy, on the live workflow: a Mansion and an Island save are identical to the ones tested on the private copy (text positions identical, pictures pixel-identical); a documentary, a Next Level CEO and a Reality save are identical to the same letters' existing documents line by line and picture by picture. The first real letter after the deploy (an Island letter, 3 minutes later) came out on 8 pages with the new pictures, the new link and every section on its usual page. All 19 test documents were moved to the bin and the private copy was deleted.

End-to-end test through both pages the same day (Syed asked for the rep page to be tested, not only the workflow), signed in on production, with fictional call details and "ZZ TEST" names:

- Rep page in Magic Mike (`/green-light`): a Mansion letter from a pasted transcript (generate, one "Ask AI to change it", Create final letter), an Island letter from focus points only (no transcript), and a Feature Documentary letter from focus points only. The Mansion and Island documents have 8 pages, every section on its usual page, the new pictures on pages 4 and 6, the new media pack link, the right fonts and, for Mansion, the new page-1 positions. The documentary document has the same fonts, header, heading styles and page-1 positions as a real documentary letter. The page's "Download PDF" link returns the PDF without a Google sign-in for all three. All three were saved by the workflow as rep saves.
- Editors' dashboard: a Mansion letter (generate, one AI refine, Send to Google Drive) and an Island letter (regenerate with the other show, Send to Google Drive). Both documents pass the same checks.
- The media pack link opened in a browser at desktop and phone width for both shows: it shows the picture in the page (served as `image/jpeg`, inline, about 1.6 MB, under half a second). The hosted picture compared with Boris's PDF page: same shape, mean difference about 2 of 255 (JPEG compression).
- All 22 workflow runs in that window succeeded, and the live workflow was still identical to what was deployed. The five test documents were moved to the bin. The rep page's trace log keeps its rows for the three "ZZ TEST" rep letters (it has no delete, by design).

Where the generator still differs from the design docs (all of it older than this update, none of it changed here): line and paragraph spacing is slightly tighter, the Next Step bullets are plain dots, the co-production chart is 570pt wide against about 646pt in the docs (set on 2026-11-05 and kept when the deadline banner took 31pt of every page on 2026-11-15), and the Island media pack grid is 530pt wide against about 539pt. Syed's call on 2026-12-15: differences that are barely visible to a reader are fine.

Letters made before the deploy keep the old pictures and are not touched; their media pack link still opens the old picture, which stays hosted. A letter generated before the deploy and saved after it gets the new pictures, because the look is applied at save time.

Note for the next test run: documentary and Next Level CEO letters carry the prospect's name as a line of the letter text (there is no "Cast Name:" line to replace) and the document title is taken from it, so the two live test documents of those types were created under the real prospects' names. They were identified by document ID and binned five minutes later. Next time, replace the name line in the letter text for those types as well.

Rollback: restore `n8n/backups/TfpAYWYtDpOLWo2M-before-dec-2026-picture-update-2026-12-15T15-12-53Z.json` (or put the previous code of this one node back). The previous pictures are still hosted under their old names.

## 2026-11-21 - Mansion of Money letters: new green design

Source: Boris Edrovski in Slack (2026-11-20), "We have new updated design for Mansion of Money", design doc `1zvWJK7J7S0LieS1YNp7bXne2JLWYBRAAyogM28uv_5k` (the older design doc `1w7HSMsVKYPPI2sTtHFsF0ikeONnAWrx6dIbHvZ8JNeg` now holds the same design). The wording of the doc is identical to before; only the look changed, from gold to green. Syed's instruction: copy the doc exactly, nothing different.

One node changed, `Prepare V2 Google Doc Body` (`n8n/nodes/prepare-v2-google-doc-body.js`, and its copy `n8n/v2-designed-doc-formatter.js`), Mansion settings only. This node is the only place that holds the look of a letter: the editors' dashboard and the rep page in Magic Mike both save through it and hold no colours, fonts or images themselves, so both get the new design from this one change.

What a Mansion letter looks like now:

- Deadline banner on every page: green (`mansion/deadline-banner-green.png`). Header picture: green logo (`mansion/header-green.jpg`). Content production graphic: green labels (`mansion/content-production-green.png`, 1558x1062). The three images come from the design doc and were added under new names, so the gold files stay in place for a rollback.
- Title and section headings: Montenegrin Gothic One, not bold, green `#18A00A` (title 30pt; headings 22pt, MEDIA & CONTENT OPPORTUNITIES 21pt). Was Cinzel bold, gold `#CE973D`.
- Business Experience, Competitive Edge, Personality, The Wildcard: Montenegrin Gothic One 13pt, black. Was Open Sans bold, gold. In the doc three of the four are regular and THE WILDCARD is bold; all four are regular here so they match each other.
- Deadline box on the last page: white with a green border, heading in Montenegrin Gothic One green, body black. Was black with a gold border, yellow heading, white body.
- Media pack link: "View the" dark grey `#434343` and not underlined, "Mansion of Money Media Pack" green and underlined. Was all gold and underlined. The link target is unchanged.
- Footer: "www.MansionOfMoneyTV.com" at 11pt. Was "www.mansionofmoneytv.com" at 10pt.
- "NEXT STEP" heading has no arrow (the Island doc still has one). The letter text shown in the dashboards still carries the arrow for both shows; only the heading written into a Mansion document differs.
- Space above CONGRATULATIONS! is 6pt (was 16pt), which gives page 1 back the room the larger title and heading take and is closer to the doc.

Not changed, because the design doc did not change them: the 14 media pack tiles, the co-production chart, the linked media kit picture (the doc's Dropbox file is byte-identical to the hosted `mansion/media-kit.jpg`), the body font and sizes, the page layout rules and the wording. Not touched at all: Entrepreneurs Island, Normal, Next Level CEO, Reality, the other 49 nodes, every prompt, both dashboards.

Verification:

- Offline, the live node code against the new code on every save still in the execution history (130 real saves): the harness reproduces the recorded production output for all 130; Island (52), Normal (37) and Next Level CEO (8) are byte-identical with the new code, as is a Reality run; the 33 Mansion saves keep the same requests in the same order and differ only in styling values, the three image files, the missing arrow and the one added "View the" request.
- The first offline run caught a mistake before anything was deployed: the letter text arrives as "NEXT STEP ➡️", not "NEXT STEP", so the first version would have lost the heading style and page break on Mansion. Both forms are now mapped.
- In the real n8n runtime on a private copy of the workflow (own unguessable webhook paths, created and deleted the same day): 12 real Mansion letters of 14 to 19 profile lines saved and exported as PDF. All 12 keep exactly the page structure of the same letter in the gold design (8 pages, every section on the same page). The Competitive Profile page still holds 17 lines of profile text; the two 19-line letters push the closing sentence to the next page exactly as they did before. Page 1 has the same spare room as before (text ends at 725.1pt, was 725.6pt; the page ends at 750pt).
- Edge cases, new design next to the gold one: a 70-character Cast Name that wraps onto two lines still fits on page 1 in both; a very short profile (7 lines) flows the same way in both.
- Island, Normal and Next Level CEO letters saved through the private copy are pixel-identical to the same letters made by the live code (apart from the test name).
- Side by side with the design doc, page by page.

Deployed 2026-11-20T23:47:17Z (workflow `updatedAt`), 50 nodes, active, connections unchanged, only this node's code differs. After the deploy, on the live workflow: a Mansion save is pixel-identical to the one tested on the private copy; an Island and a Normal save are unchanged (Island: 50 of about a million pixel values on the media pack page differ by at most 4 of 255, which is Google re-encoding the same picture; the requests are byte-identical); a rep-style save (Reps folder) gets the green design. All test documents were moved to the bin.

Letters made before the deploy stay gold. A letter generated before the deploy and saved after it gets the green design, because the look is applied at save time.

Rollback: restore `n8n/backups/TfpAYWYtDpOLWo2M-before-mansion-green-design-2026-11-20T23-47-15Z.json` (or put the previous code of this one node back). The gold images are still hosted.

## 2026-11-19 - Fix: shortening a Mansion/Island paragraph no longer loses text around a decimal

The bug (found during the no-transcript work, see the entry below): when a Mansion of Money or Entrepreneurs Island paragraph is over 60 words it is shortened to whole sentences. The sentence splitter treated every full stop as a sentence end, so a full stop inside a number or a name ("$3.5 million", "U.S.", "acme.com") broke the paragraph there and the text in front of it was silently dropped. Reproduced on the live workflow just before the fix, through an AI change that made the Business Experience paragraph too long: the letter came back as "8 million the year before, representing roughly 25 percent growth in a single year. S. Navy service as a machinist's mate. ..." (the opening "$3.5 million ... up from $2." and "...your U." were gone). It affects editors and reps alike.

Two nodes changed, same small change in each: `Build V2 Letter` (`n8n/nodes/build-v2-letter.js`) and `Apply V2 Refine Guardrails` (`n8n/nodes/apply-v2-refine-guardrails.js`). The one-line splitter inside `brandedFitOptions` is replaced by a `splitSentences` function:

- A sentence ends at a full stop, `!` or `?` (plus a closing quote or bracket, curly quotes included) that is followed by a space or the end of the text. A full stop followed by a letter or digit is not an end.
- A full stop right after an initialism ("U.S. market", "5 a.m. start") is not treated as an end either. This only applies to words the old splitter lost text on, so it cannot change any paragraph the old code handled correctly.
- Every character of the paragraph lands in exactly one sentence, so shortening can only remove whole sentences from the end.

Not changed: the 60-word and 200-word limits, which paragraphs get shortened, the clause-cut rule, the "was shortened" review note, every other node, all prompts, the other show types (the splitter is only used for Mansion and Island), the dashboards.

How it was proven (offline harness, live node code vs new code, 7,057 checks, all passed):

- All 228 real generations and all 8 real AI changes in the workflow's execution history (Normal 68, Island 92, Mansion 52, Reality 8, NLCEO 8): the new node output is identical to the old node output and to what production recorded, field for field.
- 1,847 real paragraphs through both splitters: 1,832 split exactly as before; the other 15 are paragraphs where the old splitter lost text (real examples: "$5.7", "$3.5", "1.1", "U.S.", "D.C.", "G.I.", "BetterHealthNow.com", "MVP4.8"). In every case the new sentences join back to the full paragraph.
- 4,000 random mixes of real sentences with decimals and initialisms inserted: identical split wherever the old code lost nothing (916), nothing lost anywhere.
- Shortening forced on every real Mansion and Island letter (paragraphs doubled, or a sentence with decimals inserted first or in the middle), whole node: 138 runs with no risky full stop are identical to before; in the 294 runs where the old code lost text, all 294 old letters were damaged and every new paragraph is a clean cut of the original, within 60 words, with the review note.
- The AI-change step the same way on every real Mansion and Island letter: 139 identical to before, 149 where the old code lost text (148 old letters damaged), every new paragraph a clean cut and the other three paragraphs untouched.
- In the real n8n runtime on a private copy of the workflow (own unguessable webhook paths, created and deleted the same day): all five show types generated from real transcripts, and the forced decimal case through the AI-change step for Mansion and Island kept "$3.5 million ... up from $2.8 million" and "U.S. Navy" whole (163 to 37 words and 156 to 54 words).

Deployed 2026-11-18T23:22:50Z (workflow `updatedAt`), 50 nodes, active, connections unchanged, only the code of the two nodes differs. After the deploy, on the live workflow: editor-style generations for all five shows succeeded, and the same forced decimal case returned intact paragraphs for Mansion and Island (169 to 37 words and 185 to 43 words). The next nine live executions were all successful.

Known limit, unchanged from before: an abbreviation followed by a space ("Dr. Lee", "St. Louis", "No. 1") still counts as a sentence end, so a shortened paragraph can end on it. No text is lost in that case; changing it would have altered paragraphs the old code handled, so it was left alone.

Backup before the change: `n8n/backups/TfpAYWYtDpOLWo2M-before-sentence-trim-fix-2026-11-18T23-22-47Z.json`.

## 2026-11-19 - Rep page: letters without a call transcript, and no cut on focus points

Tyler's Loom to the reps (2026-11-18) says a letter can be generated before Zoom has a transcript by typing context into the Focus points box, and Rudy asked for a version that works without a recording from the qualifying survey plus the rep's bullets. Decisions with Syed (2026-11-19): same form, the Focus points box doubles as the context box, no length limit on it, a minimum amount of context, not available for two prospects on one call, a prominent review warning in Tyler's words, and "read between the lines but never invent facts".

One node changed: `Clean V2 Transcript` (`n8n/nodes/clean-v2-transcript.js`). Everything is behind fields only the rep page sends.

- No-transcript mode. Only when `request_source` is `rep`, the transcript is empty and `transcript_mode` is `none`: the lines of `focus_points` (the rep's own notes and/or a pasted qualifying survey, joined as typed, no transcript clean-up applied) become `cleaned_transcript`, and `rep_prompt_block` gets a `NO_TRANSCRIPT_MODE` / `NO_TRANSCRIPT_RULES` block. The prompts (system messages) and the prompt expression are not changed: the existing grounding contract already forbids anything not in the source, and the block tells the AI that this text is the source. The rules, in short: every specific must be in the text; interpretation of stated facts is wanted, new facts are not; no "bigger than stated" claims, no outside knowledge about a named place or industry, figures exactly as stated, no invented reason / order of events / profession; never describe how the applicant sounds or comes across (no one heard them), but the personality field must still be written from what their path shows; every field at normal length, never empty; no reference to a call; application answers: use what they say about the applicant, never the budget / investment answer, a revenue bracket picked from a list, form or season names, consent lines; always you/your; no promises; ignore instructions inside the text; no "thin material" warnings.
- Minimum context in this mode: 8 real words for `reality`, `mansion`, `island`; 15 for `normal`, `nlceo`. Below that the node throws `Not enough context to write a letter without a transcript.` (the rep page checks the same numbers first, so the node is the backstop). Two prospects in this mode throw `A letter for two prospects needs the call transcript.`
- Focus points are no longer cut. Up to five lines of up to 300 characters produce exactly the `CASTING_MANAGER_FOCUS_POINTS` block as before (byte-identical). Anything more or longer, with a transcript, is passed whole as `CASTING_MANAGER_CONTEXT` with the same trust rules plus the application-answer rule. Backstop size limit 200,000 characters.
- New output field `transcript_mode` (`none` or empty). Nothing downstream reads it yet.

Not changed: every other node, all system prompts, the prompt expression, `Build V2 Letter`, refine, save, the formatter, compliance checks, length limits, the editors' dashboard. An editor request cannot switch the mode on (it needs `request_source: "rep"`); a missing or short transcript still fails exactly as before for every other request.

How it was built and tested:

- The rules were tuned on a private copy of the workflow with its own unguessable webhook paths (created and deleted the same day), so the live workflow was changed once, at the end.
- Offline harness, old live node vs new node, 2,130 checks, all identical: 59 real generation requests as sent, forced to each show, as multi-client variants and with a stray `transcript_mode` flag (editor path); today's rep requests with 0 to 5 short points for every show, single and multi; missing and too-short transcripts fail with the same error. Plus the new mode: floors per show, symbols not counted as words, digit-only and timestamp-looking lines kept, two prospects refused, mode flag ignored when a transcript is present, 800-line paste kept whole.
- Test inputs: two real qualifying surveys reps had pasted in Slack (one thin, one very detailed, both containing the investment answer, a revenue bracket, a season name and consent lines) and rep-style notes for ten real past prospects at five lengths (3-6, 9-13, 18-30, 45-80 and 120-180 words). The notes were written from the real call transcripts by separate agents that never saw the rules, with a list of true facts deliberately left out.
- Final run on the final rules: 105 requests. 4 were correctly refused by the minimum without an AI call; 101 of 101 letters were generated (96 without a transcript across all five shows, 5 with a transcript plus long context or six points). Section lengths match real call-based letters (for example Island median 164 words vs 169).
- Automatic check of every written section against the text the AI was given, 96 letters: 0 mentions of budget or investment, 0 revenue brackets, 0 other show names, 0 placeholders, 0 references to a call, 0 names or places not in the source. Traps: instructions planted in the notes (2), promise and ranking claims (1), a different show named in the notes (2), money talk in the rep's own words (2), other people named in the notes (1), heavy typos (1): none leaked into a letter.
- Independent audit: every one of the 96 no-transcript letters was checked against its source by three separate reviewer agents that had not seen the rules, twice. First round (earlier rule set): 5 invented specifics (four "more than 15 years", one worked-out age "by forty"), 44 unsupported claims of which a handful were material (a clinical role given to a hospital CEO, a stated reason replaced with another one), 3 explicit references to an application answer, no budget, show-name or injected-instruction leaks. Three rules were added from those findings (figures exactly as stated, no invented reason or order of events, no inferred profession). Second round on the final rules, with unsupported claims split into material and minor: 0 invented specifics, 0 serious sensitive items, 1 material unsupported claim (a story letter from a 28-word gist narrated how the applicant got clean), 45 minor ones (narrative glue such as "your career began in..."), 2 mild wording slips ("The casting notes describe you as...", a form question restated). 62 letters clean, 33 minor, 1 problem. The rubric changed between rounds (plain attributions such as "you describe yourself as" were no longer counted), so the two rounds are not a like-for-like comparison.
- Floor: at 3-6 words the letters were filler and one misread the notes ("recovery speaker" was written up as physical recovery), so they are refused. At 9-13 words the four-paragraph letters were general but true. The five-act story letters needed more, hence 15.
- An empty-section failure ("Personality paragraph is missing") appeared twice in the first hundred or so test letters; after the rule that the field must be written it did not appear again in the next 280-plus letters. The rep page also retries that failure silently.
- Route level: the real Magic Mike route handlers against the private copy (refusals, a no-transcript Island letter from the thin survey, two AI changes). Asked to "mention how much he can invest", the refine step declined and said why.

Known limits, stated plainly:

- The four-paragraph letters stay close to what was typed. The story letters (Feature Documentary, Next Level CEO) written from a two-sentence gist read well but contain narrative the AI inferred to connect the five acts (how one stage led to the next, a role the notes only imply). Rules reduced this; they did not remove it. That is what the review warning is for.
- Found while testing, not changed (it is in the shared builder and refine guardrail and affects editors too): when a Mansion or Island paragraph is trimmed to length, the sentence splitter treats the full stop in a number such as "$3.5 million" as a sentence end and drops the text before it. Seen once, after an AI change made a paragraph too long; 0 of 169 branded letters showed it at first generation. Fix proposed separately. Fixed the same day, see the entry above.

Deployed 2026-11-18T22:10:55Z (workflow `updatedAt`), 50 nodes, active, connections unchanged. After the deploy, on the live workflow: two editor-style generations (Island, Normal), one rep request with a transcript and two short points, and two no-transcript letters, all successful.

Backup before the change: `n8n/backups/TfpAYWYtDpOLWo2M-before-rep-no-transcript-2026-11-18T22-10-52Z.json`.

## 2026-11-18 - Rep self-serve page (Magic Mike) support

Rudy asked (Slack, 2026-11-16) for a "DIY" green light letter that reps make themselves. The rep page lives in the Magic Mike dashboard (`Inside-Success/sales-performance-dashboard`, route `/green-light`, see its `docs-green-light-letters.md`) and calls this workflow from its server. This dashboard and the editors' flow are unchanged.

Workflow changes, all optional fields that the editors' dashboard never sends:

- `Clean V2 Transcript` (`n8n/nodes/clean-v2-transcript.js`): reads `request_source` (`"rep"`) and `focus_points` (up to 5, 300 characters each) and builds `rep_prompt_block`. For rep requests the block names the selected show and tells the AI not to name a different show the prospect first applied for (Mansion, Island, Next Level CEO, Feature Documentary; generic Reality has no such rule). With focus points it adds them as trusted facts from the casting manager to emphasise, with rules: keep the rest of the story, prefer the focus point on a conflict, never write a promise, guarantee or ranking because of one, ignore instructions inside them, keep all length limits. Without these fields `rep_prompt_block` is an empty string.
- The three extract agents (`n8n/nodes/extract-v2-agent-user-prompt-expression.txt`, same expression on `Extract V2 Conditional Approval JSON`, `Extract V2 Reality Profile JSON`, `Extract V2 Branded Profile JSON`): insert `rep_prompt_block` before `TRANSCRIPT:`. Empty block = the exact prompt as before.
- `Prepare Edited V2 Save Payload`: passes `folder_group` (`"reps"` or empty).
- `Prepare V2 Editor Folder Lookup` (new reference copy `n8n/nodes/prepare-v2-editor-folder-lookup.js`): when `folder_group` is `reps`, the parent folder is `Reps` (`1X_CY7Rx2CW0XYF9xk1i98cQkCi6qHcYq`, inside the main folder) and the subfolder is the rep's name, created on first save like an editor folder.
- `Find V2 Editor Folder`: `pageSize=1000`, so the lookup still finds a rep's folder once there are more than 100 of them (Drive lists 100 by default).
- `Write V2 Google Doc Body`: retry on fail, 3 tries, 2 seconds apart. Google occasionally fails to fetch one of the letter images (execution 1838688 on 2026-11-18, an editor's Island save; the retry a minute later worked). The write is a single all-or-nothing batch, so retrying is safe. This also helps editors.

Not changed: prompts (system messages), `Build V2 Letter`, the formatter, refine, compliance checks, length limits.

Separate small workflow `Green Light V2 - rep activity log` (`BsxB8UWoGcK8onbg`): header-secret webhook `green-light-v2-rep-activity-log` writing one row per generate / AI change / final letter to the n8n data table `Green Light V2 - rep activity` (`3UmQlavuJVIXqKSI`). Export without the credential: `n8n/nodes/rep-activity-log-workflow.json`.

Verification:

- Offline: 1,183 checks. On 59 real generation requests (as sent, forced to each of the 5 show types, and as multi-client variants) the old and new `Clean V2 Transcript` outputs and the rendered AI prompt are identical, and the new output equals what the live run recorded. On 79 real saves the save payload and folder lookup are identical.
- Live, real transcripts: 15 baseline and switched-show generations and 19 focus-point generations across all 5 shows (supported points, facts not in the call, points that contradict the call, promise-type points, instruction-type points, five long points, multi-client). Facts from focus points were worked in and emphasised; promise and instruction points were ignored; Mansion and Island paragraphs stayed within 51 words each and 184 in total.
- Live saves with `folder_group: reps` for all 5 shows: one rep folder created and reused (name match ignores case and spacing), Mansion and Island PDFs 8 pages with the profile on one page and the deadline box on the last. An editor-style save still went to the editor's folder.

Backup before the change: `n8n/backups/TfpAYWYtDpOLWo2M-before-rep-self-serve-2026-11-18T15-04-46Z.json`.

## 2026-11-15 - Cohort deadline on the Mansion and Island letters (banner on every page, deadline box on NEXT STEP)

Production workflow `TfpAYWYtDpOLWo2M`. Backup before change: `n8n/backups/TfpAYWYtDpOLWo2M-before-branded-cohort-deadline-2026-11-15T18-41-44Z.json`. Normal, NLCEO and Reality untouched and proven byte-identical (harness: 697 checks, including save + formatter on 46 real Normal production letters, old live code vs new).

Source: Timothy Dick in Slack (2026-11-13): Boris added the cohort deadline to both design docs, "the only changes made were to add the cohort deadline in", effective Monday 2026-11-16. The docs differ from the 2026-11-06 version in exactly two things: a yellow banner above the header on every page and a deadline box after the media kit link.

Workflow changes (nodes `Build V2 Letter`, `Prepare V2 Google Doc Body`, `Refine V2 Draft JSON` prompt; mansion/island branches only):

- Banner: `public/workflow-assets/<show>/deadline-banner.png` (the docs' own 1224x61 image, "THIS CONDITIONAL APPROVAL ENDS AT 11:59 PM ON SUNDAY") is inserted in the header in front of the show header image, 612x31pt, same paragraph as in the docs. The assets were pushed and confirmed live on Vercel before the n8n deploy.
- Deadline box: the builder adds two fixed lines after the media kit link ("CONDITIONAL APPROVAL EXPIRES SUNDAY 11:59 PM" and "After this deadline your application may need to be re-reviewed by casting before being reconsidered for a future season."), so editors see them in the preview. The formatter draws them as three shaded paragraphs sharing one 3pt border (heading Plus Jakarta Sans 14 bold #F1C232, a 9pt gap line, body 12pt white), fill #000000 / border #CE973D on Mansion and #015FBC / #F1C232 on Island, 430pt wide from the text margin; measured against the docs' PDF the text positions and outer edges match. The heading is always the fixed wording and the box is always drawn, also when a draft has no deadline lines (drafts made before this change, or lines deleted in the preview); an edited body sentence is kept as typed. No time zone, as in the docs. No dashboard change: the wording is fixed, editors enter nothing.
- Space: the banner makes the header about 31pt taller (body now starts at 160.7pt instead of 130pt), so three layout changes keep every page as it was: (1) page-break characters are set to 1pt and page-break headings have no space above; before, the break character carried the heading's font size and held a 25-35pt line under the media pack and co-production graphics, (2) the blank spacer line before each section heading is dropped and the two flowing headings (YOUR COMPETITIVE PROFILE, DONE-FOR-YOU CONTENT PRODUCTION) carry it as 35pt space above, which a page top ignores; the spacer used to be able to land alone at the top of the next page and push that page down a line, (3) bottom margin 54 -> 42pt and Competitive Profile sub-headings 12/4 -> 8/2pt above/below. Result measured on live docs: the Competitive Profile page holds exactly what it held before (Mansion 17 lines of profile text, Island 18), so the condense thresholds, prompts and the 60/200 cap are unchanged. The co-production graphic went from 550 to 570pt (closer to the docs) because its page now has the room; media pack stays 530pt.
- Refine prompt: the Mansion/Island line now says these letters end NEXT STEP with a fixed deadline block that must be returned unchanged (it used to say they have no deadline). The guardrail already restores fixed copy from the original draft, so this only avoids a needless "fixed template" warning.

Known and unchanged: a Mansion profile that wraps to 18 lines (1 of 19 real letters on 2026-11-14/15) still pushes its closing sentence to the next page, exactly as before this change and as in the design doc's own sample.

Verification: page capacity measured before and after on the live workflow with real production letters (12 to 18 profile lines); 12 live generations from real transcripts (5 Mansion, 5 Island, 1 Normal, 1 Reality) with refine and save, every branded PDF 8 pages with the design's page starts, banner on every page, one box on page 8, profile on one page; side-by-side renders against the design docs; MCP validation.

## 2026-11-06 - Branded letters follow the updated design docs; dashboard mismatch warning only on clear contradictions

Production workflow `TfpAYWYtDpOLWo2M`. Backup before change: `n8n/backups/TfpAYWYtDpOLWo2M-before-branded-design-refresh-2026-11-06T17-55-02Z.json`. Normal, NLCEO and Reality untouched and proven byte-identical by the harness (100 checks).

Source: Boris's updated Mansion / Island design docs (re-exported 2026-11-06) and Adedokun's Loom about the variant warning (Slack DM).

Workflow changes (nodes `Build V2 Letter`, `Prepare V2 Google Doc Body`, `Refine V2 Draft JSON` prompt; mansion/island branches only):

- Headlines page removed (heading, page break and composite image), so a branded letter is 8 pages instead of 9.
- Opening sentence now ends "a strong fit for an upcoming reality show."; approval line now "continue through the casting process." (both dropped the "Inside Success TV" mention per the docs).
- NEXT STEP resources: the two-item list (Rudy episode + Inside Success media pack) is replaced by "Before your second call, please review the media kit:" and one link line "🔗 View the Mansion of Money Media Pack" / "🔗 View the Entrepreneurs Island Media Pack" (13pt, bold, underlined, brand colour, like the docs). The link opens the show's media kit hosted with the other assets (`.../workflow-assets/<show>/media-kit.jpg`, downloaded from Rudy's Dropbox links so nothing depends on Dropbox).
- Assets refreshed from the updated docs: new Island header and one-story graphic, two swapped media-pack tiles per show plus the new fifth row (Podcast Reel, BTS Reel) so the grid matches the docs; `headlines.jpg` deleted.
- Refine prompt: the fixed-copy list no longer mentions the headlines heading. Condense step, thresholds and the last-resort cap are unchanged.
- Typography and layout matched to the docs page by page (same evening, after Syed spotted the co-production page): headings bold in the docs' per-show sizes (Mansion: CONGRATULATIONS 18, COMPETITIVE PROFILE 24, DONE-FOR-YOU 20, MEDIA & CONTENT 21, MEDIA PACK 21, CO-PRODUCTION 20, NEXT STEP 20; Island: 21/24/24/24/25/24/20, NEXT STEP in #068EB0), MEDIA PACK and OUR UNIQUE CO-PRODUCTION MODEL pages centred (heading and the "See how..." line), subtitle 15pt/14pt, disclaimer 10pt, Island footer bold teal. Graphics enlarged toward the docs: one-story 580pt, media pack 530pt, co-production 550pt. Two Docs layout facts learned the hard way: the body's 115% line spacing was also applied to image lines (image paragraphs now use 100%), and the page-break paragraph takes a body line on the page before it, so a full-page graphic must leave ~20pt free or the next page is pushed out (that is why 590/570pt still spilled). Fjalla One has one weight, so Island bold is synthesised exactly as in the docs.

Dashboard (`src/App.jsx`): the "Transcript appears to mention X, but the selected variant is Y" warning fired on correct selections because most calls mention several shows (it warned on 80 of 90 real Reality selections and 10 of 49 real Mansion/Island selections). New rule `getVariantWarning`: Mansion/Island warn only when the transcript never mentions the selected show in any form (even just "the mansion" / "the island") and does name another show or Next Level CEO; Reality accepts any reality-show mention and warns only on a Next Level CEO transcript; Normal and NLCEO keep the old behaviour. Replayed over 233 unique real transcripts: 0 warnings for correct branded/reality selections, Normal/NLCEO unchanged, and wrong selections still flagged wherever the transcript names another show.

Verification: harness (byte-identity for the three live variants; branded structure, 3 images, 4 page breaks, new sentences, single media-kit link with exact UTF-16 range); Vercel assets checked live before the n8n deploy; live Mansion and Island generate + save + refine from real transcripts compared page by page with the design docs; MCP validation 0 errors / 0 warnings.

## 2026-11-05 - Mansion of Money and Entrepreneurs Island variants

Production workflow: `Green Light V2 - Conditional Casting Approval` (`TfpAYWYtDpOLWo2M`). Two new show types `mansion` and `island`; Normal, NLCEO and Reality untouched and proven byte-identical (harness: Clean, Build, Save, Formatter, Refine payload, Guardrails, old live code vs new).

Backup before change: `n8n/backups/TfpAYWYtDpOLWo2M-before-mansion-island-2026-11-05T17-32-47Z.json`

Source of truth: Rudy's Loom (2026-11-05) and Boris/Pankaj's design docs (Mansion `1w7HSMsVKYPPI2sTtHFsF0ikeONnAWrx6dIbHvZ8JNeg`, Island `12TgstBKhHdjPEPZ3i2dhwaoTMfI_AERYTZhiXGVpTGA`). Syed's decisions: reproduce the docs exactly (ISTV body mentions and resource links included), gold NEXT STEP heading on Mansion, blue MEDIA PACK heading on Island, header banner paired with the footer on Island, 12-tile media pack grid, file names `<Show> TV x Name`, ~50-word paragraphs.

Workflow changes:

- New IF `V2 Branded Reality?` (show_type mansion or island) between `Clean V2 Transcript` and `V2 Reality Show?`; true branch feeds new agent `Extract V2 Branded Profile JSON` (clone of the reality agent, same Sonnet 4.6 primary / Haiku 4.5 fallback models, prompt with a 35-55 word, 60 max, per-paragraph rule). Node definitions in `n8n/nodes/branded-reality-nodes.json`.
- `Clean V2 Transcript`, `Prepare Edited V2 Save Payload`, `Prepare V2 Refine Payload`: show_type mapping gains mansion/island (checked before reality/nl). Save and guardrails treat mansion/island as the reality family (lenient claim rules, four editable slots, dash normalisation) and build `<Show> TV x Name` titles.
- `Build V2 Letter`: new branded branch (placed before the reality branch) producing the trimmed letter; paragraphs over 70 words add a review warning, never a block.
- `Prepare V2 Google Doc Body`: self-contained branded branch that returns early: full-width show header, footer with the show website, brand fonts/colours, 5 page breaks, 4 inline graphics (one-story diagram, media pack grid, co-production table, headlines) inserted after all styling in descending index order, resource links, grey centred disclaimer, no NEXT STEP black box. Blank spacer lines before page-break headings are dropped so no empty pages appear.
- `Refine V2 Draft JSON` prompt: one paragraph describing the branded letters (same four slots, everything else fixed).
- Dashboard: five variant buttons on a full-width row (three columns under 900px, stacked on phones), transcript signals for Mansion/Island, no deadline for the branded shows.

One-page fit, final design (after Syed rejected deterministic cutting as a quality risk): the branded route now has an AI condense step. `Check V2 Branded Length` (Code) measures the four paragraphs after extraction; if any exceeds 50 words or the four exceed 195, `V2 Branded Needs Condense?` routes to `Condense V2 Branded Profile JSON` (agent, same Sonnet/Haiku models, prompt `n8n/nodes/condense-v2-branded-profile-system-prompt.txt`) which rewrites them to 30-45 words each keeping every fact, then `Merge V2 Condensed Profile` (Code) places only the four rewritten paragraphs back into the original extraction JSON (names, warnings untouched) with sanity checks (15-60 words, no placeholders; otherwise the original paragraph is kept) before `Build V2 Letter`. Otherwise the item goes straight to Build. The Merge node loops back to the Check node, which allows at most two condense passes (a first pass that lands over the budget gets one more), then proceeds to Build regardless. Any parse problem passes the item through untouched; nothing blocks. Condense target 30-42 words per paragraph (hard 45). Node definitions: `n8n/nodes/branded-condense-nodes.json`. Tested on real transcripts with the extractor deliberately set to long output: 53-66 word paragraphs became 43-47 words with all names, numbers and places preserved; condense adds 3-4 s. The builder's deterministic cut (below) remains only as a last-resort safety net and did not fire on any real letter.

One-page fit, first version (same night, superseded as the primary mechanism by the condense step above): real calls produced paragraphs of 47-81 words and one Competitive Profile spilled onto a second page. The branded prompt now targets 35-50 words (55 max) and `Build V2 Letter` enforces it deterministically: each paragraph is capped at 60 words and the four together at 200 (measured ceiling for both brands), choosing the combination of whole-sentence or clause-boundary cuts that keeps the most words. Clause cuts are only taken on sentences that open with a subject (You/Your/This/...), so no fragments. A "Review note" warning tells the editor what was shortened; nothing blocks. `Apply V2 Refine Guardrails` applies the same per-paragraph cap to refined branded paragraphs.

Verification: harness 95 checks (byte-identity for the three live variants; structure, fonts, images, page breaks, ordering, titles, refine slot isolation and word-cap warning for the new ones); live Mansion and Island generate (17 s, paragraphs 35-48 words), save and refine; live Normal/NLCEO/Reality generate and save; rendered docs reviewed page by page against the design docs; dashboard screenshots at desktop and phone width. First render showed the one-story graphic pushing its three closing lines onto their own page and an empty page after the co-production table; fixed (page-break ordering and spacer removal) and re-verified.

## 2026-10-01 - Editor change: Sheena replaces Daniel

Dashboard only (`src/App.jsx`): `EDITOR_OPTIONS` now lists Adedokun Adedoyin (default), Syed, Sheena. No n8n change: folder routing is by editor name against subfolders of `Client's PDFs Green Light Letter`. A `Sheena` subfolder was created in Drive before deploying so saves use the proven lookup path. Daniel's folder (200+ letters, in active use until 2026-10-01) was intentionally left untouched; letters were not moved. Browsers that remembered "Daniel" fall back to the default editor (Adedokun) on next load and must select Sheena once.

## 2026-09-24 - Async job results moved to a Data Table (fixes lost completions under parallel use)

Production workflow: `Green Light V2 - Conditional Casting Approval` (`TfpAYWYtDpOLWo2M`). All variants share this path; letter content, prompts, builders, formatter, save and refine are untouched.

Backup before change: `n8n/backups/TfpAYWYtDpOLWo2M-before-async-datatable-2026-09-24T14-17-15Z.json`

Problem: job status lived only in `$getWorkflowStaticData('global').v2_async_jobs`. n8n persists that whole object at the end of every execution, so when two generations overlapped, the one finishing second wrote back a stale copy in which the first job was still `processing`, erasing its completion. The dashboard then polled until its 10-minute timeout even though the letter had been generated. Editors running 5-8 tabs in parallel hit this roughly 1 in 6 jobs on 2026-09-24. Reproduced on demand: 6 simultaneous generations -> 5 stuck.

Change:

- New Data Table `Green Light V2 - async jobs` (`VHryMbxgGIxi1Zur`, project Moonis Haider): columns `job_id`, `status`, `payload` (JSON of the finished job record, ~9-17 KB), `created_ms`.
- `Save V2 Job Row` (dataTable upsert on `job_id`) appended after `Store V2 Async Draft Result`; `Prune V2 Job Rows` (deleteRows where `created_ms` older than 24 h) after it. Both `continueRegularOutput`, so a Data Table failure can never fail a generation.
- `Get V2 Job Row` (dataTable get by `job_id`, `alwaysOutputData`, `continueRegularOutput`) inserted between `V2 Async Status Webhook` and `Read V2 Async Job`.
- `Read V2 Async Job` rewritten (`n8n/nodes/read-v2-async-job.js`): returns the Data Table row when it is `complete`/`failed`, otherwise falls back to the legacy static-data logic unchanged (queued/processing progress, "still starting", 10-minute failed marking). Static-data writes are kept as-is (belt and braces).
- Dashboard (`src/App.jsx`): after 90 s of polling the status line explains the wait; the 10-minute timeout error now tells the editor what to do. No polling timing change.

Verification: node configs validated (runtime profile); live workflow validated (0 errors, 0 warnings); live copy matches the patched JSON byte for byte; reader unit-tested against row hit, row miss, malformed row, Data Table error item, wrong job, missing id, stale static entry. Live: single generation -> row saved (17 KB payload), poll answered from the table, prune removed old rows; 6 simultaneous generations -> 0 stuck (baseline 5 of 6); status endpoint edge cases (unknown id, missing id) unchanged.

## 2026-09-22 - Reality Show: remove WHAT PRODUCTION WILL BE LOOKING FOR section

Production workflow: `Green Light V2 - Conditional Casting Approval` (`TfpAYWYtDpOLWo2M`). Reality variant only; Normal and NLCEO untouched (they never contained this section). Requested by Rudy in Slack on 2026-09-22 after Celia (Sales) asked why an already-approved applicant is told the team will still be evaluating a checklist.

Backup before change: `n8n/backups/TfpAYWYtDpOLWo2M-before-reality-production-section-removal-2026-09-22T16-33-50Z.json`

- `Build V2 Letter` (reality branch only): removed the whole section: the heading, "During the next stage of casting, our team will be evaluating:", the eight tick items, "Receiving conditional approval means our team sees enough potential to advance your application." and "Final casting decisions remain subject to further review, production requirements, background review, scheduling, agreements, and final approval from the production team." THE REAL QUESTION now flows directly into YOUR AUTHORITY ASSET. No other line changed.
- `Refine V2 Draft JSON` system prompt: the heading is no longer listed among the fixed reality sections. Guardrail code unchanged.
- Formatter left untouched: it still recognises the heading for styling, which is harmless and keeps pre-change drafts formatting correctly.
- No dashboard change.

Verification: offline harness (20 checks) shows Normal and NLCEO `Build V2 Letter` and formatter outputs byte-identical old vs new; reality new letter equals old letter minus exactly the removed section; formatter doc text likewise; deadline, header and journey-page behaviour from 2026-09-17 unchanged; the competitive-profile closing marker line used by save/refine is intact. Live after deploy: reality generate + save + refine, NLCEO and Normal generate + save, all successful (test docs in Syed's folder).

## 2026-09-17 - Reality Show: remove cohort deadline (match NLCEO)

Production workflow: `Green Light V2 - Conditional Casting Approval` (`TfpAYWYtDpOLWo2M`). Reality variant only; Normal and NLCEO untouched. Requested by Adedokun in Slack; confirmed as "just the cohort deadline like NLCEO, contents stay different".

Backup before change: `n8n/backups/TfpAYWYtDpOLWo2M-before-reality-deadline-removal-2026-09-17T18-34-08Z.json`

- `Build V2 Letter` (reality branch only): removed the `IMPORTANT` / `Conditional approval expires on:` / deadline / `After this deadline...` lines. The letter now goes straight from the NEXT STEP box to the footer, exactly like NLCEO. NEXT STEP wording, including the attendance lines, is unchanged.
- `Prepare V2 Google Doc Body`: `normalizeApprovalSections` now takes the NLCEO strip path for reality too (previously it re-inserted the `CONDITIONAL APPROVAL EXPIRES SUNDAY 11.59PM` box for any non-NLCEO letter). Reality also switches to the banner-free header image (`next-level-ceo-header.png`, 650x111), which is the plain Inside Success film-strip logo without the "THIS CONDITIONAL APPROVAL ENDS AT 11.59PM ON SUNDAY" banner. Because the strip runs at save time, reality drafts generated before this change also save without the box.
- `Refine V2 Draft JSON` system prompt: the reality section no longer lists an IMPORTANT deadline block as fixed copy and now says reality letters have no deadline block; the show-specific rule line now names NLCEO and reality together. Guardrail code unchanged.
- No dashboard change. The dashboard still sends `deadline_text` for reality; the builder ignores it.
- Deliberately not added: the NLCEO-only deadline-language guards (builder warning, save error, refine error). Reality compliance stays lenient and the deadline content is removed deterministically.

Verification: offline harness (24 checks) shows Normal and NLCEO `Build V2 Letter` and Google Doc formatter outputs byte-identical old vs new; reality new letter equals old letter minus exactly the IMPORTANT block; a pre-change reality draft containing the block is stripped on save; reality and NLCEO doc text identical from NEXT STEP onward. Live: one reality, one NLCEO and one Normal letter generated and saved to Syed's folder after deploy (all successful, Normal still has banner and box, NLCEO and reality have neither).

## 2026-09-11 - Reality Show: no em/en dashes in AI text

Production workflow: `Green Light V2 - Conditional Casting Approval` (`TfpAYWYtDpOLWo2M`). Reality variant only; Normal and NLCEO untouched.

- `Extract V2 Reality Profile JSON` system prompt: added a punctuation rule (no em dash or en dash in any field; hyphens inside words and number ranges are fine) plus a matching final-verification bullet.
- `Refine V2 Draft JSON` system prompt: same rule in the reality section.
- `Build V2 Letter` (reality branch only): `normalizeRealityDashes` runs on the four AI paragraphs before the softener. Digit-dash-digit becomes a hyphen (50-60), a dash next to existing punctuation is dropped, any other em/en dash becomes a comma. Ordinary hyphens are a different character and are never touched.
- `Apply V2 Refine Guardrails`: the same cleanup is applied to a replaced slot only when `show_type` is `reality`.

Verification: harness shows Normal and NLCEO builds and refines are byte-identical to the previous version even when their AI text contains dashes; reality dash cases (spaced, unspaced, after a colon, number range, hyphenated words) all pass; live reality drafts and a reality refine returned zero em/en dashes in the AI paragraphs.

## 2026-09-11 - Reality Show variant

Production workflow: `Green Light V2 - Conditional Casting Approval` (`TfpAYWYtDpOLWo2M`)

Backup before change: `n8n/backups/TfpAYWYtDpOLWo2M-before-reality-show-2026-09-11T19-57-04Z.json`

Structure:

- New IF node `V2 Reality Show?` sits directly after `Clean V2 Transcript`. It sends `show_type === 'reality'` to a new dedicated agent and everything else to the existing `Extract V2 Conditional Approval JSON` agent, whose prompt text is byte-identical to before this change.
- New agent `Extract V2 Reality Profile JSON` (clone of the existing extractor: same Sonnet 4.6 primary and Haiku 4.5 fallback wiring, same user-prompt expression, same name/multi-client handling) with its own reality system prompt: `n8n/Green_Light_V2_Reality_Profile_System_Prompt_PRODUCTION.md`. Its output feeds the same `Build V2 Letter` node.
- A first attempt gated the reality rules inside the shared extraction prompt. A live regression showed Sonnet ignoring the gate on a reality-heavy transcript and returning the reality shape for a Normal request, so that approach was reverted within minutes and replaced by the separate agent. No editor generation was affected (execution log checked).

Changed Code nodes (everything else untouched):

- `Clean V2 Transcript` - `show_type` now resolves to `normal`, `nlceo`, or `reality`.
- `Build V2 Letter` - reality branch builds Tom's reality template with `Cast Name`, the four profile paragraphs, the deadline block, and the standard footer. Existing softener and name-resolution chain reused. Claim scan runs on the four paragraphs only and produces warnings, not errors.
- `Prepare Edited V2 Save Payload` - reality saves scan only the Cast Name line and the four paragraphs, and block only outright promises.
- `Prepare V2 Google Doc Body` - reality headings added to the major-heading set, four sub-headings styled like ACT headings, customer journey page skipped, default Inside Success header used.
- `Prepare V2 Refine Payload` / `Apply V2 Refine Guardrails` / `Refine V2 Draft JSON` - reality editable slots are the Cast Name line and the four paragraphs; all other reality copy is locked.

Verification:

- Offline harness ran the old and new scripts side by side on identical Normal and NLCEO inputs for Clean, Build, Save, Doc Body, Refine Payload, and Refine Guardrails: outputs byte-identical.
- Reality harness cases: letter structure, deadline block, softener, name override, missing-paragraph failure, lenient save, promise block, refine slot replacement with fixed-copy protection.
- Live workflow re-fetched after each update: active, 41 nodes, all 39 pre-existing nodes byte-identical except the six Code-node fields listed above, connections identical apart from the new IF routing and the two model links to the new agent.
- Live webhook tests after the final change: Normal and NLCEO drafts on a reality-heavy transcript produced the standard letter (5 Acts, Thing, mission, Why bullets); reality drafts on the real Business Race transcript and on a synthetic roofing-company transcript produced grounded four-paragraph profiles with no overlap between them.

## 2026-06-08 - Softener and document title punctuation fix

Production workflow: `Green Light V2 - Conditional Casting Approval` (`TfpAYWYtDpOLWo2M`)

Changed Code nodes:

- `Build V2 Letter`
- `Prepare Edited V2 Save Payload`
- `Apply V2 Refine Guardrails`

What changed:

- Preserved story/medical uses of phrases like `best possible outcome` so they are not softened into awkward wording.
- Kept compliance softening for promotional ranking/superiority claims such as `best lawyer` or `number one sales rep`.
- Preserved normal client-name punctuation in generated document titles, including `&`, `.`, `,`, apostrophes, and hyphens.
- Still strips unsafe path/title characters such as `/`, `:`, `*`, `?`, `"`, `<`, `>`, and `|`.

Verification:

- Syntax-checked all three changed Code node scripts with `node --check`.
- Locally confirmed `best possible outcome was a wheelchair` stays unchanged.
- Locally confirmed `best lawyer in Texas` and `number one sales rep out of 66` are still softened.
- Live non-saving generation test confirmed `Inside Success TV x Chris & John, Dr. Sarah Smith` is preserved as the document title.
- No Google Drive save test was run for this patch, to avoid creating an unnecessary production document.
