import { readPsd } from "ag-psd";
import {
  compositionToPsdBuffer,
  compositionToPsdDocument,
  renderArtLayerCanvas,
  renderSolidLayerCanvas,
} from "../exportPsd";
import type { GeneratedComposition } from "@/types/art";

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

describe("exportPsd", () => {
  it("renders a solid background canvas", () => {
    const canvas = renderSolidLayerCanvas(20, 10, "#112233");
    expect(canvas.width).toBe(20);
    expect(canvas.height).toBe(10);
  });

  it("renders an art layer onto a transparent canvas", () => {
    const canvas = renderArtLayerCanvas(composition.layers[0]!, 40, 30);
    expect(canvas.width).toBe(40);
    expect(canvas.height).toBe(30);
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
});
