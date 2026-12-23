/**
 * Rough upper bound for PSD raster scratch memory: one full-size RGBA canvas
 * per exported layer (Background + art layers). ag-psd holds these until write.
 */
export const BYTES_PER_PIXEL = 4;

/** Soft warn in the export dialog (~48 MiB of layer canvases). */
export const PSD_EXPORT_WARN_BYTES = 48 * 1024 * 1024;

/**
 * Hard cap before we refuse to allocate (~192 MiB). Studio UI caps canvas at
 * 1000×1000 today, so this mainly protects future larger exports / many layers.
 */
export const PSD_EXPORT_MAX_BYTES = 192 * 1024 * 1024;

export function estimatePsdRasterBytes(
  width: number,
  height: number,
  layerCount: number,
): number {
  const w = Math.max(0, Math.floor(width));
  const h = Math.max(0, Math.floor(height));
  const layers = Math.max(0, Math.floor(layerCount));
  return w * h * BYTES_PER_PIXEL * layers;
}

export function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export type PsdExportBudget = {
  layerCount: number;
  estimatedBytes: number;
  warn: boolean;
  allowed: boolean;
};

export function evaluatePsdExportBudget(
  width: number,
  height: number,
  layerCount: number,
): PsdExportBudget {
  const estimatedBytes = estimatePsdRasterBytes(width, height, layerCount);
  return {
    layerCount,
    estimatedBytes,
    warn: estimatedBytes >= PSD_EXPORT_WARN_BYTES,
    allowed: estimatedBytes <= PSD_EXPORT_MAX_BYTES,
  };
}

export function assertPsdExportBudget(
  width: number,
  height: number,
  layerCount: number,
): void {
  const budget = evaluatePsdExportBudget(width, height, layerCount);
  if (budget.allowed) return;
  throw new Error(
    `PSD export is too large for this browser (~${formatByteSize(budget.estimatedBytes)} ` +
      `for ${budget.layerCount} layers at ${width}×${height}). ` +
      `Try fewer layers, a smaller canvas, or export PNG/SVG instead.`,
  );
}
