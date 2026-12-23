import type { ArtExportExtension } from "@/lib/download";
import type { Algorithm } from "@/types/art";
import { ALGORITHMS } from "@/types/art";

export type ExportFormat = ArtExportExtension;

export interface ExportSettings {
  format: ExportFormat;
  /** When true, omit solid fill so exports keep alpha. */
  preserveTransparentBackground: boolean;
  /** PSD: keep algorithm layer names instead of generic Layer 01… */
  includeLayerNames: boolean;
  /** PSD: add a solid Background layer when a fill color is available. */
  includeBackgroundAsSeparateLayer: boolean;
  /** PSD: include layers marked hidden (exported as hidden). */
  exportHiddenLayers: boolean;
}

export function defaultExportSettings(
  backgroundColor: string | null,
): ExportSettings {
  return {
    format: "psd",
    preserveTransparentBackground: backgroundColor === null,
    includeLayerNames: true,
    includeBackgroundAsSeparateLayer: backgroundColor !== null,
    exportHiddenLayers: false,
  };
}

/** Effective solid fill for this export, or null for transparency. */
export function resolveExportBackgroundColor(
  studioBackgroundColor: string | null,
  settings: Pick<ExportSettings, "preserveTransparentBackground">,
): string | null {
  if (settings.preserveTransparentBackground) return null;
  return studioBackgroundColor;
}

export function formatLabel(format: ExportFormat): string {
  switch (format) {
    case "png":
      return "PNG";
    case "svg":
      return "SVG";
    case "psd":
      return "PSD";
    default: {
      const _exhaustive: never = format;
      return _exhaustive;
    }
  }
}

export function formatDescription(format: ExportFormat): string {
  switch (format) {
    case "png":
      return "Flat image · good for sharing";
    case "svg":
      return "Vector geometry · scalable";
    case "psd":
      return "Layered artwork for Procreate";
    default: {
      const _exhaustive: never = format;
      return _exhaustive;
    }
  }
}

export function algorithmGroupLabel(algorithm: Algorithm): string {
  return (
    ALGORITHMS.find((entry) => entry.value === algorithm)?.label ?? algorithm
  );
}

export const EXPORT_FORMATS: ExportFormat[] = ["psd", "png", "svg"];
