import { runExport } from "../runExport";
import { downloadBlob, downloadCanvasPng, downloadTextFile } from "../download";
import { compositionToPsdBlob } from "../exportPsd";
import type { GeneratedComposition } from "@/types/art";

jest.mock("../download", () => ({
  buildArtFilename: jest.fn(
    (algorithm: string, seed: number | null, ext: string) =>
      `pixelbloom-${algorithm}-${seed ?? "random"}.${ext}`,
  ),
  downloadBlob: jest.fn(() => Promise.resolve()),
  downloadCanvasPng: jest.fn(() => Promise.resolve()),
  downloadTextFile: jest.fn(() => Promise.resolve()),
}));

jest.mock("../exportPsd", () => ({
  compositionToPsdBlob: jest.fn(
    () => new Blob(["psd"], { type: "image/vnd.adobe.photoshop" }),
  ),
}));

const composition: GeneratedComposition = {
  width: 100,
  height: 80,
  backgroundColor: "#333333",
  layers: [
    {
      id: "circle-group-01",
      name: "Circle Group 01",
      visible: true,
      opacity: 1,
      elements: [
        { type: "circle", x: 1, y: 2, radius: 3, color: "#ff507c", opacity: 1 },
      ],
    },
  ],
};

const artData = composition.layers[0]!.elements!;

describe("runExport", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("exports PNG with a re-rendered canvas", async () => {
    await runExport({
      settings: {
        format: "png",
        preserveTransparentBackground: true,
        includeLayerNames: true,
        includeBackgroundAsSeparateLayer: false,
        exportHiddenLayers: false,
      },
      canvasRef: { current: null },
      artData,
      composition,
      algorithm: "circles",
      seed: 7,
      width: 100,
      height: 80,
      studioBackgroundColor: "#333333",
    });

    expect(downloadCanvasPng).toHaveBeenCalledWith(
      expect.any(HTMLCanvasElement),
      "pixelbloom-circles-7.png",
    );
  });

  it("exports SVG via downloadTextFile", async () => {
    await runExport({
      settings: {
        format: "svg",
        preserveTransparentBackground: false,
        includeLayerNames: true,
        includeBackgroundAsSeparateLayer: true,
        exportHiddenLayers: false,
      },
      canvasRef: { current: null },
      artData,
      composition,
      algorithm: "circles",
      seed: 7,
      width: 100,
      height: 80,
      studioBackgroundColor: "#333333",
    });

    expect(downloadTextFile).toHaveBeenCalledWith(
      expect.stringContaining("<svg"),
      "pixelbloom-circles-7.svg",
      "image/svg+xml",
    );
  });

  it("exports PSD with dialog layer options", async () => {
    await runExport({
      settings: {
        format: "psd",
        preserveTransparentBackground: false,
        includeLayerNames: false,
        includeBackgroundAsSeparateLayer: true,
        exportHiddenLayers: true,
      },
      canvasRef: { current: null },
      artData,
      composition,
      algorithm: "circles",
      seed: 42,
      width: 100,
      height: 80,
      studioBackgroundColor: "#333333",
    });

    expect(compositionToPsdBlob).toHaveBeenCalledWith(
      expect.objectContaining({
        width: 100,
        height: 80,
        backgroundColor: "#333333",
      }),
      {
        backgroundColor: "#333333",
        includeBackgroundLayer: true,
        includeHiddenLayers: true,
        includeLayerNames: false,
        enforceMemoryBudget: true,
      },
    );
    expect(downloadBlob).toHaveBeenCalled();
  });

  it("throws when PSD composition is missing", async () => {
    await expect(
      runExport({
        settings: {
          format: "psd",
          preserveTransparentBackground: true,
          includeLayerNames: true,
          includeBackgroundAsSeparateLayer: false,
          exportHiddenLayers: false,
        },
        canvasRef: { current: null },
        artData,
        composition: null,
        algorithm: "circles",
        seed: 1,
        width: 100,
        height: 80,
        studioBackgroundColor: null,
      }),
    ).rejects.toThrow(/No layered composition/);
  });
});
