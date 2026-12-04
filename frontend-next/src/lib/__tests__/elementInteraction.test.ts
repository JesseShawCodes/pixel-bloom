import {
  pickElementIndex,
  translateElement,
  clientToCanvasPoint,
} from "../elementInteraction";
import type { ArtElement } from "@/types/art";

describe("elementInteraction", () => {
  it("picks the topmost circle under the pointer", () => {
    const elements: ArtElement[] = [
      {
        type: "circle",
        x: 50,
        y: 50,
        radius: 10,
        color: "#111",
        opacity: 1,
      },
      {
        type: "circle",
        x: 55,
        y: 55,
        radius: 10,
        color: "#222",
        opacity: 1,
      },
    ];
    expect(pickElementIndex(elements, 55, 55)).toBe(1);
    expect(pickElementIndex(elements, 10, 10)).toBe(-1);
  });

  it("hits filled and stroked polygons", () => {
    const filled: ArtElement = {
      type: "polygon",
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 50, y: 80 },
      ],
      color: "#abc",
      filled: true,
      opacity: 1,
    };
    expect(pickElementIndex([filled], 50, 40)).toBe(0);

    const stroke: ArtElement = {
      ...filled,
      filled: false,
    };
    expect(pickElementIndex([stroke], 50, 0)).toBe(0);
    expect(pickElementIndex([stroke], 50, 60)).toBe(-1);
  });

  it("translates circles and polygons", () => {
    const circle: ArtElement = {
      type: "circle",
      x: 1,
      y: 2,
      radius: 3,
      color: "#fff",
      opacity: 1,
    };
    expect(translateElement(circle, 5, -1)).toEqual({
      type: "circle",
      x: 6,
      y: 1,
      radius: 3,
      color: "#fff",
      opacity: 1,
    });

    const polygon: ArtElement = {
      type: "polygon",
      points: [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ],
      color: "#000",
      filled: true,
      opacity: 1,
    };
    expect(translateElement(polygon, 2, 3).type).toBe("polygon");
    if (polygon.type === "polygon") {
      const moved = translateElement(polygon, 2, 3);
      if (moved.type === "polygon") {
        expect(moved.points[0]).toEqual({ x: 2, y: 3 });
      }
    }
  });

  it("maps client coordinates to canvas space", () => {
    const canvas = document.createElement("canvas");
    canvas.width = 800;
    canvas.height = 600;
    jest.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
      left: 100,
      top: 50,
      width: 400,
      height: 300,
      right: 500,
      bottom: 350,
      x: 100,
      y: 50,
      toJSON: () => ({}),
    });

    expect(clientToCanvasPoint(canvas, 300, 200)).toEqual({ x: 400, y: 300 });
  });
});