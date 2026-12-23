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

jest.mock("../../../../lib/runExport", () => ({
  runExport: jest.fn(() => Promise.resolve()),
}));

describe("ExportMenu", () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it("opens the export dialog", () => {
    const canvasRef = createRef<HTMLCanvasElement | null>();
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

    fireEvent.click(screen.getByRole("button", { name: /Export artwork/i }));
    expect(
      screen.getByRole("heading", { name: /Export artwork/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Pixel Bloom · Export settings/i)).toBeInTheDocument();
  });

  it("exports PSD from the dialog with selected format", async () => {
    const { runExport } = jest.requireMock("../../../../lib/runExport") as {
      runExport: jest.Mock;
    };
    const canvasRef = createRef<HTMLCanvasElement | null>();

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

    fireEvent.click(screen.getByRole("button", { name: /Export artwork/i }));
    fireEvent.click(screen.getByRole("button", { name: /Export PSD/i }));

    await waitFor(() => {
      expect(runExport).toHaveBeenCalledWith(
        expect.objectContaining({
          settings: expect.objectContaining({ format: "psd" }),
          algorithm: "circles",
          seed: 42,
        }),
      );
    });
  });

  it("disables the trigger while loading", () => {
    const canvasRef = createRef<HTMLCanvasElement | null>();
    render(
      <ExportMenu
        canvasRef={canvasRef}
        artData={artData}
        composition={composition}
        algorithm="circles"
        seed={1}
        width={100}
        height={80}
        disabled
      />,
    );

    expect(
      screen.getByRole("button", { name: /Export artwork/i }),
    ).toBeDisabled();
  });
});
