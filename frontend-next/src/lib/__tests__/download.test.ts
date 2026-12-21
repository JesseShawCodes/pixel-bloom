import {
  buildArtFilename,
  downloadBlob,
  downloadCanvasPng,
  downloadTextFile,
  isAppleTouchDevice,
  triggerDownload,
} from "../download";

describe("buildArtFilename", () => {
  it("includes algorithm and seed", () => {
    expect(buildArtFilename("circles", 48291, "png")).toBe(
      "pixelbloom-circles-48291.png",
    );
  });

  it("uses random when seed is missing", () => {
    expect(buildArtFilename("flow_field", null, "svg")).toBe(
      "pixelbloom-flow_field-random.svg",
    );
  });

  it("supports psd extension", () => {
    expect(buildArtFilename("geometric", 12, "psd")).toBe(
      "pixelbloom-geometric-12.psd",
    );
  });

  it("uses random when seed is non-finite", () => {
    expect(buildArtFilename("particles", Number.NaN, "png")).toBe(
      "pixelbloom-particles-random.png",
    );
  });
});

describe("triggerDownload", () => {
  it("creates an anchor, appends it, and clicks it", () => {
    const clickSpy = jest
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    const appendSpy = jest.spyOn(document.body, "appendChild");
    const createSpy = jest.spyOn(document, "createElement");

    triggerDownload("data:text/plain,hi", "note.txt");

    const anchor = createSpy.mock.results.find(
      (result) => result.value instanceof HTMLAnchorElement,
    )?.value as HTMLAnchorElement | undefined;
    expect(anchor?.download).toBe("note.txt");
    expect(anchor?.href).toContain("data:text/plain");
    expect(appendSpy).toHaveBeenCalled();
    expect(clickSpy).toHaveBeenCalled();

    createSpy.mockRestore();
    appendSpy.mockRestore();
    clickSpy.mockRestore();
  });
});

function stubDesktopNavigator(): void {
  Object.defineProperty(navigator, "userAgent", {
    configurable: true,
    value: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
  });
  Object.defineProperty(navigator, "platform", {
    configurable: true,
    value: "MacIntel",
  });
  Object.defineProperty(navigator, "maxTouchPoints", {
    configurable: true,
    value: 0,
  });
  Object.defineProperty(navigator, "share", {
    configurable: true,
    value: undefined,
  });
  Object.defineProperty(navigator, "canShare", {
    configurable: true,
    value: undefined,
  });
}

describe("downloadBlob", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    stubDesktopNavigator();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("downloads via object URL and revokes after a delay", async () => {
    const createObjectURL = jest.fn(() => "blob:mock-url");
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

    await downloadBlob(new Blob(["hi"], { type: "text/plain" }), "note.txt");

    expect(createObjectURL).toHaveBeenCalled();
    expect(clickSpy).toHaveBeenCalled();
    expect(revokeObjectURL).not.toHaveBeenCalled();

    jest.advanceTimersByTime(2_000);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:mock-url");
  });

  it("uses the share sheet on Apple touch devices when available", async () => {
    Object.defineProperty(navigator, "userAgent", {
      configurable: true,
      value: "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)",
    });
    Object.defineProperty(navigator, "platform", {
      configurable: true,
      value: "iPad",
    });
    const share = jest.fn().mockResolvedValue(undefined);
    const canShare = jest.fn().mockReturnValue(true);
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: share,
    });
    Object.defineProperty(navigator, "canShare", {
      configurable: true,
      value: canShare,
    });
    const clickSpy = jest
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    await downloadBlob(
      new Blob(["png"], { type: "image/png" }),
      "art.png",
    );

    expect(share).toHaveBeenCalled();
    expect(clickSpy).not.toHaveBeenCalled();
  });
});

describe("downloadTextFile", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    stubDesktopNavigator();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("downloads a blob URL and revokes it later", async () => {
    const createObjectURL = jest.fn(() => "blob:mock-url");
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

    await downloadTextFile("<svg></svg>", "art.svg", "image/svg+xml");

    expect(createObjectURL).toHaveBeenCalled();
    expect(clickSpy).toHaveBeenCalled();
    expect(revokeObjectURL).not.toHaveBeenCalled();

    jest.advanceTimersByTime(2_000);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:mock-url");
  });
});

describe("downloadCanvasPng", () => {
  beforeEach(() => {
    stubDesktopNavigator();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("exports the canvas via toBlob then downloads", async () => {
    const blob = new Blob(["png"], { type: "image/png" });
    const toBlob = jest.fn((cb: BlobCallback) => {
      cb(blob);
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
    const clickSpy = jest
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    await downloadCanvasPng(
      { toBlob } as unknown as HTMLCanvasElement,
      "pixelbloom-circles-1.png",
    );

    expect(toBlob).toHaveBeenCalledWith(
      expect.any(Function),
      "image/png",
      undefined,
    );
    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(clickSpy).toHaveBeenCalled();
  });
});

describe("isAppleTouchDevice", () => {
  afterEach(() => {
    stubDesktopNavigator();
  });

  it("detects iPad user agents", () => {
    Object.defineProperty(navigator, "userAgent", {
      configurable: true,
      value: "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)",
    });
    expect(isAppleTouchDevice()).toBe(true);
  });
});
