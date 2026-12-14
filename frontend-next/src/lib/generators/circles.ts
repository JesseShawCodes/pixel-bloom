import { partitionGroupsIntoLayers } from "@/lib/composition";
import type { ArtGenerationRequest, ArtLayer } from "@/types/art";
import { asFloat, pickColor } from "./base";
import type { SeededRng } from "./rng";

export function generateCircles(
  request: ArtGenerationRequest,
  rng: SeededRng,
): ArtLayer[] {
  const params = (request.parameters ?? {}) as Record<string, unknown>;
  const minRadius = Math.max(1, asFloat(params, "min_radius", 5));
  const maxRadius = Math.max(minRadius, asFloat(params, "max_radius", 50));
  const width = request.width ?? 800;
  const height = request.height ?? 600;
  const count = request.num_elements ?? 50;

  const groups = [];
  for (let i = 0; i < count; i += 1) {
    groups.push([
      {
        type: "circle" as const,
        x: rng.uniform(0, width),
        y: rng.uniform(0, height),
        radius: rng.uniform(minRadius, maxRadius),
        color: pickColor(rng, params),
        opacity: rng.uniform(0.55, 1),
      },
    ]);
  }

  return partitionGroupsIntoLayers(groups, {
    namePrefix: "Circle Group",
    idPrefix: "circle-group",
  });
}
