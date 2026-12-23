import {
  ApiError,
  generateArt,
  isArtElement,
  isCircle,
  isCircleElement,
} from "../api";
import type { ArtGenerationResponse } from "@/types/art";

const request = {
  algorithm: "circles" as const,
  width: 800,
  height: 600,
  num_elements: 2,
};

const sampleResponse: ArtGenerationResponse = {
  algorithm: "circles",
  seed: 42,
  width: 800,
  height: 600,
  elements: [
    { type: "circle", x: 1, y: 2, radius: 3, color: "#abcdef", opacity: 1 },
  ],
  layers: [
    {
      id: "circle-group-01",
      name: "Circle Group 01",
      visible: true,
      opacity: 1,
      elements: [
        { type: "circle", x: 1, y: 2, radius: 3, color: "#abcdef", opacity: 1 },
      ],
    },
  ],
  background_color: "#333333",
};

function mockFetchResponse(body: unknown, ok = true, status = 200) {
  jest.mocked(global.fetch).mockResolvedValueOnce({
    ok,
    status,
    json: () => Promise.resolve(body),
  } as Response);
}

describe("isCircleElement", () => {
  it("accepts a valid circle element", () => {
    expect(
      isCircleElement({ type: "circle", x: 1, y: 2, radius: 3, color: "#fff" }),
    ).toBe(true);
  });

  it("rejects malformed values", () => {
    expect(isCircleElement(null)).toBe(false);
    expect(
      isCircleElement({ type: "circle", x: "1", y: 2, radius: 3, color: "#fff" }),
    ).toBe(false);
    expect(isCircleElement({ x: 1, y: 2, radius: 3, color: "#fff" })).toBe(
      false,
    );
  });
});

describe("isCircle (legacy)", () => {
  it("still accepts bare circles without type", () => {
    expect(isCircle({ x: 1, y: 2, radius: 3, color: "#fff" })).toBe(true);
  });
});

describe("isArtElement", () => {
  it("accepts line and polygon elements", () => {
    expect(
      isArtElement({
        type: "line",
        x1: 0,
        y1: 0,
        x2: 1,
        y2: 1,
        color: "#000",
      }),
    ).toBe(true);
    expect(
      isArtElement({
        type: "polygon",
        points: [
          { x: 0, y: 0 },
          { x: 1, y: 0 },
          { x: 0, y: 1 },
        ],
        color: "#111",
        filled: true,
      }),
    ).toBe(true);
  });
});

describe("generateArt", () => {
  it("returns typed artwork and posts the request body", async () => {
    mockFetchResponse(sampleResponse);

    await expect(generateArt(request)).resolves.toEqual(sampleResponse);
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("/api/v1/generate-art"),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify(request),
      }),
    );
  });

  it("throws a clear error when NEXT_PUBLIC_API_URL is missing", async () => {
    const original = process.env.NEXT_PUBLIC_API_URL;
    delete process.env.NEXT_PUBLIC_API_URL;
    try {
      await expect(generateArt(request)).rejects.toThrow(/NEXT_PUBLIC_API_URL/);
    } finally {
      process.env.NEXT_PUBLIC_API_URL = original;
    }
  });

  it("throws an ApiError on a non-OK response", async () => {
    jest.mocked(global.fetch).mockResolvedValueOnce({
      ok: false,
      status: 500,
      headers: new Headers({ "content-type": "application/json" }),
      json: () => Promise.resolve({ detail: "boom" }),
    } as Response);

    await expect(generateArt(request)).rejects.toMatchObject({
      name: "ApiError",
      status: 500,
      message: expect.stringMatching(/HTTP 500[\s\S]*Detail: boom/),
    });
  });

  it("wraps network failures with the request URL and recovery hints", async () => {
    jest
      .mocked(global.fetch)
      .mockRejectedValueOnce(new TypeError("Load failed"));

    await expect(generateArt(request)).rejects.toMatchObject({
      name: "ApiError",
      message: expect.stringMatching(
        /Could not reach the art API \(Load failed\)[\s\S]*POST http:\/\/localhost:8000\/api\/v1\/generate-art[\s\S]*BACKEND_CORS_ORIGINS/,
      ),
    });
  });

  it("throws an ApiError when the response shape is wrong", async () => {
    mockFetchResponse([{ nope: true }]);

    await expect(generateArt(request)).rejects.toBeInstanceOf(ApiError);
  });

  it("throws an ApiError when the response body is not JSON", async () => {
    jest.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: () => Promise.reject(new SyntaxError("Unexpected token")),
    } as Response);

    await expect(generateArt(request)).rejects.toMatchObject({
      name: "ApiError",
      message: expect.stringMatching(/Invalid JSON/),
    });
  });

  it("throws an ApiError when the request times out", async () => {
    jest.mocked(global.fetch).mockRejectedValueOnce(
      Object.assign(new Error("The operation was aborted"), {
        name: "TimeoutError",
      }),
    );

    await expect(generateArt(request, undefined, 5)).rejects.toMatchObject({
      name: "ApiError",
      message: expect.stringMatching(/timed out/i),
    });
  });

  it("uses NEXT_PUBLIC_API_TIMEOUT_MS when valid", async () => {
    const original = process.env.NEXT_PUBLIC_API_TIMEOUT_MS;
    process.env.NEXT_PUBLIC_API_TIMEOUT_MS = "1234";
    mockFetchResponse(sampleResponse);

    try {
      await generateArt(request);
      const init = jest.mocked(global.fetch).mock.calls.at(-1)?.[1] as
        | RequestInit
        | undefined;
      expect(init?.signal).toBeDefined();
    } finally {
      if (original === undefined) {
        delete process.env.NEXT_PUBLIC_API_TIMEOUT_MS;
      } else {
        process.env.NEXT_PUBLIC_API_TIMEOUT_MS = original;
      }
    }
  });

  it("falls back when NEXT_PUBLIC_API_TIMEOUT_MS is invalid", async () => {
    const original = process.env.NEXT_PUBLIC_API_TIMEOUT_MS;
    process.env.NEXT_PUBLIC_API_TIMEOUT_MS = "nope";
    mockFetchResponse(sampleResponse);

    try {
      await expect(generateArt(request)).resolves.toEqual(sampleResponse);
    } finally {
      if (original === undefined) {
        delete process.env.NEXT_PUBLIC_API_TIMEOUT_MS;
      } else {
        process.env.NEXT_PUBLIC_API_TIMEOUT_MS = original;
      }
    }
  });

  it("merges a user AbortSignal with the timeout signal", async () => {
    mockFetchResponse(sampleResponse);
    const controller = new AbortController();
    await expect(generateArt(request, controller.signal)).resolves.toEqual(
      sampleResponse,
    );
  });
});
