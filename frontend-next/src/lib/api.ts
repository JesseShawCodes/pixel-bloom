import type {
  ArtElement,
  ArtGenerationRequest,
  ArtGenerationResponse,
  ArtLayer,
  CircleElement,
  LineElement,
  PolygonElement,
} from "@/types/art";

export const API_V1_PREFIX = "/api/v1";

const DEFAULT_TIMEOUT_MS = 30_000;

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly url?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function getApiBaseUrl(): string {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!baseUrl) {
    throw new ApiError(
      "NEXT_PUBLIC_API_URL is not set. Copy .env.example to .env.local and restart the dev server.",
    );
  }
  return baseUrl.replace(/\/+$/, "");
}

function getTimeoutMs(): number {
  const raw = process.env.NEXT_PUBLIC_API_TIMEOUT_MS;
  if (!raw) return DEFAULT_TIMEOUT_MS;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_TIMEOUT_MS;
}

function apiUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${getApiBaseUrl()}${API_V1_PREFIX}${normalized}`;
}

function mergeSignals(
  userSignal: AbortSignal | undefined,
  timeoutMs: number,
): AbortSignal {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  if (!userSignal) return timeoutSignal;
  if (typeof AbortSignal.any === "function") {
    return AbortSignal.any([userSignal, timeoutSignal]);
  }
  // Fallback for older runtimes: abort when either signal fires.
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  if (userSignal.aborted || timeoutSignal.aborted) {
    controller.abort();
    return controller.signal;
  }
  userSignal.addEventListener("abort", onAbort, { once: true });
  timeoutSignal.addEventListener("abort", onAbort, { once: true });
  return controller.signal;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isPoint(value: unknown): value is { x: number; y: number } {
  return isRecord(value) && isFiniteNumber(value.x) && isFiniteNumber(value.y);
}

export function isCircleElement(value: unknown): value is CircleElement {
  return (
    isRecord(value) &&
    value.type === "circle" &&
    isFiniteNumber(value.x) &&
    isFiniteNumber(value.y) &&
    isFiniteNumber(value.radius) &&
    typeof value.color === "string"
  );
}

/** @deprecated Prefer isCircleElement. */
export function isCircle(value: unknown): value is CircleElement {
  // Legacy callers passed bare circles without a type field.
  if (isCircleElement(value)) return true;
  return (
    isRecord(value) &&
    isFiniteNumber(value.x) &&
    isFiniteNumber(value.y) &&
    isFiniteNumber(value.radius) &&
    typeof value.color === "string"
  );
}

export function isLineElement(value: unknown): value is LineElement {
  return (
    isRecord(value) &&
    value.type === "line" &&
    isFiniteNumber(value.x1) &&
    isFiniteNumber(value.y1) &&
    isFiniteNumber(value.x2) &&
    isFiniteNumber(value.y2) &&
    typeof value.color === "string"
  );
}

export function isPolygonElement(value: unknown): value is PolygonElement {
  return (
    isRecord(value) &&
    value.type === "polygon" &&
    Array.isArray(value.points) &&
    value.points.length >= 3 &&
    value.points.every(isPoint) &&
    typeof value.color === "string"
  );
}

export function isArtElement(value: unknown): value is ArtElement {
  return (
    isCircleElement(value) || isLineElement(value) || isPolygonElement(value)
  );
}

export function isArtLayer(value: unknown): value is ArtLayer {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    Array.isArray(value.elements) &&
    value.elements.every(isArtElement) &&
    (value.visible === undefined || typeof value.visible === "boolean") &&
    (value.opacity === undefined || isFiniteNumber(value.opacity))
  );
}

function isArtGenerationResponse(
  value: unknown,
): value is ArtGenerationResponse {
  if (
    !(
      isRecord(value) &&
      typeof value.algorithm === "string" &&
      isFiniteNumber(value.seed) &&
      isFiniteNumber(value.width) &&
      isFiniteNumber(value.height) &&
      Array.isArray(value.elements) &&
      value.elements.every(isArtElement)
    )
  ) {
    return false;
  }
  if (value.layers !== undefined) {
    if (!Array.isArray(value.layers) || !value.layers.every(isArtLayer)) {
      return false;
    }
  }
  if (
    value.background_color !== undefined &&
    value.background_color !== null &&
    typeof value.background_color !== "string"
  ) {
    return false;
  }
  return true;
}

function isTimeoutError(err: unknown): boolean {
  return (
    (err instanceof DOMException && err.name === "TimeoutError") ||
    (err instanceof Error && err.name === "TimeoutError")
  );
}

function isAbortError(err: unknown): boolean {
  return (
    (err instanceof DOMException && err.name === "AbortError") ||
    (err instanceof Error && err.name === "AbortError")
  );
}

function errorMessage(err: unknown): string {
  if (err instanceof Error && err.message.trim()) return err.message.trim();
  if (typeof err === "string" && err.trim()) return err.trim();
  return "Unknown network error";
}

/** Human-readable detail from a FastAPI-style JSON error body, when present. */
export async function readHttpErrorDetail(
  response: Response,
): Promise<string | null> {
  const contentType = response.headers.get("content-type") ?? "";
  try {
    if (contentType.includes("application/json")) {
      const body: unknown = await response.json();
      if (!isRecord(body) || body.detail === undefined) return null;
      if (typeof body.detail === "string") return body.detail;
      try {
        return JSON.stringify(body.detail);
      } catch {
        return String(body.detail);
      }
    }
    const text = (await response.text()).trim();
    return text.length > 0 ? text.slice(0, 400) : null;
  } catch {
    return null;
  }
}

function networkFailureError(err: unknown, url: string): ApiError {
  const raw = errorMessage(err);
  return new ApiError(
    [
      `Could not reach the art API (${raw}).`,
      `Request: POST ${url}`,
      "• Check that the backend is running and reachable from this device/network.",
      "• Verify NEXT_PUBLIC_API_URL matches the backend origin (scheme + host + port).",
      "• If the API is on another host, add this page's Origin to BACKEND_CORS_ORIGINS (or BACKEND_CORS_ORIGINS_REGEX for Netlify deploy previews).",
    ].join("\n"),
    undefined,
    url,
  );
}

function httpFailureError(
  status: number,
  url: string,
  detail: string | null,
): ApiError {
  const statusLine = `Art API returned HTTP ${status}.`;
  const detailLine = detail ? `Detail: ${detail}` : null;
  const requestLine = `Request: POST ${url}`;
  return new ApiError(
    [statusLine, detailLine, requestLine].filter(Boolean).join("\n"),
    status,
    url,
  );
}

/** Calls `POST /api/v1/generate-art` and validates the response shape at runtime. */
export async function generateArt(
  request: ArtGenerationRequest,
  signal?: AbortSignal,
  timeoutMs: number = getTimeoutMs(),
): Promise<ArtGenerationResponse> {
  const url = apiUrl("/generate-art");
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      signal: mergeSignals(signal, timeoutMs),
    });
  } catch (err) {
    if (isAbortError(err)) throw err;
    if (isTimeoutError(err)) {
      throw new ApiError(
        [
          `Request timed out after ${timeoutMs}ms.`,
          `Request: POST ${url}`,
          "• The backend may be overloaded, unreachable, or blocked by the network.",
        ].join("\n"),
        undefined,
        url,
      );
    }
    throw networkFailureError(err, url);
  }

  if (!response.ok) {
    const detail = await readHttpErrorDetail(response);
    throw httpFailureError(response.status, url, detail);
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new ApiError(
      [
        "Invalid JSON response from /api/v1/generate-art.",
        `Request: POST ${url}`,
      ].join("\n"),
      response.status,
      url,
    );
  }

  if (!isArtGenerationResponse(data)) {
    throw new ApiError(
      [
        "Unexpected response shape from /api/v1/generate-art.",
        `Request: POST ${url}`,
        "• The backend may be an older version, or a proxy returned HTML/JSON that is not art data.",
      ].join("\n"),
      response.status,
      url,
    );
  }
  return data;
}
