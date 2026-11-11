# Login overrides — Strive

## Must not look like

- **Camino:** centered tall white card on mint, logo+name+tagline stacked above form.
- **Finza:** static full-height dark teal left column + sand form column.

## Strive layout

- Full-bleed cool paper (`#E8EDF5`) with a huge faint “STRIVE” watermark.
- One **wide runway** panel (`max-w-5xl`), slight radius.
- **Desktop:** dual-form card — login left, register right (both mounted). A **sliding brand overlay** (½ width, CTA→primary blue) covers the inactive side. Overlay holds logo + journey rail + switch CTA.
- **Mobile:** single form + text link switch (no overlay).
- Inspired by classic sliding sign-in/sign-up overlays (e.g. community demos such as [BOSS0exe/Sign-in-and-Sign-up-page](https://github.com/BOSS0exe/Sign-in-and-Sign-up-page)), adapted to Strive tokens — not Finza teal/sand.

## Motion

- Logo: **never** scale/entrance animated (LCP); may sit on the overlay.
- Overlay slide: `x` `100%` ↔ `0%` (login = cover right / register = cover left). Ease smooth (~0.65s). Honor `useReducedMotion` (instant).
- Overlay copy: short `opacity` + `y` when the CTA side swaps.
- Journey rail on overlay: `AuthJourneyRail tone="onBrand"`.
- Panel enter (first load): one-shot `opacity` + `y`.
- No decorative paper blobs behind the runway.
