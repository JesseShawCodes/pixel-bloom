I actually think this is a very worthwhile next step for Pixel Bloom, and I wouldn’t necessarily consider it a huge lift.

The key distinction is that you’re not trying to turn Pixel Bloom into a full-fledged illustration application like Procreate. You’re trying to make Pixel Bloom a generative art creation tool that can hand off its output to a more capable illustration application.

That’s a much more manageable problem.

I’d approach this as a new feature: Layered Export.

The ideal workflow would be:

* Create artwork in Pixel Bloom.
* Choose which visual elements should be separate layers.
* Export the artwork in a format that preserves those layers.
* Open the exported file in Procreate Pocket.
* Move, transform, recolor, erase, or otherwise manipulate individual elements.

That would give Pixel Bloom a useful role in a larger creative workflow rather than requiring it to compete with Procreate.

1. Why Pixel Bloom is well positioned for this

I looked at the repository and its current architecture.

There are a few things working in your favor:

* Four generation algorithms: circles, flow fields, geometric patterns, and particles.
* Structured geometry: the generation engine returns drawable geometry rather than just a finished bitmap.
* Client-side rendering: the default generation engine runs in a Web Worker, keeping the UI responsive.
* Existing export functionality: PNG and SVG exports are already supported.
* Deterministic generation: seeds let you reproduce a composition.

These are important architectural advantages. You’re already working with the information needed to produce separate visual elements. You don’t have to reverse-engineer a flattened PNG to figure out which objects belong on which layers. JesseShawCodes/pixel-bloom: Pixel Bloom · GitHub

In fact, I’d prefer to build on your existing rendering architecture rather than introduce another image-generation or rendering system.

2. The format I’d target: PSD

Photoshop Document (.psd)

Recommended

This is the format I’d prioritize for Procreate Pocket compatibility.

Here’s why:

Procreate Pocket supports layered PSD imports. Importantly, it preserves layer names, visibility, opacity, and supported blend modes. Procreate Pocket Handbook +1

You wouldn’t need to create a native Procreate file. You would create a standard layered Photoshop document that Procreate Pocket understands.

For example, imagine generating a composition with 150 circles.

Instead of exporting one flattened image, Pixel Bloom could produce:

Example: Pixel Bloom composition

Illustrative layer structure

Background

Canvas background

PNG layer

Circle Group 03

Circles 101–150

PNG layer

Circle Group 02

Circles 51–100

PNG layer

Circle Group 01

Circles 1–50

PNG layer

Base Elements

Underlying shapes

PNG layer

You could then manipulate those groups independently in Procreate.

One important distinction: I would not necessarily make every individual circle its own layer. With 150 circles, that’s a lot of layers to manage on a phone. Grouping them intelligently is a better starting point.

3. How I’d implement it

I’d break this into four development phases.

Phase 1 — Introduce a layer-aware generation model

Foundation

This is the most important engineering work.

Currently, your generators return drawable geometry. I’d evolve that into a consistent composition structure:

interface ArtLayer {
  id: string;
  name: string;
  visible: boolean;
  opacity: number;
  elements: DrawableElement[];
}
interface GeneratedComposition {
  width: number;
  height: number;
  layers: ArtLayer[];
  backgroundColor: string | null;
}

Each algorithm would produce layers rather than just a flat collection of elements.

For example:

* Circles: group circles by size, color, or generation order.
* Flow fields: separate flow paths into groups.
* Geometric: separate geometric shapes into groups.
* Particles: group particles into manageable collections.

The existing canvas renderer would simply render all visible layers together.

This is important because I wouldn’t want to break your existing PNG and SVG exports.

Phase 2 — Implement PSD export

Core feature

I’d investigate using ag-psd⁠￼.

It’s a JavaScript library that supports creating PSD documents, including browser-based writing.

The process would look something like this:

Generated Composition
        |
        v
    Art Layers
        |
        v
  Render each layer
     to Canvas
        |
        v
    Create PSD
        |
        v
    Download .psd

Each ArtLayer gets rendered onto its own transparent canvas, with the original composition dimensions.

The PSD writer then combines those canvases into a layered Photoshop document.

This can happen entirely in the frontend. You don’t necessarily need to introduce another FastAPI endpoint or change your backend architecture. GitHub +1

Phase 3 — Build an export interface

I’d introduce a dedicated export dialog.

Export artwork

PIXEL BLOOM · EXPORT SETTINGS

Format

PSD

Photoshop Document

Layered artwork for Procreate

Layer organization

Group by

Algorithm

Example settings

* Preserve transparent background
* Include layer names
* Include background as separate layer
* Export hidden layers
    Composition
    Dimensions
    1200 × 800
    Layers
    5
    Export layered PSD (preview)Illustrative interface concept, not a functioning export control.

I’d also retain your existing PNG and SVG export options. Layered PSD becomes an additional export format.

Phase 4 — Procreate compatibility and testing

This is where I’d spend some time validating the actual creative workflow.

I’d test:

* PSD opens in Procreate Pocket.
* Layer names are preserved.
* Transparency works correctly.
* Layer ordering matches the original composition.
* Individual layers can be moved and transformed.
* The merged appearance matches the original Pixel Bloom preview.
* Large compositions don’t cause browser memory issues.

One detail worth knowing: Procreate Pocket requires you to use Gallery Import to preserve PSD layers. Inserting a PSD into an already-open canvas as a file creates a flattened image instead. Procreate Pocket Handbook +1

4. How big of a project is this?

My assessment:

Component	Complexity
Layer-aware generation model	Medium
Updating four algorithms	Medium
Rendering individual layers	Low–medium
PSD generation	Medium
Export interface	Low
Procreate compatibility testing	Medium

My assessment: Moderate feature

I wouldn’t classify this as another major modernization effort.

The potentially tricky part isn’t creating the PSD file. It’s deciding how each algorithm should organize its visual elements into useful, editable layers.

That’s a product/design decision as much as an engineering decision.

5. What I’d consider adding eventually

I see a few interesting possibilities beyond the initial export functionality.

Layer grouping controls

Allow users to decide how many groups they want, rather than always using predefined groupings.

Individual element layers

Eventually, allow individual circles, paths, or shapes to become independently editable layers.

Layer customization

Allow users to toggle visibility, change opacity, and adjust layer ordering before export.

I would not build these immediately. I’d establish the PSD export foundation first.

My recommendation

I’d make this the next development initiative for Pixel Bloom:

Pixel Bloom — Phase 2: Layered Creative Export

I’d approach it in this order:

* Refactor the generation output into a layer-aware composition model.
* Preserve existing rendering and export behavior.
* Implement PSD generation using ag-psd.
* Add layered export settings.
* Validate the exported files in Procreate Pocket.
* Expand layer customization in a subsequent iteration.

One thing I particularly like about this direction is that it gives Pixel Bloom a more defined identity: a tool for creating generative artwork that you can take elsewhere and develop into something more personal.

And given your interest in experimenting with generative art in Procreate Pocket, this seems like a genuinely useful feature rather than modernization for modernization’s sake.

I’d recommend starting with a technical implementation roadmap for Phase 2, broken into manageable PRs, with specific frontend files, types, services, tests, and acceptance criteria. That would give you a solid starting point for working through it with Claude Code without making the entire feature one enormous implementation task.
