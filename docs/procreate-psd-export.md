# Layered PSD export → Procreate Pocket

Pixel Bloom can export a **layered Photoshop Document (`.psd`)** so you can
continue editing generative work in Procreate Pocket (or desktop Procreate /
Photoshop).

This document covers Phase 4 of the layered-export plan: compatibility notes,
the import workflow that preserves layers, and a manual QA checklist.

## Import workflow (required)

Procreate Pocket only keeps PSD layers when you **import from the Gallery**:

1. Export a PSD from Pixel Bloom (Export → PSD).
2. Share / save the file to Files (or AirDrop it to your device).
3. In Procreate Pocket, open the **Gallery**.
4. Tap **Import** (or drag the file into the Gallery).
5. Open the new canvas — layers, names, and transparency should be intact.

**Do not** open an existing canvas and use *Insert a file* / place the PSD as
an image. That path flattens the document into a single layer.

## What Pixel Bloom writes

| Property | Behavior |
|----------|----------|
| Color mode | RGB, 8 bits per channel |
| Layer order | Bottom → top (Background first, then art groups) |
| Layer names | Algorithm group names (e.g. `Circle Group 01`), optional |
| Background | Optional solid `Background` layer, or omitted for transparency |
| Hidden layers | Optional; exported with the PSD `hidden` flag |
| Layer opacity | Baked into pixel alpha for broad Procreate compatibility |
| Blend modes | Normal (default) |

Art layers are rendered onto **transparent** full-size canvases so you can move,
transform, erase, and recolor groups independently after import.

## Automated coverage

Frontend unit tests round-trip PSD buffers with `ag-psd` and assert:

- Document dimensions
- Layer names and bottom→top order
- Hidden-layer flags
- Transparent exports (no Background layer)
- Export memory budget helpers (warn / hard cap)

Run: `make test-frontend` (or `npm test` in `frontend-next/`).

## Manual QA checklist (Procreate Pocket)

Use a phone or iPad with Procreate Pocket. Prefer a composition with **multiple
named groups** and a known background color.

- [ ] PSD downloads from Pixel Bloom (desktop or mobile browser).
- [ ] **Gallery → Import** opens a layered canvas (not a flat image).
- [ ] Layer names match the export dialog / algorithm groups.
- [ ] Layer stack order matches the Pixel Bloom preview (bottom → top).
- [ ] Transparent export: no opaque full-canvas fill behind art groups.
- [ ] With a Background layer: fill is a separate layer under the art.
- [ ] Individual layers can be moved / transformed without affecting others.
- [ ] Merged / flattened look roughly matches the studio preview.
- [ ] Large export (near max canvas size + several layers) completes without
      crashing the browser; if the dialog shows a memory warning, note it.

## Troubleshooting

| Symptom | Likely cause |
|---------|----------------|
| One flat layer in Procreate | File was *inserted* into an open canvas — use Gallery Import |
| Missing Background | “Preserve transparent background” was on |
| Generic names (`Layer 01`) | “Include layer names” was off |
| Hidden groups missing | “Export hidden layers” was off |
| Browser freeze / fail on export | Too many large layer canvases — reduce size or layer count |
