import { readPsd } from "ag-psd";
import {
  compositionToPsdBuffer,
  compositionToPsdDocument,
  countPsdDocumentLayers,
  renderArtLayerCanvas,
  renderSolidLayerCanvas,
} from "../exportPsd";
import { PSD_EXPORT_MAX_BYTES } from "../psdExportBudget";
import { renderArt } from "../renderArt";
import type { ArtElement, GeneratedComposition } from "@/types/art";

jest.mock("../renderArt", () => ({
  renderArt: jest.fn(),
}));

const mockedRenderArt = jest.mocked(renderArt);

const composition: GeneratedComposition = {
  width: 40,
  height: 30,
  backgroundColor: "#333333",
  layers: [
    {
      id: "circle-group-01",
      name: "Circle Group 01",
      visible: true,
      opacity: 1,
      elements: [
        {
          type: "circle",
          x: 10,
          y: 10,
          radius: 4,
          color: "#ff507c",
          opacity: 1,
        },
      ],
    },
    {
      id: "circle-group-02",
      name: "Circle Group 02",
      visible: true,
      opacity: 0.5,
      elements: [
        {
          type: "circle",
          x: 28,
          y: 18,
          radius: 5,
          color: "#4ecdc4",
          opacity: 1,
        },
      ],
    },
  ],
};

const compositionWithHidden: GeneratedComposition = {
  ...composition,
  layers: [
    composition.layers[0]!,
    {
      ...composition.layers[1]!,
      id: "circle-group-hidden",
      name: "Circle Group Hidden",
      visible: false,
    },
  ],
};

describe("exportPsd", () => {
  beforeEach(() => {
    mockedRenderArt.mockClear();
  });

  it("renders a solid background canvas", () => {
    const canvas = renderSolidLayerCanvas(20, 10, "#112233");
    expect(canvas.width).toBe(20);
    expect(canvas.height).toBe(10);
  });

  it("renders an art layer onto a transparent canvas", () => {
    const canvas = renderArtLayerCanvas(composition.layers[0]!, 40, 30);
    expect(canvas.width).toBe(40);
    expect(canvas.height).toBe(30);
    expect(mockedRenderArt).toHaveBeenCalled();
  });

  it("bakes layer opacity into element alphas before draw", () => {
    renderArtLayerCanvas(composition.layers[1]!, 40, 30);

    const elements = mockedRenderArt.mock.calls[0]?.[1] as ArtElement[];
    expect(elements[0]?.opacity).toBe(0.5);
  });

  it("builds a PSD document with Background + named art layers", () => {
    const psd = compositionToPsdDocument(composition);

    expect(psd.width).toBe(40);
    expect(psd.height).toBe(30);
    expect(psd.children?.map((layer) => layer.name)).toEqual([
      "Background",
      "Circle Group 01",
      "Circle Group 02",
    ]);
    expect(psd.children?.[0]?.canvas).toBeTruthy();
    expect(psd.children?.[1]?.canvas).toBeTruthy();
  });

  it("omits Background when backgroundColor is null", () => {
    const psd = compositionToPsdDocument(composition, {
      backgroundColor: null,
      includeBackgroundLayer: true,
    });
    expect(psd.children?.map((layer) => layer.name)).toEqual([
      "Circle Group 01",
      "Circle Group 02",
    ]);
  });

  it("uses generic layer names when includeLayerNames is false", () => {
    const psd = compositionToPsdDocument(composition, {
      includeLayerNames: false,
      includeBackgroundLayer: false,
      backgroundColor: null,
    });
    expect(psd.children?.map((layer) => layer.name)).toEqual([
      "Layer 01",
      "Layer 02",
    ]);
  });

  it("writes a buffer that ag-psd can read back with layer names", () => {
    const buffer = compositionToPsdBuffer(composition);
    expect(buffer.byteLength).toBeGreaterThan(100);

    const parsed = readPsd(buffer, {
      skipCompositeImageData: true,
      skipThumbnail: true,
    });
    expect(parsed.width).toBe(40);
    expect(parsed.height).toBe(30);
    expect(parsed.children?.map((layer) => layer.name)).toEqual([
      "Background",
      "Circle Group 01",
      "Circle Group 02",
    ]);
  });

  it("sets Procreate-friendly RGB 8-bit document metadata", () => {
    const psd = compositionToPsdDocument(composition);
    expect(psd.colorMode).toBe(3); // ColorMode.RGB
    expect(psd.bitsPerChannel).toBe(8);
    expect(psd.channels).toBe(3);
  });

  it("preserves bottom→top order and hidden flags for Procreate", () => {
    const psd = compositionToPsdDocument(compositionWithHidden, {
      includeHiddenLayers: true,
    });

    expect(psd.children?.map((layer) => layer.name)).toEqual([
      "Background",
      "Circle Group 01",
      "Circle Group Hidden",
    ]);
    expect(psd.children?.[2]?.hidden).toBe(true);
    expect(psd.children?.[1]?.hidden).toBeFalsy();
    expect(psd.children?.[1]?.blendMode).toBe("normal");
  });

  it("round-trips hidden layers through write/read", () => {
    const buffer = compositionToPsdBuffer(compositionWithHidden, {
      includeHiddenLayers: true,
    });
    const parsed = readPsd(buffer, {
      skipCompositeImageData: true,
      skipThumbnail: true,
    });

    const hidden = parsed.children?.find(
      (layer) => layer.name === "Circle Group Hidden",
    );
    expect(hidden?.hidden).toBe(true);
  });

  it("counts document layers including Empty placeholder", () => {
    expect(countPsdDocumentLayers(composition)).toBe(3);
    expect(
      countPsdDocumentLayers(composition, {
        includeBackgroundLayer: false,
        backgroundColor: null,
      }),
    ).toBe(2);
    expect(
      countPsdDocumentLayers(
        { ...composition, layers: [] },
        { includeBackgroundLayer: false, backgroundColor: null },
      ),
    ).toBe(1);
  });

  it("refuses exports that exceed the hard memory budget", () => {
    const hugeLayers = Math.ceil(PSD_EXPORT_MAX_BYTES / (1000 * 1000 * 4)) + 1;
    const huge: GeneratedComposition = {
      width: 1000,
      height: 1000,
      backgroundColor: null,
      layers: Array.from({ length: hugeLayers }, (_, index) => ({
        id: `layer-${index}`,
        name: `Layer ${index}`,
        visible: true,
        opacity: 1,
        elements: [],
      })),
    };

    expect(() =>
      compositionToPsdDocument(huge, {
        includeBackgroundLayer: false,
        backgroundColor: null,
      }),
    ).toThrow(/too large/i);
  });
});
