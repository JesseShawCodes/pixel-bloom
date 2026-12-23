import { createRef } from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import ExportDialog from "../ExportDialog";
import type { ArtElement, GeneratedComposition } from "@/types/art";

const artData: ArtElement[] = [
  { type: "circle", x: 1, y: 2, radius: 3, color: "#ff507c", opacity: 1 },
];

const composition: GeneratedComposition = {
  width: 1200,
  height: 800,
  backgroundColor: "#333333",
  layers: [
    {
      id: "circle-group-01",
      name: "Circle Group 01",
      visible: true,
      opacity: 1,
      elements: artData,
    },
    {
      id: "circle-group-02",
      name: "Circle Group 02",
      visible: false,
      opacity: 1,
      elements: artData,
    },
  ],
};

jest.mock("../../../../lib/runExport", () => ({
  runExport: jest.fn(() => Promise.resolve()),
}));

describe("ExportDialog", () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it("shows composition dimensions and layer count for PSD", () => {
    const canvasRef = createRef<HTMLCanvasElement | null>();
    render(
      <ExportDialog
        open
        onClose={jest.fn()}
        canvasRef={canvasRef}
        artData={artData}
        composition={composition}
        algorithm="circles"
        seed={1}
        width={1200}
        height={800}
        backgroundColor="#333333"
      />,
    );

    expect(screen.getByText("1200 × 800")).toBeInTheDocument();
    // Background + one visible art layer (hidden excluded by default)
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByText(/Group by/i)).toBeInTheDocument();
    expect(screen.getByText("Circles")).toBeInTheDocument();
    expect(screen.getByText(/Gallery → Import/i)).toBeInTheDocument();
  });

  it("disables background-as-layer when preserving transparency", () => {
    const canvasRef = createRef<HTMLCanvasElement | null>();
    render(
      <ExportDialog
        open
        onClose={jest.fn()}
        canvasRef={canvasRef}
        artData={artData}
        composition={composition}
        algorithm="circles"
        seed={1}
        width={100}
        height={80}
        backgroundColor="#333333"
      />,
    );

    const preserve = screen.getByRole("checkbox", {
      name: /Preserve transparent background/i,
    });
    const includeBackground = screen.getByRole("checkbox", {
      name: /Include background as separate layer/i,
    });

    fireEvent.click(preserve);
    expect(preserve).toBeChecked();
    expect(includeBackground).toBeDisabled();
  });

  it("switches format to PNG and exports", async () => {
    const { runExport } = jest.requireMock("../../../../lib/runExport") as {
      runExport: jest.Mock;
    };
    const onClose = jest.fn();
    const canvasRef = createRef<HTMLCanvasElement | null>();

    render(
      <ExportDialog
        open
        onClose={onClose}
        canvasRef={canvasRef}
        artData={artData}
        composition={composition}
        algorithm="circles"
        seed={9}
        width={100}
        height={80}
        backgroundColor={null}
      />,
    );

    fireEvent.click(screen.getByRole("radio", { name: /PNG/i }));
    fireEvent.click(screen.getByRole("button", { name: /Export PNG/i }));

    await waitFor(() => {
      expect(runExport).toHaveBeenCalledWith(
        expect.objectContaining({
          settings: expect.objectContaining({ format: "png" }),
        }),
      );
      expect(onClose).toHaveBeenCalled();
    });
  });

  it("ignores a second export click while the first is in flight", async () => {
    const { runExport } = jest.requireMock("../../../../lib/runExport") as {
      runExport: jest.Mock;
    };
    let resolveExport: (() => void) | undefined;
    runExport.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveExport = resolve;
        }),
    );

    const onClose = jest.fn();
    const canvasRef = createRef<HTMLCanvasElement | null>();

    render(
      <ExportDialog
        open
        onClose={onClose}
        canvasRef={canvasRef}
        artData={artData}
        composition={composition}
        algorithm="circles"
        seed={9}
        width={100}
        height={80}
        backgroundColor={null}
      />,
    );

    fireEvent.click(screen.getByRole("radio", { name: /PNG/i }));
    const exportButton = screen.getByRole("button", { name: /Export PNG/i });
    fireEvent.click(exportButton);
    fireEvent.click(exportButton);

    expect(runExport).toHaveBeenCalledTimes(1);

    resolveExport?.();
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });
});
