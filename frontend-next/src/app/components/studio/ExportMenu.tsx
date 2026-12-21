"use client";

import { useState, type RefObject } from "react";
import { artToSvg } from "@/lib/exportSvg";
import { compositionToPsdBlob } from "@/lib/exportPsd";
import {
  buildArtFilename,
  downloadBlob,
  downloadCanvasPng,
  downloadTextFile,
} from "@/lib/download";
import type {
  Algorithm,
  ArtElement,
  GeneratedComposition,
} from "@/types/art";

interface ExportMenuProps {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  artData: ArtElement[];
  composition: GeneratedComposition | null;
  algorithm: Algorithm;
  seed: number | null;
  width: number;
  height: number;
  /** Solid SVG/PSD fill; `null` omits the background. */
  backgroundColor?: string | null;
  disabled?: boolean;
}

export default function ExportMenu({
  canvasRef,
  artData,
  composition,
  algorithm,
  seed,
  width,
  height,
  backgroundColor = null,
  disabled = false,
}: ExportMenuProps) {
  const [psdExporting, setPsdExporting] = useState(false);
  const [psdError, setPsdError] = useState<string | null>(null);

  const downloadPng = () => {
    if (!canvasRef.current) return;
    void downloadCanvasPng(
      canvasRef.current,
      buildArtFilename(algorithm, seed, "png"),
    );
  };

  const downloadSvg = () => {
    const svg = artToSvg(artData, width, height, backgroundColor);
    void downloadTextFile(
      svg,
      buildArtFilename(algorithm, seed, "svg"),
      "image/svg+xml",
    );
  };

  const downloadPsd = async () => {
    if (!composition || psdExporting) return;
    setPsdError(null);
    setPsdExporting(true);
    try {
      const blob = compositionToPsdBlob(
        {
          ...composition,
          width,
          height,
          backgroundColor,
        },
        {
          backgroundColor,
          includeBackgroundLayer: backgroundColor !== null,
        },
      );
      await downloadBlob(blob, buildArtFilename(algorithm, seed, "psd"));
    } catch (error) {
      console.error("PSD export failed:", error);
      setPsdError(
        error instanceof Error ? error.message : "Failed to export PSD",
      );
    } finally {
      setPsdExporting(false);
    }
  };

  const psdDisabled =
    disabled || psdExporting || !composition || composition.layers.length === 0;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={downloadPng}
          disabled={disabled}
          className="rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-[#363636] hover:border-bloom-pink disabled:cursor-not-allowed disabled:opacity-50 dark:border-night-border dark:bg-night-surface dark:text-night-strong"
        >
          Download PNG
        </button>
        <button
          type="button"
          onClick={downloadSvg}
          disabled={disabled || artData.length === 0}
          className="rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-[#363636] hover:border-bloom-pink disabled:cursor-not-allowed disabled:opacity-50 dark:border-night-border dark:bg-night-surface dark:text-night-strong"
        >
          Download SVG
        </button>
        <button
          type="button"
          onClick={() => {
            void downloadPsd();
          }}
          disabled={psdDisabled}
          title="Layered Photoshop document for Procreate Pocket (Gallery Import)"
          className="rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-[#363636] hover:border-bloom-pink disabled:cursor-not-allowed disabled:opacity-50 dark:border-night-border dark:bg-night-surface dark:text-night-strong"
        >
          {psdExporting ? "Exporting PSD…" : "Download PSD"}
        </button>
      </div>
      {psdError && (
        <p role="alert" className="text-xs text-bloom dark:text-bloom-pink">
          {psdError}
        </p>
      )}
    </div>
  );
}
