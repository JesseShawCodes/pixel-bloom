"use client";

import { useCallback, useEffect, useRef } from "react";
import type { PointerEvent as ReactPointerEvent, RefObject } from "react";
import {
  ENO_HUE_DEGREES_PER_SECOND,
  shiftArtColors,
} from "@/lib/colorShift";
import {
  clientToCanvasPoint,
  pickElementIndex,
  translateElement,
} from "@/lib/elementInteraction";
import { renderArt } from "@/lib/renderArt";
import type { ArtElement } from "@/types/art";

interface ResponsiveCanvasProps {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  artData: ArtElement[];
  width: number;
  height: number;
  /** Solid fill behind art; `null` keeps the canvas transparent. */
  backgroundColor?: string | null;
  /** When true, slowly drifts artwork hues over time (Brian Eno Mode). */
  enoMode?: boolean;
  /** Drag circles / polygons to reposition (circles & geometric only). */
  arrangeMode?: boolean;
  onArtDataChange?: (elements: ArtElement[]) => void;
}

export default function ResponsiveCanvas({
  canvasRef,
  artData,
  width,
  height,
  backgroundColor = null,
  enoMode = false,
  arrangeMode = false,
  onArtDataChange,
}: ResponsiveCanvasProps) {
  const localRef = useRef<HTMLCanvasElement | null>(null);
  const artDataRef = useRef(artData);
  const dragRef = useRef<{
    index: number;
    lastX: number;
    lastY: number;
  } | null>(null);

  useEffect(() => {
    artDataRef.current = artData;
  }, [artData]);

  useEffect(() => {
    if (localRef.current) {
      canvasRef.current = localRef.current;
    }
  }, [canvasRef]);

  useEffect(() => {
    const canvas = localRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context || typeof context.clearRect !== "function") return;

    if (!enoMode) {
      renderArt(context, artData, width, height, backgroundColor);
      return;
    }

    let frameId = 0;
    const startedAt = performance.now();

    const tick = (now: number) => {
      const degrees =
        ((now - startedAt) / 1000) * ENO_HUE_DEGREES_PER_SECOND;
      renderArt(
        context,
        shiftArtColors(artData, degrees),
        width,
        height,
        backgroundColor,
      );
      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [artData, width, height, backgroundColor, enoMode]);

  const interactive = arrangeMode && !enoMode && Boolean(onArtDataChange);

  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLCanvasElement>) => {
      if (!interactive) return;
      const canvas = localRef.current;
      if (!canvas || event.button !== 0) return;

      const { x, y } = clientToCanvasPoint(canvas, event.clientX, event.clientY);
      const index = pickElementIndex(artDataRef.current, x, y);
      if (index < 0) return;

      event.preventDefault();
      canvas.setPointerCapture(event.pointerId);
      dragRef.current = { index, lastX: x, lastY: y };
    },
    [interactive],
  );

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLCanvasElement>) => {
      const drag = dragRef.current;
      if (!drag || !onArtDataChange) return;
      const canvas = localRef.current;
      if (!canvas) return;

      const { x, y } = clientToCanvasPoint(canvas, event.clientX, event.clientY);
      const dx = x - drag.lastX;
      const dy = y - drag.lastY;
      if (dx === 0 && dy === 0) return;

      drag.lastX = x;
      drag.lastY = y;

      const next = artDataRef.current.map((element, i) =>
        i === drag.index ? translateElement(element, dx, dy) : element,
      );
      artDataRef.current = next;
      onArtDataChange(next);

      const context = canvas.getContext("2d");
      if (context && !enoMode) {
        renderArt(context, next, width, height, backgroundColor);
      }
    },
    [backgroundColor, enoMode, height, onArtDataChange, width],
  );

  const endDrag = useCallback((event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    const canvas = localRef.current;
    if (canvas?.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
  }, []);

  // Transparent: leave the wrapper clear so the page gradient shows through.
  // Solid colors still paint onto the canvas for export fidelity.
  const wrapperStyle =
    backgroundColor === null ? undefined : { backgroundColor };

  return (
    <div
      className="w-full overflow-hidden rounded-sm border border-neutral-300 dark:border-night-border"
      style={wrapperStyle}
    >
      <canvas
        ref={localRef}
        width={width}
        height={height}
        className={`block h-auto w-full max-w-full ${
          interactive ? "touch-none cursor-grab active:cursor-grabbing" : ""
        }`}
        style={{ aspectRatio: `${width} / ${height}` }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      />
    </div>
  );
}