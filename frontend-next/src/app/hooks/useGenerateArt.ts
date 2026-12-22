"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { generateArt } from "@/lib/api";
import {
  compositionFromResponse,
  remapCompositionElements,
} from "@/lib/composition";
import type { GenerationEngine } from "@/lib/generationEngine";
import { generateArtLocal } from "@/lib/generators/client";
import type {
  Algorithm,
  ArtElement,
  ArtGenerationRequest,
  ArtGenerationResponse,
  GeneratedComposition,
} from "@/types/art";

const DEBOUNCE_MS = 300;

export interface GenerateParams {
  algorithm: Algorithm;
  width: number;
  height: number;
  numElements: number;
  /** Parsed seed from the input; null means ask for a random seed. */
  seed: number | null;
  colors?: string[];
  /** Algorithm-specific knobs merged into `parameters` (e.g. flow field scale). */
  algorithmParams?: Record<string, number>;
  engine: GenerationEngine;
}

function buildRequest(
  params: GenerateParams,
  seedOverride?: number | null,
): ArtGenerationRequest {
  const seed = seedOverride === undefined ? params.seed : seedOverride;
  const parameters: Record<string, unknown> = {
    ...(params.algorithmParams ?? {}),
  };
  if (params.colors && params.colors.length > 0) {
    parameters.colors = params.colors;
  }
  return {
    algorithm: params.algorithm,
    width: params.width,
    height: params.height,
    num_elements: params.numElements,
    ...(seed !== null ? { seed } : {}),
    parameters,
  };
}

function isAbortError(err: unknown): boolean {
  return (
    (err instanceof DOMException && err.name === "AbortError") ||
    (err instanceof Error && err.name === "AbortError")
  );
}

async function runEngine(
  engine: GenerationEngine,
  request: ArtGenerationRequest,
  signal: AbortSignal,
): Promise<ArtGenerationResponse> {
  if (engine === "local") {
    return generateArtLocal(request, signal);
  }
  return generateArt(request, signal);
}

export function useGenerateArt(params: GenerateParams) {
  const [artData, setArtData] = useState<ArtElement[]>([]);
  const [composition, setComposition] = useState<GeneratedComposition | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastSeed, setLastSeed] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const paramsRef = useRef(params);
  const skipDebounceRef = useRef(true);
  const initialDoneRef = useRef(false);
  const layoutLockedRef = useRef(false);
  const lastSeedRef = useRef<number | null>(null);
  const [layoutLocked, setLayoutLocked] = useState(false);

  useEffect(() => {
    lastSeedRef.current = lastSeed;
  }, [lastSeed]);

  useEffect(() => {
    paramsRef.current = params;
  }, [params]);

  const runGenerate = useCallback(async (seedOverride?: number | null) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    try {
      const current = paramsRef.current;
      const data = await runEngine(
        current.engine,
        buildRequest(current, seedOverride),
        controller.signal,
      );
      if (controller.signal.aborted) return;
      layoutLockedRef.current = false;
      setLayoutLocked(false);
      const nextComposition = compositionFromResponse(data);
      setComposition(nextComposition);
      // Prefer the API flat list so PNG/SVG stay byte-stable with prior behavior.
      setArtData(data.elements);
      setLastSeed(data.seed);
    } catch (err) {
      if (controller.signal.aborted || isAbortError(err)) return;
      console.error("Error fetching art:", err);
      const message =
        err instanceof Error && err.message.trim()
          ? err.message
          : "Failed to generate art";
      setError(message);
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, []);

  const generate = useCallback(() => {
    void runGenerate();
  }, [runGenerate]);

  const regenerate = useCallback(() => {
    void runGenerate(null);
  }, [runGenerate]);

  /** Regenerate using the current seed (default layout) and unlock manual edits. */
  const resetLayout = useCallback(() => {
    const lockedSeed = lastSeedRef.current;
    if (lockedSeed !== null) {
      void runGenerate(lockedSeed);
      return;
    }
    const seed = paramsRef.current.seed;
    if (seed !== null) {
      void runGenerate(seed);
      return;
    }
    void runGenerate();
  }, [runGenerate]);

  useEffect(() => {
    if (initialDoneRef.current) return;
    initialDoneRef.current = true;
    void runGenerate();
    return () => {
      abortRef.current?.abort();
    };
  }, [runGenerate]);

  const colorsKey = params.colors?.join(",") ?? "";
  const algorithmParamsKey = JSON.stringify(params.algorithmParams ?? {});

  const applyCustomLayout = useCallback(
    (elements: ArtElement[], seed?: number) => {
      layoutLockedRef.current = true;
      setLayoutLocked(true);
      setArtData(elements);
      setComposition((prev) =>
        prev
          ? remapCompositionElements(prev, elements)
          : compositionFromResponse({
              algorithm: paramsRef.current.algorithm,
              seed: seed ?? lastSeedRef.current ?? 0,
              width: paramsRef.current.width,
              height: paramsRef.current.height,
              elements,
              background_color: null,
            }),
      );
      if (seed !== undefined) setLastSeed(seed);
      setLoading(false);
      setError(null);
    },
    [],
  );

  const updateArtData = useCallback((elements: ArtElement[]) => {
    layoutLockedRef.current = true;
    setLayoutLocked(true);
    setArtData(elements);
    setComposition((prev) =>
      prev ? remapCompositionElements(prev, elements) : prev,
    );
  }, []);

  const clearLayoutLock = useCallback(() => {
    layoutLockedRef.current = false;
    setLayoutLocked(false);
  }, []);

  useEffect(() => {
    if (skipDebounceRef.current) {
      skipDebounceRef.current = false;
      return;
    }
    if (layoutLockedRef.current) return;

    const timer = window.setTimeout(() => {
      void runGenerate();
    }, DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    params.algorithm,
    params.width,
    params.height,
    params.numElements,
    params.seed,
    params.engine,
    colorsKey,
    algorithmParamsKey,
    runGenerate,
  ]);

  return {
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
  };
}
