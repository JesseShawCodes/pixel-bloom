"use client";

import { useId, useRef } from "react";
import { DEFAULT_BACKGROUND_COLOR } from "@/lib/composition";

export type BackgroundPreset = "transparent" | "black" | "white" | "custom";

export const BACKGROUND_BLACK = "#000000";
export const BACKGROUND_WHITE = "#ffffff";
export const BACKGROUND_CUSTOM_DEFAULT = DEFAULT_BACKGROUND_COLOR;

const PRESETS: {
  id: Exclude<BackgroundPreset, "custom">;
  label: string;
  value: string | null;
}[] = [
  { id: "black", label: "Black", value: BACKGROUND_BLACK },
  { id: "white", label: "White", value: BACKGROUND_WHITE },
  { id: "transparent", label: "Transparent", value: null },
];

export function backgroundPresetFromColor(
  backgroundColor: string | null,
): BackgroundPreset {
  if (backgroundColor === null) return "transparent";
  const normalized = backgroundColor.toLowerCase();
  if (normalized === BACKGROUND_BLACK) return "black";
  if (normalized === BACKGROUND_WHITE) return "white";
  return "custom";
}

interface BackgroundPickerProps {
  backgroundColor: string | null;
  customBackgroundColor: string;
  onBackgroundColorChange: (color: string | null) => void;
  onCustomBackgroundColorChange: (color: string) => void;
}

export default function BackgroundPicker({
  backgroundColor,
  customBackgroundColor,
  onBackgroundColorChange,
  onCustomBackgroundColorChange,
}: BackgroundPickerProps) {
  const colorInputId = useId();
  const colorInputRef = useRef<HTMLInputElement | null>(null);
  const selected = backgroundPresetFromColor(backgroundColor);

  const selectCustom = () => {
    onBackgroundColorChange(customBackgroundColor);
  };

  const openCustomPicker = () => {
    selectCustom();
    colorInputRef.current?.click();
  };

  return (
    <div className="mb-4">
      <p className="mb-2 font-semibold text-bloom-dark dark:text-night-strong">
        Background
      </p>
      <div
        className="flex flex-wrap gap-2"
        role="listbox"
        aria-label="Background color"
      >
        {PRESETS.map((preset) => {
          const isSelected = selected === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              role="option"
              aria-selected={isSelected}
              onClick={() => onBackgroundColorChange(preset.value)}
              className={`rounded-md border px-2.5 py-1.5 text-left text-sm transition-colors ${
                isSelected
                  ? "border-bloom-pink bg-bloom-white text-bloom-dark dark:bg-night-surface dark:text-night-strong"
                  : "border-neutral-300 bg-white text-[#363636] hover:border-bloom-pink dark:border-night-border dark:bg-night-raised dark:text-night-text"
              }`}
            >
              <span className="block text-xs font-medium">{preset.label}</span>
              <span className="mt-1 flex">
                {preset.id === "transparent" ? (
                  <span
                    className="h-3 w-8 rounded-sm border border-black/10"
                    style={{
                      backgroundImage:
                        "linear-gradient(45deg, #ccc 25%, transparent 25%), linear-gradient(-45deg, #ccc 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ccc 75%), linear-gradient(-45deg, transparent 75%, #ccc 75%)",
                      backgroundSize: "8px 8px",
                      backgroundPosition: "0 0, 0 4px, 4px -4px, -4px 0",
                      backgroundColor: "#fff",
                    }}
                    aria-hidden
                  />
                ) : (
                  <span
                    className="h-3 w-8 rounded-sm border border-black/10"
                    style={{ backgroundColor: preset.value ?? undefined }}
                    aria-hidden
                  />
                )}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          role="option"
          aria-selected={selected === "custom"}
          onClick={openCustomPicker}
          className={`rounded-md border px-2.5 py-1.5 text-left text-sm transition-colors ${
            selected === "custom"
              ? "border-bloom-pink bg-bloom-white text-bloom-dark dark:bg-night-surface dark:text-night-strong"
              : "border-neutral-300 bg-white text-[#363636] hover:border-bloom-pink dark:border-night-border dark:bg-night-raised dark:text-night-text"
          }`}
        >
          <span className="block text-xs font-medium">Custom</span>
          <span className="mt-1 flex items-center gap-1">
            <span
              className="h-3 w-8 rounded-sm border border-black/10"
              style={{ backgroundColor: customBackgroundColor }}
              aria-hidden
            />
          </span>
        </button>
      </div>

      <div className="mt-2 flex items-center gap-2">
        <label
          htmlFor={colorInputId}
          className="text-xs text-neutral-500 dark:text-night-text"
        >
          Pick a color
        </label>
        <input
          ref={colorInputRef}
          id={colorInputId}
          type="color"
          value={customBackgroundColor}
          className="h-8 w-10 cursor-pointer rounded border border-neutral-300 bg-white p-0.5 dark:border-night-border"
          onChange={(event) => {
            const next = event.target.value.toLowerCase();
            onCustomBackgroundColorChange(next);
            onBackgroundColorChange(next);
          }}
          onFocus={selectCustom}
          aria-label="Custom background color"
        />
        {selected === "custom" && (
          <span className="font-mono text-xs text-neutral-500 dark:text-night-text">
            {customBackgroundColor}
          </span>
        )}
      </div>
    </div>
  );
}
