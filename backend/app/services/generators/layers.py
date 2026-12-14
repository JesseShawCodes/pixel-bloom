"""Helpers for grouping drawable elements into editable export layers."""

from __future__ import annotations

from app.schemas.generation import ArtElement, ArtLayer

DEFAULT_BACKGROUND_COLOR = "#333333"
DEFAULT_TARGET_LAYERS = 3


def flatten_layers(layers: list[ArtLayer]) -> list[ArtElement]:
    """Return drawable elements in paint order, honoring visibility and opacity."""
    flattened: list[ArtElement] = []
    for layer in layers:
        if not layer.visible:
            continue
        for element in layer.elements:
            if layer.opacity >= 1.0:
                flattened.append(element)
            else:
                flattened.append(
                    element.model_copy(
                        update={
                            "opacity": float(element.opacity) * layer.opacity,
                        }
                    )
                )
    return flattened


def partition_groups_into_layers(
    groups: list[list[ArtElement]],
    *,
    name_prefix: str,
    id_prefix: str,
    target_layers: int = DEFAULT_TARGET_LAYERS,
) -> list[ArtLayer]:
    """Batch ordered element groups into a manageable number of named layers.

    Each group stays intact (e.g. one flow path or one particle trail) so related
    geometry is not split across layers. Groups are then packed into roughly equal
    batches for Procreate-friendly editing.
    """
    nonempty = [group for group in groups if group]
    if not nonempty:
        return [
            ArtLayer(
                id=f"{id_prefix}-01",
                name=f"{name_prefix} 01",
                visible=True,
                opacity=1.0,
                elements=[],
            )
        ]

    layer_count = max(1, min(target_layers, len(nonempty)))
    # Spread remainder across the first layers so sizes differ by at most one.
    base, remainder = divmod(len(nonempty), layer_count)
    layers: list[ArtLayer] = []
    offset = 0
    for index in range(layer_count):
        size = base + (1 if index < remainder else 0)
        chunk = nonempty[offset : offset + size]
        offset += size
        elements = [element for group in chunk for element in group]
        label = index + 1
        layers.append(
            ArtLayer(
                id=f"{id_prefix}-{label:02d}",
                name=f"{name_prefix} {label:02d}",
                visible=True,
                opacity=1.0,
                elements=elements,
            )
        )
    return layers
