import type {
  ArtElement,
  CircleElement,
  LineElement,
  PolygonElement,
} from "@/types/art";
import type { Algorithm } from "@/types/art";

const HIT_PADDING = 4;
const STROKE_HIT_SLOP = 8;

/** Max flow-field streams (`num_elements`) while arrange mode is allowed. */
export const ARRANGE_FLOW_FIELD_MAX_STREAMS = 20;
/** Max drawable primitives for arrange hit-testing (flow fields explode into lines). */
export const ARRANGE_MAX_ELEMENTS = 800;

export function isArrangeAlgorithm(algorithm: Algorithm): boolean {
  return (
    algorithm === "circles" ||
    algorithm === "geometric" ||
    algorithm === "flow_field"
  );
}

/** @deprecated Use {@link isArrangeAlgorithm} or {@link canArrangeComposition}. */
export function supportsArrangeAlgorithm(algorithm: Algorithm): boolean {
  return isArrangeAlgorithm(algorithm);
}

export function canArrangeComposition(
  algorithm: Algorithm,
  options: { elementCount: number; numElements: number },
): boolean {
  if (!isArrangeAlgorithm(algorithm)) return false;
  if (options.elementCount === 0) return false;
  if (algorithm === "flow_field") {
    return (
      options.numElements <= ARRANGE_FLOW_FIELD_MAX_STREAMS &&
      options.elementCount <= ARRANGE_MAX_ELEMENTS
    );
  }
  return true;
}

export function arrangeLimitMessage(
  algorithm: Algorithm,
  options: { elementCount: number; numElements: number },
): string | null {
  if (!isArrangeAlgorithm(algorithm)) return null;
  if (canArrangeComposition(algorithm, options)) return null;
  if (algorithm === "flow_field") {
    if (options.numElements > ARRANGE_FLOW_FIELD_MAX_STREAMS) {
      return `Lower Elements to ${ARRANGE_FLOW_FIELD_MAX_STREAMS} or below to arrange flow fields.`;
    }
    return `Too many strokes (${options.elementCount}) — reduce Elements or canvas size.`;
  }
  return null;
}

export function clientToCanvasPoint(
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number,
): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return {
    x: (clientX - rect.left) * scaleX,
    y: (clientY - rect.top) * scaleY,
  };
}

function distanceSquared(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function distanceToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq === 0) {
    return Math.sqrt(distanceSquared(px, py, x1, y1));
  }
  const t = Math.max(
    0,
    Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lengthSq),
  );
  const projX = x1 + t * dx;
  const projY = y1 + t * dy;
  return Math.sqrt(distanceSquared(px, py, projX, projY));
}

function pointInPolygon(x: number, y: number, points: { x: number; y: number }[]): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const pi = points[i];
    const pj = points[j];
    if (!pi || !pj) continue;
    const intersect =
      pi.y > y !== pj.y > y &&
      x < ((pj.x - pi.x) * (y - pi.y)) / (pj.y - pi.y) + pi.x;
    if (intersect) inside = !inside;
  }
  return inside;
}

function hitTestCircle(element: CircleElement, x: number, y: number): boolean {
  const radius = element.radius + HIT_PADDING;
  return distanceSquared(element.x, element.y, x, y) <= radius * radius;
}

function hitTestLine(element: LineElement, x: number, y: number): boolean {
  const slop = Math.max(STROKE_HIT_SLOP, element.thickness / 2 + HIT_PADDING);
  return (
    distanceToSegment(x, y, element.x1, element.y1, element.x2, element.y2) <=
    slop
  );
}

function hitTestPolygon(element: PolygonElement, x: number, y: number): boolean {
  if (element.points.length < 3) return false;
  if (element.filled && pointInPolygon(x, y, element.points)) {
    return true;
  }
  for (let i = 0; i < element.points.length; i += 1) {
    const a = element.points[i];
    const b = element.points[(i + 1) % element.points.length];
    if (!a || !b) continue;
    if (distanceToSegment(x, y, a.x, a.y, b.x, b.y) <= STROKE_HIT_SLOP) {
      return true;
    }
  }
  return false;
}

/** Index of the topmost element at canvas coordinates, or -1 if none. */
export function pickElementIndex(
  elements: ArtElement[],
  x: number,
  y: number,
): number {
  for (let i = elements.length - 1; i >= 0; i -= 1) {
    const element = elements[i];
    if (!element) continue;
    if (element.type === "circle" && hitTestCircle(element, x, y)) return i;
    if (element.type === "line" && hitTestLine(element, x, y)) return i;
    if (element.type === "polygon" && hitTestPolygon(element, x, y)) return i;
  }
  return -1;
}

export function translateElement(
  element: ArtElement,
  dx: number,
  dy: number,
): ArtElement {
  switch (element.type) {
    case "circle":
      return { ...element, x: element.x + dx, y: element.y + dy };
    case "line":
      return {
        ...element,
        x1: element.x1 + dx,
        y1: element.y1 + dy,
        x2: element.x2 + dx,
        y2: element.y2 + dy,
      };
    case "polygon":
      return {
        ...element,
        points: element.points.map((point) => ({
          x: point.x + dx,
          y: point.y + dy,
        })),
      };
    default:
      return element;
  }
}