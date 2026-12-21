import { createRef } from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import ExportMenu from "../ExportMenu";
import type { ArtElement, GeneratedComposition } from "@/types/art";

const artData: ArtElement[] = [
  { type: "circle", x: 1, y: 2, radius: 3, color: "#ff507c", opacity: 1 },
];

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
      elements: artData,
    },
  ],
};

jest.mock("../../../../lib/exportPsd", () => ({
  compositionToPsdBlob: jest.fn(
    () => new Blob(["psd"], { type: "image/vnd.adobe.photoshop" }),
  ),
}));

describe("ExportMenu", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("downloads PNG from the canvas", async () => {
    const blob = new Blob(["png"], { type: "image/png" });
    const toBlob = jest.fn((cb: BlobCallback) => {
      cb(blob);
    });
    const canvasRef = createRef<HTMLCanvasElement | null>();
    canvasRef.current = {
      toBlob,
    } as unknown as HTMLCanvasElement;

    const createObjectURL = jest.fn(() => "blob:png");
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      writable: true,
      value: createObjectURL,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      writable: true,
      value: jest.fn(),
    });
    const clickSpy = jest
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    render(
      <ExportMenu
        canvasRef={canvasRef}
        artData={artData}
        composition={composition}
        algorithm="circles"
        seed={99}
        width={100}
        height={80}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Download PNG/i }));

    await waitFor(() => {
      expect(toBlob).toHaveBeenCalled();
      expect(clickSpy).toHaveBeenCalled();
    });
  });

  it("does nothing for PNG when canvas is missing", async () => {
    const canvasRef = createRef<HTMLCanvasElement | null>();
    const clickSpy = jest
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    render(
      <ExportMenu
        canvasRef={canvasRef}
        artData={artData}
        composition={composition}
        algorithm="circles"
        seed={1}
        width={100}
        height={80}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Download PNG/i }));
    await waitFor(() => {
      expect(clickSpy).not.toHaveBeenCalled();
    });
  });

  it("downloads SVG via downloadTextFile", async () => {
    const canvasRef = createRef<HTMLCanvasElement | null>();
    const createObjectURL = jest.fn(() => "blob:svg");
    const revokeObjectURL = jest.fn();
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      writable: true,
      value: createObjectURL,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      writable: true,
      value: revokeObjectURL,
    });
    const clickSpy = jest
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    render(
      <ExportMenu
        canvasRef={canvasRef}
        artData={artData}
        composition={composition}
        algorithm="circles"
        seed={7}
        width={100}
        height={80}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Download SVG/i }));

    await waitFor(() => {
      expect(createObjectURL).toHaveBeenCalled();
      expect(clickSpy).toHaveBeenCalled();
    });
  });

  it("disables SVG when there is no art", () => {
    const canvasRef = createRef<HTMLCanvasElement | null>();
    render(
      <ExportMenu
        canvasRef={canvasRef}
        artData={[]}
        composition={null}
        algorithm="circles"
        seed={null}
        width={100}
        height={80}
      />,
    );

    expect(screen.getByRole("button", { name: /Download SVG/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Download PSD/i })).toBeDisabled();
  });

  it("downloads PSD from the composition", async () => {
    const { compositionToPsdBlob } = jest.requireMock(
      "../../../../lib/exportPsd",
    ) as {
      compositionToPsdBlob: jest.Mock;
    };
    const canvasRef = createRef<HTMLCanvasElement | null>();
    const createObjectURL = jest.fn(() => "blob:psd");
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      writable: true,
      value: createObjectURL,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      writable: true,
      value: jest.fn(),
    });
    const clickSpy = jest
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    render(
      <ExportMenu
        canvasRef={canvasRef}
        artData={artData}
        composition={composition}
        algorithm="circles"
        seed={42}
        width={100}
        height={80}
        backgroundColor="#333333"
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Download PSD/i }));

    await waitFor(() => {
      expect(compositionToPsdBlob).toHaveBeenCalled();
      expect(clickSpy).toHaveBeenCalled();
    });
  });
});
