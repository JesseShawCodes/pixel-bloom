"use client";

import { useState, type RefObject } from "react";
import ExportDialog from "./ExportDialog";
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
  /** Studio fill; dialog can preserve transparency or include it in PSD. */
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
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => setDialogOpen(true)}
        disabled={disabled}
        className="rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-[#363636] hover:border-bloom-pink disabled:cursor-not-allowed disabled:opacity-50 dark:border-night-border dark:bg-night-surface dark:text-night-strong"
      >
        Export artwork…
      </button>
      <ExportDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        canvasRef={canvasRef}
        artData={artData}
        composition={composition}
        algorithm={algorithm}
        seed={seed}
        width={width}
        height={height}
        backgroundColor={backgroundColor}
      />
    </div>
  );
}
