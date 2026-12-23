import {
  buildArtFilename,
  downloadBlob,
  downloadCanvasPng,
  downloadTextFile,
} from "@/lib/download";
import { compositionToPsdBlob } from "@/lib/exportPsd";
import type { ExportSettings } from "@/lib/exportSettings";
import { resolveExportBackgroundColor } from "@/lib/exportSettings";
import { artToSvg } from "@/lib/exportSvg";
import { renderArt } from "@/lib/renderArt";
import type {
  Algorithm,
  ArtElement,
  GeneratedComposition,
} from "@/types/art";

export interface RunExportParams {
  settings: ExportSettings;
  canvasRef: { current: HTMLCanvasElement | null };
  artData: ArtElement[];
  composition: GeneratedComposition | null;
  algorithm: Algorithm;
  seed: number | null;
  width: number;
  height: number;
  studioBackgroundColor: string | null;
}

function createExportCanvas(
  artData: ArtElement[],
  width: number,
  height: number,
  backgroundColor: string | null,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Unable to create a canvas for PNG export");
  }
  renderArt(context, artData, width, height, backgroundColor);
  return canvas;
}

/** Run a download for the selected export format and settings. */
export async function runExport(params: RunExportParams): Promise<void> {
  const {
    settings,
    artData,
    composition,
    algorithm,
    seed,
    width,
    height,
    studioBackgroundColor,
  } = params;

  const backgroundColor = resolveExportBackgroundColor(
    studioBackgroundColor,
    settings,
  );
  const filename = buildArtFilename(algorithm, seed, settings.format);

  if (settings.format === "png") {
    // Re-render so dialog settings (e.g. transparent bg) apply even if the
    // live studio canvas still shows the studio fill.
    const canvas = createExportCanvas(artData, width, height, backgroundColor);
    await downloadCanvasPng(canvas, filename);
    return;
  }

  if (settings.format === "svg") {
    const svg = artToSvg(artData, width, height, backgroundColor);
    await downloadTextFile(svg, filename, "image/svg+xml");
    return;
  }

  if (!composition || composition.layers.length === 0) {
    throw new Error("No layered composition available for PSD export");
  }

  const includeBackgroundLayer =
    settings.includeBackgroundAsSeparateLayer && backgroundColor !== null;

  // Pass studio width/height so export matches the dialog summary even if the
  // composition object still has generation-time dimensions.
  const blob = compositionToPsdBlob(
    {
      ...composition,
      width,
      height,
      backgroundColor,
    },
    {
      backgroundColor,
      includeBackgroundLayer,
      includeHiddenLayers: settings.exportHiddenLayers,
      includeLayerNames: settings.includeLayerNames,
      enforceMemoryBudget: true,
    },
  );
  await downloadBlob(blob, filename);
}
