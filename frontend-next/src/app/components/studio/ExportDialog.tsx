"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { RefObject } from "react";
import {
  algorithmGroupLabel,
  defaultExportSettings,
  EXPORT_FORMATS,
  formatDescription,
  formatLabel,
  type ExportFormat,
  type ExportSettings,
} from "@/lib/exportSettings";
import {
  evaluatePsdExportBudget,
  formatByteSize,
} from "@/lib/psdExportBudget";
import { runExport } from "@/lib/runExport";
import type {
  Algorithm,
  ArtElement,
  GeneratedComposition,
} from "@/types/art";

interface ExportDialogProps {
  open: boolean;
  onClose: () => void;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  artData: ArtElement[];
  composition: GeneratedComposition | null;
  algorithm: Algorithm;
  seed: number | null;
  width: number;
  height: number;
  backgroundColor: string | null;
}

function countExportLayers(
  composition: GeneratedComposition | null,
  settings: ExportSettings,
  backgroundColor: string | null,
): number {
  if (!composition) return 0;
  const artLayers = settings.exportHiddenLayers
    ? composition.layers.length
    : composition.layers.filter((layer) => layer.visible !== false).length;
  const includeBackground =
    settings.format === "psd" &&
    settings.includeBackgroundAsSeparateLayer &&
    !settings.preserveTransparentBackground &&
    backgroundColor !== null;
  return artLayers + (includeBackground ? 1 : 0);
}

export default function ExportDialog({
  open,
  onClose,
  canvasRef,
  artData,
  composition,
  algorithm,
  seed,
  width,
  height,
  backgroundColor,
}: ExportDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const exportingRef = useRef(false);
  const titleId = useId();
  const [settings, setSettings] = useState<ExportSettings>(() =>
    defaultExportSettings(backgroundColor),
  );
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      setSettings(defaultExportSettings(backgroundColor));
      setError(null);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, backgroundColor]);

  const updateSetting = <K extends keyof ExportSettings>(
    key: K,
    value: ExportSettings[K],
  ) => {
    setSettings((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "preserveTransparentBackground" && value === true) {
        next.includeBackgroundAsSeparateLayer = false;
      }
      if (
        key === "preserveTransparentBackground" &&
        value === false &&
        backgroundColor !== null
      ) {
        next.includeBackgroundAsSeparateLayer = true;
      }
      return next;
    });
  };

  const handleClose = () => {
    if (exporting) return;
    onClose();
  };

  const handleExport = async () => {
    // Ref lock: React state alone can miss a double-click before re-render.
    if (exportingRef.current || exporting) return;
    exportingRef.current = true;
    setError(null);
    setExporting(true);
    try {
      await runExport({
        settings,
        canvasRef,
        artData,
        composition,
        algorithm,
        seed,
        width,
        height,
        studioBackgroundColor: backgroundColor,
      });
      onClose();
    } catch (err) {
      console.error("Export failed:", err);
      setError(err instanceof Error ? err.message : "Export failed");
    } finally {
      exportingRef.current = false;
      setExporting(false);
    }
  };

  const isPsd = settings.format === "psd";
  const layerCount = countExportLayers(composition, settings, backgroundColor);
  const psdBudget = evaluatePsdExportBudget(width, height, layerCount);
  const canExportPsd = Boolean(composition && composition.layers.length > 0);
  const exportDisabled =
    exporting ||
    (settings.format !== "psd" && artData.length === 0) ||
    (isPsd && !canExportPsd) ||
    (isPsd && !psdBudget.allowed);

  const exportLabel = exporting
    ? `Exporting ${formatLabel(settings.format)}…`
    : `Export ${formatLabel(settings.format)}`;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 m-auto w-[min(100%-1.5rem,28rem)] rounded-lg border border-neutral-300 bg-white p-0 text-[#363636] shadow-lg open:flex open:flex-col dark:border-night-border dark:bg-night-surface dark:text-night-strong backdrop:bg-black/45"
      onClose={handleClose}
      onCancel={(event) => {
        if (exporting) {
          event.preventDefault();
          return;
        }
        handleClose();
      }}
    >
      <div className="border-b border-neutral-200 px-5 py-4 dark:border-night-border">
        <p className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-neutral-500 dark:text-night-text">
          Pixel Bloom · Export settings
        </p>
        <h2 id={titleId} className="mt-1 text-lg font-semibold text-bloom-dark dark:text-night-strong">
          Export artwork
        </h2>
      </div>

      <div className="flex flex-col gap-5 px-5 py-4">
        <fieldset className="min-w-0">
          <legend className="mb-2 text-sm font-semibold text-bloom-dark dark:text-night-strong">
            Format
          </legend>
          <div className="flex flex-col gap-2" role="radiogroup" aria-label="Export format">
            {EXPORT_FORMATS.map((format) => {
              const selected = settings.format === format;
              return (
                <label
                  key={format}
                  className={`flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2.5 transition-colors ${
                    selected
                      ? "border-bloom-pink bg-bloom-white dark:bg-night-raised"
                      : "border-neutral-300 hover:border-bloom-pink dark:border-night-border"
                  }`}
                >
                  <input
                    type="radio"
                    name="export-format"
                    value={format}
                    checked={selected}
                    onChange={() => updateSetting("format", format as ExportFormat)}
                    className="mt-1"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">
                      {formatLabel(format)}
                      {format === "psd" ? (
                        <span className="ml-2 text-xs font-normal text-neutral-500 dark:text-night-text">
                          Photoshop Document
                        </span>
                      ) : null}
                    </span>
                    <span className="block text-xs text-neutral-500 dark:text-night-text">
                      {formatDescription(format)}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div>
          <p className="mb-1 text-sm font-semibold text-bloom-dark dark:text-night-strong">
            Layer organization
          </p>
          <p className="text-sm text-neutral-600 dark:text-night-text">
            Group by{" "}
            <span className="font-medium text-[#363636] dark:text-night-strong">
              {algorithmGroupLabel(algorithm)}
            </span>
            <span className="text-neutral-500 dark:text-night-text">
              {" "}
              · algorithm defaults
            </span>
          </p>
        </div>

        <fieldset className="min-w-0">
          <legend className="mb-2 text-sm font-semibold text-bloom-dark dark:text-night-strong">
            Options
          </legend>
          <div className="flex flex-col gap-2.5">
            <label className="flex items-start gap-2.5 text-sm">
              <input
                type="checkbox"
                checked={settings.preserveTransparentBackground}
                onChange={(event) =>
                  updateSetting(
                    "preserveTransparentBackground",
                    event.target.checked,
                  )
                }
                className="mt-0.5"
              />
              <span>
                Preserve transparent background
                <span className="mt-0.5 block text-xs text-neutral-500 dark:text-night-text">
                  Omit the studio fill so exports keep alpha
                </span>
              </span>
            </label>

            <label
              className={`flex items-start gap-2.5 text-sm ${
                isPsd ? "" : "opacity-50"
              }`}
            >
              <input
                type="checkbox"
                checked={settings.includeLayerNames}
                disabled={!isPsd}
                onChange={(event) =>
                  updateSetting("includeLayerNames", event.target.checked)
                }
                className="mt-0.5"
              />
              <span>
                Include layer names
                <span className="mt-0.5 block text-xs text-neutral-500 dark:text-night-text">
                  Keep names like Circle Group 01 in the PSD
                </span>
              </span>
            </label>

            <label
              className={`flex items-start gap-2.5 text-sm ${
                isPsd && !settings.preserveTransparentBackground
                  ? ""
                  : "opacity-50"
              }`}
            >
              <input
                type="checkbox"
                checked={settings.includeBackgroundAsSeparateLayer}
                disabled={
                  !isPsd ||
                  settings.preserveTransparentBackground ||
                  backgroundColor === null
                }
                onChange={(event) =>
                  updateSetting(
                    "includeBackgroundAsSeparateLayer",
                    event.target.checked,
                  )
                }
                className="mt-0.5"
              />
              <span>
                Include background as separate layer
                <span className="mt-0.5 block text-xs text-neutral-500 dark:text-night-text">
                  PSD only · requires a studio fill color
                </span>
              </span>
            </label>

            <label
              className={`flex items-start gap-2.5 text-sm ${
                isPsd ? "" : "opacity-50"
              }`}
            >
              <input
                type="checkbox"
                checked={settings.exportHiddenLayers}
                disabled={!isPsd}
                onChange={(event) =>
                  updateSetting("exportHiddenLayers", event.target.checked)
                }
                className="mt-0.5"
              />
              <span>
                Export hidden layers
                <span className="mt-0.5 block text-xs text-neutral-500 dark:text-night-text">
                  Include invisible layers as hidden PSD layers
                </span>
              </span>
            </label>
          </div>
        </fieldset>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border border-neutral-200 bg-neutral-50 px-3 py-3 text-sm dark:border-night-border dark:bg-night-raised">
          <div>
            <dt className="text-xs uppercase tracking-wide text-neutral-500 dark:text-night-text">
              Dimensions
            </dt>
            <dd className="font-medium">
              {width} × {height}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-neutral-500 dark:text-night-text">
              Layers
            </dt>
            <dd className="font-medium">
              {isPsd ? layerCount : "—"}
            </dd>
          </div>
        </dl>

        {isPsd ? (
          <p className="text-xs leading-relaxed text-neutral-600 dark:text-night-text">
            Procreate Pocket: use{" "}
            <span className="font-medium text-[#363636] dark:text-night-strong">
              Gallery → Import
            </span>{" "}
            so layers stay editable. Inserting a PSD into an open canvas flattens
            it.
          </p>
        ) : null}

        {isPsd && psdBudget.warn ? (
          <p
            role="status"
            className={`text-sm ${
              psdBudget.allowed
                ? "text-neutral-700 dark:text-night-text"
                : "text-bloom dark:text-bloom-pink"
            }`}
          >
            {psdBudget.allowed
              ? `Large PSD (~${formatByteSize(psdBudget.estimatedBytes)} of layer canvases). Export may use a lot of memory on this device.`
              : `PSD export is too large (~${formatByteSize(psdBudget.estimatedBytes)}). Reduce canvas size or layer count, or export PNG/SVG.`}
          </p>
        ) : null}

        {error && (
          <p role="alert" className="text-sm text-bloom dark:text-bloom-pink">
            {error}
          </p>
        )}
      </div>

      <div className="flex flex-wrap justify-end gap-2 border-t border-neutral-200 px-5 py-4 dark:border-night-border">
        <button
          type="button"
          onClick={handleClose}
          disabled={exporting}
          className="rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm hover:border-bloom-pink disabled:cursor-not-allowed disabled:opacity-50 dark:border-night-border dark:bg-night-raised dark:text-night-strong"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            void handleExport();
          }}
          disabled={exportDisabled}
          className="rounded-md border border-bloom-pink bg-bloom-pink px-3 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {exportLabel}
        </button>
      </div>
    </dialog>
  );
}
