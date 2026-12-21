import type {
  ArtElement,
  ArtGenerationResponse,
  ArtLayer,
  GeneratedComposition,
} from "@/types/art";

export const DEFAULT_BACKGROUND_COLOR = "#333333";
export const DEFAULT_TARGET_LAYERS = 3;

/** Flatten visible layers into paint-order elements (applies layer opacity). */
export function flattenLayers(layers: ArtLayer[]): ArtElement[] {
  const flattened: ArtElement[] = [];
  for (const layer of layers) {
    if (layer.visible === false) continue;
    const layerOpacity = layer.opacity ?? 1;
    for (const element of layer.elements ?? []) {
      const elementOpacity = element.opacity ?? 1;
      if (layerOpacity >= 1) {
        flattened.push(element);
      } else {
        flattened.push({
          ...element,
          opacity: elementOpacity * layerOpacity,
        });
      }
    }
  }
  return flattened;
}

export function flattenComposition(
  composition: GeneratedComposition,
): ArtElement[] {
  return flattenLayers(composition.layers);
}

/**
 * Batch ordered element groups into a manageable number of named layers.
 * Related geometry in a group (one path, one particle) stays on the same layer.
 */
export function partitionGroupsIntoLayers(
  groups: ArtElement[][],
  options: {
    namePrefix: string;
    idPrefix: string;
    targetLayers?: number;
  },
): ArtLayer[] {
  const {
    namePrefix,
    idPrefix,
    targetLayers = DEFAULT_TARGET_LAYERS,
  } = options;
  const nonempty = groups.filter((group) => group.length > 0);

  if (nonempty.length === 0) {
    return [
      {
        id: `${idPrefix}-01`,
        name: `${namePrefix} 01`,
        visible: true,
        opacity: 1,
        elements: [],
      },
    ];
  }

  const layerCount = Math.max(1, Math.min(targetLayers, nonempty.length));
  const base = Math.floor(nonempty.length / layerCount);
  const remainder = nonempty.length % layerCount;
  const layers: ArtLayer[] = [];
  let offset = 0;

  for (let index = 0; index < layerCount; index += 1) {
    const size = base + (index < remainder ? 1 : 0);
    const chunk = nonempty.slice(offset, offset + size);
    offset += size;
    const elements = chunk.flat();
    const label = index + 1;
    layers.push({
      id: `${idPrefix}-${String(label).padStart(2, "0")}`,
      name: `${namePrefix} ${String(label).padStart(2, "0")}`,
      visible: true,
      opacity: 1,
      elements,
    });
  }

  return layers;
}

export function compositionFromLayers(
  width: number,
  height: number,
  layers: ArtLayer[],
  backgroundColor: string | null = DEFAULT_BACKGROUND_COLOR,
): GeneratedComposition {
  return { width, height, layers, backgroundColor };
}

/** Build a composition model from a generate-art API/local response. */
export function compositionFromResponse(
  response: ArtGenerationResponse,
): GeneratedComposition {
  const layers =
    response.layers && response.layers.length > 0
      ? response.layers
      : [
          {
            id: "elements-01",
            name: "Elements 01",
            visible: true,
            opacity: 1,
            elements: response.elements,
          },
        ];
  return {
    width: response.width,
    height: response.height,
    layers,
    backgroundColor:
      response.background_color === undefined
        ? DEFAULT_BACKGROUND_COLOR
        : response.background_color,
  };
}

/**
 * Re-seat a flat element list into existing layer buckets (arrange mode).
 * Falls back to a single layer when counts no longer align.
 */
export function remapCompositionElements(
  composition: GeneratedComposition,
  elements: ArtElement[],
): GeneratedComposition {
  let offset = 0;
  const layers = composition.layers.map((layer) => {
    const count = layer.elements?.length ?? 0;
    const slice = elements.slice(offset, offset + count);
    offset += count;
    return { ...layer, elements: slice };
  });

  if (offset !== elements.length) {
    return {
      ...composition,
      layers: [
        {
          id: "elements-01",
          name: "Elements 01",
          visible: true,
          opacity: 1,
          elements,
        },
      ],
    };
  }

  return { ...composition, layers };
}
