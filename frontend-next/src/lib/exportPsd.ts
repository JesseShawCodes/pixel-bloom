import { writePsd } from "ag-psd";
import type { Layer, Psd } from "ag-psd";

/** ag-psd `ColorMode.RGB` — numeric to avoid ambient const-enum + isolatedModules. */
const PSD_COLOR_MODE_RGB = 3;
import type { ArtElement, ArtLayer, GeneratedComposition } from "@/types/art";
import { assertPsdExportBudget } from "@/lib/psdExportBudget";
import { renderArt } from "@/lib/renderArt";

export interface CompositionToPsdOptions {
  /** Override composition background; `null` omits a Background layer. */
  backgroundColor?: string | null;
  /** When true (default), include a solid Background layer under art layers. */
  includeBackgroundLayer?: boolean;
  /** When true, export hidden art layers as hidden PSD layers. Default false. */
  includeHiddenLayers?: boolean;
  /** When true (default), keep generator layer names; otherwise Layer 01… */
  includeLayerNames?: boolean;
  /**
   * When true (default), refuse exports that would allocate more than the
   * hard raster memory budget (see `psdExportBudget`).
   */
  enforceMemoryBudget?: boolean;
}

function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function requireContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Unable to create a 2D canvas context for PSD export");
  }
  return context;
}

/** Render a solid fill onto a full-size canvas (for the Background layer). */
export function renderSolidLayerCanvas(
  width: number,
  height: number,
  color: string,
): HTMLCanvasElement {
  const canvas = createCanvas(width, height);
  const context = requireContext(canvas);
  context.fillStyle = color;
  context.fillRect(0, 0, width, height);
  return canvas;
}

/**
 * Render one art layer onto a transparent canvas at composition size.
 * Layer opacity is baked into pixel alphas for broad Procreate compatibility.
 */
export function renderArtLayerCanvas(
  layer: ArtLayer,
  width: number,
  height: number,
): HTMLCanvasElement {
  const canvas = createCanvas(width, height);
  const context = requireContext(canvas);
  const layerOpacity = layer.opacity ?? 1;
  const elements: ArtElement[] = (layer.elements ?? []).map((element) => ({
    ...element,
    opacity: (element.opacity ?? 1) * layerOpacity,
  }));
  renderArt(context, elements, width, height, null);
  return canvas;
}

function layersForExport(
  composition: GeneratedComposition,
  includeHiddenLayers: boolean,
): ArtLayer[] {
  if (includeHiddenLayers) return composition.layers;
  return composition.layers.filter((layer) => layer.visible !== false);
}

/** How many PSD layers `compositionToPsdDocument` will emit for these options. */
export function countPsdDocumentLayers(
  composition: GeneratedComposition,
  options: Pick<
    CompositionToPsdOptions,
    "backgroundColor" | "includeBackgroundLayer" | "includeHiddenLayers"
  > = {},
): number {
  const {
    backgroundColor = composition.backgroundColor,
    includeBackgroundLayer = true,
    includeHiddenLayers = false,
  } = options;

  const artCount = layersForExport(composition, includeHiddenLayers).length;
  const withBackground =
    includeBackgroundLayer && backgroundColor !== null ? 1 : 0;
  const total = artCount + withBackground;
  return total > 0 ? total : 1; // matches Empty placeholder layer
}

/**
 * Build an ag-psd document from a GeneratedComposition.
 * Children are ordered bottom → top (Background first, then art groups).
 * Document metadata targets Procreate-friendly RGB 8-bit PSD.
 */
export function compositionToPsdDocument(
  composition: GeneratedComposition,
  options: CompositionToPsdOptions = {},
): Psd {
  const {
    backgroundColor = composition.backgroundColor,
    includeBackgroundLayer = true,
    includeHiddenLayers = false,
    includeLayerNames = true,
    enforceMemoryBudget = true,
  } = options;

  const { width, height } = composition;
  if (width <= 0 || height <= 0) {
    throw new Error("Composition dimensions must be positive for PSD export");
  }

  if (enforceMemoryBudget) {
    assertPsdExportBudget(
      width,
      height,
      countPsdDocumentLayers(composition, {
        backgroundColor,
        includeBackgroundLayer,
        includeHiddenLayers,
      }),
    );
  }

  const children: Layer[] = [];
  let artLayerIndex = 0;

  if (includeBackgroundLayer && backgroundColor !== null) {
    children.push({
      name: "Background",
      canvas: renderSolidLayerCanvas(width, height, backgroundColor),
    });
  }

  for (const layer of layersForExport(composition, includeHiddenLayers)) {
    artLayerIndex += 1;
    children.push({
      name: includeLayerNames
        ? layer.name
        : `Layer ${String(artLayerIndex).padStart(2, "0")}`,
      hidden: layer.visible === false,
      // Normal blend + baked pixel alpha keeps transforms/edits simple in
      // Procreate Pocket without relying on unsupported blend modes.
      blendMode: "normal",
      canvas: renderArtLayerCanvas(layer, width, height),
    });
  }

  if (children.length === 0) {
    children.push({
      name: "Empty",
      canvas: createCanvas(width, height),
    });
  }

  return {
    width,
    height,
    // Procreate Pocket expects a standard RGB 8-bpc document.
    colorMode: PSD_COLOR_MODE_RGB,
    bitsPerChannel: 8,
    channels: 3,
    children,
  };
}

/** Encode a composition as a PSD ArrayBuffer (browser-safe). */
export function compositionToPsdBuffer(
  composition: GeneratedComposition,
  options: CompositionToPsdOptions = {},
): ArrayBuffer {
  const psd = compositionToPsdDocument(composition, options);
  return writePsd(psd);
}

/** Encode a composition as a downloadable PSD Blob. */
export function compositionToPsdBlob(
  composition: GeneratedComposition,
  options: CompositionToPsdOptions = {},
): Blob {
  const buffer = compositionToPsdBuffer(composition, options);
  return new Blob([new Uint8Array(buffer)], {
    type: "image/vnd.adobe.photoshop",
  });
}
