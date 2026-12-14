from app.schemas.generation import CircleElement
from app.services.generators.layers import (
    flatten_layers,
    partition_groups_into_layers,
)


def _circle(x: float) -> CircleElement:
    return CircleElement(x=x, y=0, radius=2, color="#ffffff", opacity=1.0)


def test_partition_groups_into_layers_batches_evenly() -> None:
    groups = [[_circle(float(i))] for i in range(9)]
    layers = partition_groups_into_layers(
        groups,
        name_prefix="Circle Group",
        id_prefix="circle-group",
        target_layers=3,
    )

    assert len(layers) == 3
    assert all(len(layer.elements) == 3 for layer in layers)
    assert layers[0].id == "circle-group-01"
    assert layers[0].name == "Circle Group 01"


def test_flatten_layers_respects_visibility_and_opacity() -> None:
    layers = partition_groups_into_layers(
        [[_circle(1.0)], [_circle(2.0)]],
        name_prefix="Circle Group",
        id_prefix="circle-group",
        target_layers=2,
    )
    layers[0].visible = False
    layers[1].opacity = 0.5

    flat = flatten_layers(layers)
    assert len(flat) == 1
    assert flat[0].opacity == 0.5
