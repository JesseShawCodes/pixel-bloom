"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useCanvas } from "./CanvasContext";
import ControlPanel from "./components/studio/ControlPanel";
import GalleryPanel from "./components/studio/GalleryPanel";
import ResponsiveCanvas from "./components/studio/ResponsiveCanvas";
import { useGallery } from "./hooks/useGallery";
import { useGenerateArt } from "./hooks/useGenerateArt";
import {
  arrangeLimitMessage,
  canArrangeComposition,
  isArrangeAlgorithm,
} from "@/lib/elementInteraction";
import {
  captureThumbnail,
  customLayoutForGallery,
  type GalleryItem,
} from "@/lib/gallery";
import { DEFAULT_BACKGROUND_COLOR } from "@/lib/composition";
import type { GenerationEngine } from "@/lib/generationEngine";
import { colorsForPalette, type PaletteId } from "@/lib/palettes";
import type { Algorithm } from "@/types/art";

const INITIAL_WIDTH = 800;
const INITIAL_HEIGHT = 600;
const INITIAL_NUM_ELEMENTS = 50;
const INITIAL_ALGORITHM: Algorithm = "circles";
const INITIAL_ENGINE: GenerationEngine = "local";
/** Matches backend / local generator default for flow_field `scale`. */
const INITIAL_FLOW_FIELD_SCALE = 0.012;
/** Transparent by default so PNG export stays alpha-capable until the user picks a fill. */
const INITIAL_BACKGROUND_COLOR: string | null = null;

export default function Home() {
  const { canvasRef, exportMetaRef } = useCanvas();
  const [algorithm, setAlgorithm] = useState<Algorithm>(INITIAL_ALGORITHM);
  const [engine, setEngine] = useState<GenerationEngine>(INITIAL_ENGINE);
  const [width, setWidth] = useState(INITIAL_WIDTH);
  const [height, setHeight] = useState(INITIAL_HEIGHT);
  const [numElements, setNumElements] = useState(INITIAL_NUM_ELEMENTS);
  const [flowFieldScale, setFlowFieldScale] = useState(INITIAL_FLOW_FIELD_SCALE);
  const [seedInput, setSeedInput] = useState("");
  const [paletteId, setPaletteId] = useState<PaletteId>("bloom");
  const [customColors, setCustomColors] = useState<string[]>([]);
  const [backgroundColor, setBackgroundColor] = useState<string | null>(
    INITIAL_BACKGROUND_COLOR,
  );
  const [customBackgroundColor, setCustomBackgroundColor] = useState(
    DEFAULT_BACKGROUND_COLOR,
  );
  const [enoMode, setEnoMode] = useState(false);
  const [arrangeMode, setArrangeMode] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const { items, saveItem, deleteItem } = useGallery();

  const parsedSeed = useMemo(() => {
    if (seedInput.trim() === "") return null;
    const value = Number(seedInput);
    return Number.isInteger(value) && value >= 0 ? value : null;
  }, [seedInput]);

  const colors = useMemo(
    () => colorsForPalette(paletteId, customColors),
    [paletteId, customColors],
  );

  const algorithmParams = useMemo(() => {
    if (algorithm !== "flow_field") return undefined;
    return { scale: flowFieldScale };
  }, [algorithm, flowFieldScale]);

  const {
    artData,
    composition,
    loading,
    error,
    lastSeed,
    layoutLocked,
    generate,
    regenerate,
    resetLayout,
    applyCustomLayout,
    updateArtData,
    clearLayoutLock,
  } = useGenerateArt({
      algorithm,
      width,
      height,
      numElements,
      seed: parsedSeed,
      colors,
      algorithmParams,
      engine,
    });

  const showArrangeSection = isArrangeAlgorithm(algorithm);
  const canArrange = useMemo(
    () =>
      canArrangeComposition(algorithm, {
        elementCount: artData.length,
        numElements,
      }),
    [algorithm, artData.length, numElements],
  );
  const arrangeLimitHint = useMemo(
    () =>
      arrangeLimitMessage(algorithm, {
        elementCount: artData.length,
        numElements,
      }),
    [algorithm, artData.length, numElements],
  );

  useEffect(() => {
    exportMetaRef.current = {
      algorithm,
      seed: lastSeed,
    };
  }, [algorithm, lastSeed, exportMetaRef]);

  const activeArrangeMode = arrangeMode && canArrange;

  const handleRegenerate = () => {
    setSeedInput("");
    regenerate();
  };

  const handleSaveToGallery = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || lastSeed === null || loading) return;

    saveItem({
      algorithm,
      width,
      height,
      numElements,
      seed: lastSeed,
      paletteId,
      customColors,
      engine,
      thumbnail: captureThumbnail(canvas),
      customLayout: customLayoutForGallery(algorithm, artData, numElements),
    });
    setSaveMessage("Saved to gallery");
  }, [
    algorithm,
    canvasRef,
    customColors,
    engine,
    height,
    lastSeed,
    loading,
    numElements,
    paletteId,
    artData,
    saveItem,
    width,
  ]);

  useEffect(() => {
    if (!saveMessage) return;
    const timer = window.setTimeout(() => setSaveMessage(null), 2000);
    return () => window.clearTimeout(timer);
  }, [saveMessage]);

  const handleLoadFromGallery = useCallback(
    (item: GalleryItem) => {
      const hasLayout =
        item.customLayout &&
        item.customLayout.length > 0 &&
        isArrangeAlgorithm(item.algorithm);

      if (hasLayout && item.customLayout) {
        applyCustomLayout(item.customLayout, item.seed);
      } else {
        clearLayoutLock();
      }

      setAlgorithm(item.algorithm);
      setWidth(item.width);
      setHeight(item.height);
      setNumElements(item.numElements);
      setSeedInput(String(item.seed));
      setPaletteId(item.paletteId);
      setCustomColors(item.customColors);
      setEngine(item.engine);
      setArrangeMode(Boolean(hasLayout));
    },
    [applyCustomLayout, clearLayoutLock],
  );

  return (
    <div className="mx-auto w-full max-w-7xl px-4">
      <div className="py-6">
        <p className="mb-6 max-w-xl text-sm text-neutral-600 dark:text-night-text">
          Tweak parameters live, lock a seed to refine a composition, then open
          Export artwork for PNG, SVG, or layered PSD (Procreate). Local mode
          keeps the UI snappy via a Web Worker; Server mode uses the Python
          backend.
        </p>

        <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
          <div className="min-w-0 flex-1">
            <ResponsiveCanvas
              canvasRef={canvasRef}
              artData={artData}
              width={width}
              height={height}
              backgroundColor={backgroundColor}
              enoMode={enoMode}
              arrangeMode={activeArrangeMode}
              onArtDataChange={canArrange ? updateArtData : undefined}
            />
            {loading && (
              <p className="mt-2 text-xs text-neutral-500 dark:text-night-text">
                Generating…
              </p>
            )}
            {saveMessage && (
              <p
                role="status"
                className="mt-2 text-xs text-bloom dark:text-bloom-pink"
              >
                {saveMessage}
              </p>
            )}
          </div>

          <ControlPanel
            algorithm={algorithm}
            onAlgorithmChange={setAlgorithm}
            engine={engine}
            onEngineChange={setEngine}
            width={width}
            onWidthChange={setWidth}
            height={height}
            onHeightChange={setHeight}
            numElements={numElements}
            onNumElementsChange={setNumElements}
            flowFieldScale={flowFieldScale}
            onFlowFieldScaleChange={setFlowFieldScale}
            seedInput={seedInput}
            onSeedInputChange={setSeedInput}
            lastSeed={lastSeed}
            onReuseSeed={() => {
              if (lastSeed !== null) setSeedInput(String(lastSeed));
            }}
            onClearSeed={() => setSeedInput("")}
            paletteId={paletteId}
            onPaletteIdChange={setPaletteId}
            customColors={customColors}
            onCustomColorsChange={setCustomColors}
            backgroundColor={backgroundColor}
            onBackgroundColorChange={setBackgroundColor}
            customBackgroundColor={customBackgroundColor}
            onCustomBackgroundColorChange={setCustomBackgroundColor}
            enoMode={enoMode}
            onEnoModeChange={setEnoMode}
            arrangeMode={activeArrangeMode}
            onArrangeModeChange={setArrangeMode}
            showArrangeSection={showArrangeSection}
            canArrange={canArrange}
            arrangeLimitHint={arrangeLimitHint}
            layoutLocked={layoutLocked}
            loading={loading}
            error={error}
            onGenerate={generate}
            onRegenerate={handleRegenerate}
            onResetLayout={resetLayout}
            canvasRef={canvasRef}
            artData={artData}
            composition={composition}
          />
        </div>

        <GalleryPanel
          items={items}
          onSave={handleSaveToGallery}
          onLoad={handleLoadFromGallery}
          onDelete={deleteItem}
          canSave={!loading && lastSeed !== null && artData.length > 0}
        />
      </div>
    </div>
  );
}
