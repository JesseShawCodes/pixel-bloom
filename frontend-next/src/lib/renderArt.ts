import { flattenComposition } from "@/lib/composition";
import type { ArtElement, GeneratedComposition } from "@/types/art";

function drawElement(
  context: CanvasRenderingContext2D,
  element: ArtElement,
): void {
  context.save();
  context.globalAlpha = element.opacity ?? 1;

  switch (element.type) {
    case "circle": {
      context.beginPath();
      context.arc(element.x, element.y, element.radius, 0, Math.PI * 2, false);
      context.fillStyle = element.color;
      context.fill();
      break;
    }
    case "line": {
      context.beginPath();
      context.moveTo(element.x1, element.y1);
      context.lineTo(element.x2, element.y2);
      context.strokeStyle = element.color;
      context.lineWidth = element.thickness;
      context.lineCap = "round";
      context.stroke();
      break;
    }
    case "polygon": {
      const [first, ...rest] = element.points;
      if (!first || rest.length < 2) break;
      context.beginPath();
      context.moveTo(first.x, first.y);
      for (const point of rest) {
        context.lineTo(point.x, point.y);
      }
      context.closePath();
      if (element.filled) {
        context.fillStyle = element.color;
        context.fill();
      } else {
        context.strokeStyle = element.color;
        context.lineWidth = 1.5;
        context.stroke();
      }
      break;
    }
    default: {
      const _exhaustive: never = element;
      void _exhaustive;
    }
  }

  context.restore();
}

/** Draw backend-generated geometry onto a 2D canvas context. */
export function renderArt(
  context: CanvasRenderingContext2D,
  elements: ArtElement[],
  width: number,
  height: number,
  backgroundColor: string | null = null,
): void {
  context.clearRect(0, 0, width, height);
  if (backgroundColor !== null) {
    context.fillStyle = backgroundColor;
    context.fillRect(0, 0, width, height);
  }
  for (const element of elements) {
    drawElement(context, element);
  }
}

/** Draw all visible layers of a composition (same visual result as flattened PNG). */
export function renderComposition(
  context: CanvasRenderingContext2D,
  composition: GeneratedComposition,
): void {
  renderArt(
    context,
    flattenComposition(composition),
    composition.width,
    composition.height,
    composition.backgroundColor,
  );
}
