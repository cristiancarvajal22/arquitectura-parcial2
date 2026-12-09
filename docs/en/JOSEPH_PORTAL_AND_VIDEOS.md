# Final Exam · Joseph's portal and video plan

Owner: Joseph Pérez. Portal files: `index.html`, `assets/site.css`, `assets/site.js`, `assets/videos.js` and the unmodified supplied team logo in `assets/logo-los-anunakis.webp`.

The static site uses relative assets so it can run under the repository's GitHub Pages path. Merge the feature PR into `develop`, integrate `develop` into `main`, then ask the repository owner to enable Pages from `main` at the repository root. Verify the public URL without signing in. The expected URL is `https://cristiancarvajal22.github.io/arquitectura-parcial2/`; it is not a confirmed deployment yet.

The site switches its text and the architecture/manual documentation links between Spanish and English. The three supplied photographs replace the portrait initials, with short bilingual biographies based on the team's stated work split. Each member can review their wording before delivery. A verified public presentation URL is still pending. Joseph's five supplied links are recorded in `assets/videos.js` and playable in the gallery. Their ES/EN captions are still processing: `ccEs` and `ccEn` remain `false` until each timed track has been checked. The other eleven video slots have no link yet.

| Joseph's video | Link |
| --- | --- |
| Pair 2 · theory | https://youtu.be/KYzllZ_gazw |
| Pair 2 · practice | https://youtu.be/RJyXqL-5V2c |
| Pair 4 · theory | https://youtu.be/-cy0m5Y3KRg |
| Pair 4 · practice | https://youtu.be/IrBRo8nLFAA |
| Pair 7 · theory | https://youtu.be/gHN2kqebdGA |

## Joseph's five videos

| Pair | Kind | What to explain or demonstrate |
| --- | --- | --- |
| 2 buses | Theory | Address/data/control buses, internal/external bus, a single driver and High-Z; example `En_PC` → `Ld_MAR`. |
| 2 buses | Practice | STEP in the final sheet; correlate the driver, receivers and active control bits across CPU, Signals and Trace. |
| 4 paging | Theory | Virtual page + offset, absent page, FIFO victim, Dirty page saved to Swap, 32-byte page loaded into RAM. |
| 4 paging | Practice | Trigger an actual fault with the final scattered-access demo; inspect MMU, Swap and Trace. |
| 7 process | Theory | Kanban flow and WIP; feature branch, meaningful commits, PR, review and merge. Cristian records the practical pair-7 video. |

Each capsule must be no longer than five minutes, show the presenter on screen, and carry reviewed synchronized Spanish and English closed-caption tracks. The team targets two to three minutes per capsule. Record the practical paging video only after Marcelo has installed the final single Apps Script engine. A video with burned-in text alone does not demonstrate two selectable CC tracks.

## Final sheet verification

Marcelo owns the bound spreadsheet code. Joseph only tests the deployed result after handoff: arithmetic (AX=35, DX=5, virtual address 300=35), echo (input `ABCDEFGH`, identical LCD text and empty keyboard queue), and scattered memory (DX=71, page faults and a Dirty victim saved). Keep dated screenshots and record any actual failures or delays under issue #86. Local Node evidence is not a replacement for the live sheet.

For the oral defense, use this chain: what it does → where to see it → where the code implements it → how to check it. Start from the portal, then the sheet's CPU/Signals/Trace, then `src/core/machine.js` and `src/buses/arbiter.js`; for faults show MMU/Swap and the `translate`, `save-page` and `load-page` stages in `memoryTick`.
