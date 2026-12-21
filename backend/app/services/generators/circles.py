from __future__ import annotations

import random

from app.schemas.generation import (
    ArtElement,
    ArtGenerationRequest,
    ArtLayer,
    CircleElement,
)
from app.services.generators.base import as_float, pick_color
from app.services.generators.layers import partition_groups_into_layers


def generate_circles(
    request: ArtGenerationRequest,
    rng: random.Random,
) -> list[ArtLayer]:
    params = request.parameters
    min_radius = max(1.0, as_float(params, "min_radius", 5.0))
    max_radius = max(min_radius, as_float(params, "max_radius", 50.0))

    groups: list[list[ArtElement]] = []
    for _ in range(request.num_elements):
        groups.append(
            [
                CircleElement(
                    x=rng.uniform(0, request.width),
                    y=rng.uniform(0, request.height),
                    radius=rng.uniform(min_radius, max_radius),
                    color=pick_color(rng, params),
                    opacity=rng.uniform(0.55, 1.0),
                )
            ]
        )
    return partition_groups_into_layers(
        groups,
        name_prefix="Circle Group",
        id_prefix="circle-group",
    )
