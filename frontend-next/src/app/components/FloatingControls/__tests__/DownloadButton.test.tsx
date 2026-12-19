import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import DownloadButton from "../DownloadButton";
import { useCanvas } from "../../../CanvasContext";

jest.mock("../../../CanvasContext");

describe("DownloadButton", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("renders the download button", () => {
    jest.mocked(useCanvas).mockReturnValue({
      canvasRef: { current: null },
      exportMetaRef: { current: null },
    });
    render(<DownloadButton />);
    const downloadButton = screen.getByTestId("download-button");
    expect(downloadButton).toBeInTheDocument();
  });

  it("triggers download on click with art filename", async () => {
    const blob = new Blob(["png"], { type: "image/png" });
    const mockToBlob = jest.fn((cb: BlobCallback) => {
      cb(blob);
    });
    const mockCanvasRef = {
      current: { toBlob: mockToBlob } as unknown as HTMLCanvasElement,
    };
    jest.mocked(useCanvas).mockReturnValue({
      canvasRef: mockCanvasRef,
      exportMetaRef: { current: { algorithm: "circles", seed: 42 } },
    });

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
    const createElementSpy = jest.spyOn(document, "createElement");
    const clickSpy = jest
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    render(<DownloadButton />);

    const downloadButton = screen.getByTestId("download-button");
    fireEvent.click(downloadButton);

    await waitFor(() => {
      expect(mockToBlob).toHaveBeenCalled();
      expect(clickSpy).toHaveBeenCalled();
    });

    const anchor = createElementSpy.mock.results.find(
      (result) => result.value instanceof HTMLAnchorElement,
    )?.value as HTMLAnchorElement | undefined;
    expect(anchor?.download).toBe("pixelbloom-circles-42.png");
  });
});
