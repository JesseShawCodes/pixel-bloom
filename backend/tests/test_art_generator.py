from app.schemas.generation import Algorithm, ArtGenerationRequest
from app.services.generators import generate_art


def test_generate_circles_count_and_bounds() -> None:
    request = ArtGenerationRequest(
        algorithm=Algorithm.CIRCLES,
        width=400,
        height=300,
        num_elements=10,
        seed=7,
        parameters={"min_radius": 5, "max_radius": 50},
    )
    result = generate_art(request)

    assert result.algorithm == Algorithm.CIRCLES
    assert result.seed == 7
    assert len(result.elements) == 10
    for element in result.elements:
        assert element.type == "circle"
        assert 0 <= element.x <= 400
        assert 0 <= element.y <= 300
        assert 5 <= element.radius <= 50
        assert element.color.startswith("#")
        assert len(element.color) == 7


def test_same_seed_is_reproducible() -> None:
    request = ArtGenerationRequest(
        algorithm=Algorithm.FLOW_FIELD,
        width=200,
        height=200,
        num_elements=5,
        seed=42,
    )
    first = generate_art(request)
    second = generate_art(request)

    assert first.model_dump() == second.model_dump()


def test_different_seeds_differ() -> None:
    base = {
        "algorithm": Algorithm.GEOMETRIC,
        "width": 200,
        "height": 200,
        "num_elements": 8,
    }
    a = generate_art(ArtGenerationRequest(**base, seed=1))
    b = generate_art(ArtGenerationRequest(**base, seed=2))
    assert a.model_dump() != b.model_dump()


def test_missing_seed_is_assigned() -> None:
    result = generate_art(
        ArtGenerationRequest(algorithm=Algorithm.PARTICLES, num_elements=3)
    )
    assert isinstance(result.seed, int)
    assert result.seed >= 0
    assert len(result.elements) > 0


def test_each_algorithm_returns_expected_element_types() -> None:
    cases = {
        Algorithm.CIRCLES: {"circle"},
        Algorithm.FLOW_FIELD: {"line"},
        Algorithm.GEOMETRIC: {"polygon"},
        Algorithm.PARTICLES: {"circle", "line"},
    }
    for algorithm, expected_types in cases.items():
        result = generate_art(
            ArtGenerationRequest(
                algorithm=algorithm,
                width=300,
                height=300,
                num_elements=4,
                seed=99,
            )
        )
        actual_types = {element.type for element in result.elements}
        assert actual_types == expected_types


def test_palette_colors_constrain_output() -> None:
    palette = ["#ff507c", "#82243b", "#f4eaed"]
    result = generate_art(
        ArtGenerationRequest(
            algorithm=Algorithm.CIRCLES,
            width=200,
            height=200,
            num_elements=20,
            seed=11,
            parameters={"colors": palette},
        )
    )
    used = {element.color for element in result.elements}
    assert used
    assert used <= set(palette)


def test_palette_colors_apply_across_algorithms() -> None:
    palette = ["#112233", "#aabbcc"]
    for algorithm in Algorithm:
        result = generate_art(
            ArtGenerationRequest(
                algorithm=algorithm,
                width=200,
                height=200,
                num_elements=6,
                seed=3,
                parameters={"colors": palette},
            )
        )
        used = {element.color for element in result.elements}
        assert used <= set(palette)


def test_flow_field_breaks_when_path_leaves_canvas() -> None:
    """Huge step length forces the out-of-bounds early-exit branch."""
    result = generate_art(
        ArtGenerationRequest(
            algorithm=Algorithm.FLOW_FIELD,
            width=100,
            height=100,
            num_elements=8,
            seed=1,
            parameters={
                "step_length": 500,
                "steps": 40,
                "scale": 0.05,
            },
        )
    )
    # Each particle exits on the first step, so we never reach steps * elements.
    assert len(result.elements) < 8 * 40


def test_generate_art_returns_named_layers() -> None:
    result = generate_art(
        ArtGenerationRequest(
            algorithm=Algorithm.CIRCLES,
            width=200,
            height=200,
            num_elements=9,
            seed=3,
        )
    )

    assert result.background_color == "#333333"
    assert len(result.layers) == 3
    assert [layer.name for layer in result.layers] == [
        "Circle Group 01",
        "Circle Group 02",
        "Circle Group 03",
    ]
    flattened = [element for layer in result.layers for element in layer.elements]
    assert flattened == result.elements


def test_each_algorithm_returns_layers() -> None:
    for algorithm in Algorithm:
        result = generate_art(
            ArtGenerationRequest(
                algorithm=algorithm,
                width=200,
                height=200,
                num_elements=6,
                seed=5,
            )
        )
        assert result.layers
        assert all(layer.id and layer.name for layer in result.layers)
        flattened = [
            element for layer in result.layers for element in layer.elements
        ]
        assert flattened == result.elements

