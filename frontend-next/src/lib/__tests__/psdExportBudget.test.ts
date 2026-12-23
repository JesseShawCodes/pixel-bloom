import {
  assertPsdExportBudget,
  estimatePsdRasterBytes,
  evaluatePsdExportBudget,
  formatByteSize,
  PSD_EXPORT_MAX_BYTES,
  PSD_EXPORT_WARN_BYTES,
} from "../psdExportBudget";

describe("psdExportBudget", () => {
  it("estimates RGBA bytes per layer canvas", () => {
    expect(estimatePsdRasterBytes(100, 50, 3)).toBe(100 * 50 * 4 * 3);
  });

  it("formats byte sizes for UI copy", () => {
    expect(formatByteSize(512)).toBe("512 B");
    expect(formatByteSize(2048)).toBe("2.0 KB");
    expect(formatByteSize(5 * 1024 * 1024)).toBe("5.0 MB");
  });

  it("flags warn and allowed thresholds", () => {
    const small = evaluatePsdExportBudget(100, 100, 2);
    expect(small.warn).toBe(false);
    expect(small.allowed).toBe(true);

    const warnLayers = Math.ceil(PSD_EXPORT_WARN_BYTES / (1000 * 1000 * 4));
    const warned = evaluatePsdExportBudget(1000, 1000, warnLayers);
    expect(warned.warn).toBe(true);
    expect(warned.allowed).toBe(true);

    const maxLayers = Math.ceil(PSD_EXPORT_MAX_BYTES / (1000 * 1000 * 4)) + 1;
    const blocked = evaluatePsdExportBudget(1000, 1000, maxLayers);
    expect(blocked.allowed).toBe(false);
  });

  it("assertPsdExportBudget throws when over the hard cap", () => {
    const maxLayers = Math.ceil(PSD_EXPORT_MAX_BYTES / (1000 * 1000 * 4)) + 1;
    expect(() => assertPsdExportBudget(1000, 1000, maxLayers)).toThrow(
      /too large/i,
    );
    expect(() => assertPsdExportBudget(100, 100, 2)).not.toThrow();
  });
});
