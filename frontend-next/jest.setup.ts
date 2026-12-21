import '@testing-library/jest-dom'

process.env.NEXT_PUBLIC_API_URL = 'http://localhost:8000'

// jsdom does not implement <dialog> modal methods.
if (typeof HTMLDialogElement !== "undefined") {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
}

global.fetch = jest.fn(() =>
  Promise.resolve({
    ok: true,
    json: () => Promise.resolve([]),
  } as Response)
);

// jsdom doesn't implement canvas; stub the 2D API the app and ag-psd call.
function createMockContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  return {
    canvas,
    clearRect: jest.fn(),
    fillRect: jest.fn(),
    save: jest.fn(),
    restore: jest.fn(),
    beginPath: jest.fn(),
    arc: jest.fn(),
    fill: jest.fn(),
    stroke: jest.fn(),
    moveTo: jest.fn(),
    lineTo: jest.fn(),
    closePath: jest.fn(),
    drawImage: jest.fn(),
    getImageData: jest.fn((sx: number, sy: number, sw: number, sh: number) => ({
      data: new Uint8ClampedArray(Math.max(0, sw) * Math.max(0, sh) * 4),
      width: Math.max(0, sw),
      height: Math.max(0, sh),
      colorSpace: "srgb",
    })),
    putImageData: jest.fn(),
    createImageData: jest.fn((sw: number, sh?: number) => {
      const width = typeof sw === "number" ? sw : 0;
      const height = typeof sh === "number" ? sh : width;
      return {
        data: new Uint8ClampedArray(width * height * 4),
        width,
        height,
        colorSpace: "srgb",
      };
    }),
    globalAlpha: 1,
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
  } as unknown as CanvasRenderingContext2D;
}

HTMLCanvasElement.prototype.getContext = jest.fn(function (
  this: HTMLCanvasElement,
  contextId: string,
) {
  if (contextId !== "2d") return null;
  return createMockContext(this);
}) as unknown as HTMLCanvasElement["getContext"];
