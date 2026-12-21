import {
  compositionFromResponse,
  flattenComposition,
  flattenLayers,
  partitionGroupsIntoLayers,
  remapCompositionElements,
} from "../composition";
import type { ArtElement, ArtGenerationResponse } from "@/types/art";

const circle = (x: number): ArtElement => ({
  type: "circle",
  x,
  y: 0,
  radius: 2,
  color: "#ffffff",
  opacity: 1,
});

describe("partitionGroupsIntoLayers", () => {
  it("batches groups into the target layer count", () => {
    const groups = Array.from({ length: 9 }, (_, i) => [circle(i)]);
    const layers = partitionGroupsIntoLayers(groups, {
      namePrefix: "Circle Group",
      idPrefix: "circle-group",
      targetLayers: 3,
    });

    expect(layers).toHaveLength(3);
    expect(layers.every((layer) => layer.elements?.length === 3)).toBe(true);
    expect(layers[0]?.id).toBe("circle-group-01");
    expect(layers[0]?.name).toBe("Circle Group 01");
  });

  it("keeps related elements from a group on one layer", () => {
    const pathA: ArtElement[] = [
      {
        type: "line",
        x1: 0,
        y1: 0,
        x2: 1,
        y2: 1,
        color: "#000",
        thickness: 1,
        opacity: 1,
      },
      {
        type: "line",
        x1: 1,
        y1: 1,
        x2: 2,
        y2: 2,
        color: "#000",
        thickness: 1,
        opacity: 1,
      },
    ];
    const pathB: ArtElement[] = [
      {
        type: "line",
        x1: 3,
        y1: 3,
        x2: 4,
        y2: 4,
        color: "#111",
        thickness: 1,
        opacity: 1,
      },
    ];

    const layers = partitionGroupsIntoLayers([pathA, pathB], {
      namePrefix: "Flow Group",
      idPrefix: "flow-group",
      targetLayers: 2,
    });

    expect(layers[0]?.elements).toEqual(pathA);
    expect(layers[1]?.elements).toEqual(pathB);
  });
});

describe("flattenLayers", () => {
  it("skips hidden layers and multiplies opacity", () => {
    const layers = partitionGroupsIntoLayers([[circle(1)], [circle(2)]], {
      namePrefix: "Circle Group",
      idPrefix: "circle-group",
      targetLayers: 2,
    });
    layers[0]!.visible = false;
    layers[1]!.opacity = 0.5;

    const flat = flattenLayers(layers);
    expect(flat).toHaveLength(1);
    expect(flat[0]?.opacity).toBe(0.5);
  });
});

describe("compositionFromResponse", () => {
  it("maps API layers into a GeneratedComposition", () => {
    const response: ArtGenerationResponse = {
      algorithm: "circles",
      seed: 1,
      width: 100,
      height: 80,
      elements: [circle(1), circle(2)],
      layers: partitionGroupsIntoLayers([[circle(1)], [circle(2)]], {
        namePrefix: "Circle Group",
        idPrefix: "circle-group",
        targetLayers: 2,
      }),
      background_color: "#333333",
    };

    const composition = compositionFromResponse(response);
    expect(composition.width).toBe(100);
    expect(composition.height).toBe(80);
    expect(composition.backgroundColor).toBe("#333333");
    expect(flattenComposition(composition)).toEqual(response.elements);
  });

  it("wraps legacy flat responses in a single layer", () => {
    const response: ArtGenerationResponse = {
      algorithm: "circles",
      seed: 1,
      width: 50,
      height: 50,
      elements: [circle(3)],
      background_color: null,
    };

    const composition = compositionFromResponse(response);
    expect(composition.layers).toHaveLength(1);
    expect(composition.layers[0]?.name).toBe("Elements 01");
    expect(composition.backgroundColor).toBeNull();
    expect(flattenComposition(composition)).toEqual(response.elements);
  });
});

describe("remapCompositionElements", () => {
  it("keeps layer buckets when element counts match", () => {
    const base = compositionFromResponse({
      algorithm: "circles",
      seed: 1,
      width: 100,
      height: 80,
      elements: [circle(1), circle(2), circle(3)],
      layers: partitionGroupsIntoLayers(
        [[circle(1)], [circle(2)], [circle(3)]],
        {
          namePrefix: "Circle Group",
          idPrefix: "circle-group",
          targetLayers: 3,
        },
      ),
      background_color: "#333333",
    });

    const moved = [circle(10), circle(20), circle(30)];
    const remapped = remapCompositionElements(base, moved);

    expect(remapped.layers).toHaveLength(3);
    expect(remapped.layers[0]?.elements).toEqual([circle(10)]);
    expect(remapped.layers[2]?.elements).toEqual([circle(30)]);
  });

  it("falls back to a single layer when counts diverge", () => {
    const base = compositionFromResponse({
      algorithm: "circles",
      seed: 1,
      width: 50,
      height: 50,
      elements: [circle(1), circle(2)],
      layers: partitionGroupsIntoLayers([[circle(1)], [circle(2)]], {
        namePrefix: "Circle Group",
        idPrefix: "circle-group",
        targetLayers: 2,
      }),
      background_color: "#333333",
    });

    const remapped = remapCompositionElements(base, [circle(9)]);
    expect(remapped.layers).toHaveLength(1);
    expect(remapped.layers[0]?.name).toBe("Elements 01");
    expect(remapped.layers[0]?.elements).toEqual([circle(9)]);
  });
});
