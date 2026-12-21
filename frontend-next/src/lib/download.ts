const REVOKE_DELAY_MS = 2_000;

/** iPhone / iPad / iPadOS (desktop UA with touch). */
export function isAppleTouchDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  // iPadOS 13+ reports as MacIntel but is touch-capable.
  return navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
}

function delayRevoke(url: string): void {
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, REVOKE_DELAY_MS);
}

async function shareBlobIfPossible(
  blob: Blob,
  filename: string,
): Promise<boolean> {
  if (typeof navigator === "undefined" || typeof File === "undefined") {
    return false;
  }
  if (typeof navigator.share !== "function") return false;

  const file = new File([blob], filename, {
    type: blob.type || "application/octet-stream",
  });
  const payload = { files: [file], title: filename };

  if (
    typeof navigator.canShare === "function" &&
    !navigator.canShare(payload)
  ) {
    return false;
  }

  try {
    await navigator.share(payload);
    return true;
  } catch (error) {
    // User cancelled the share sheet — treat as handled so we don't
    // fall through to a second broken download attempt.
    if (error instanceof DOMException && error.name === "AbortError") {
      return true;
    }
    return false;
  }
}

/** Anchor-based download; works on desktop browsers. */
export function triggerDownload(href: string, filename: string): void {
  const link = document.createElement("a");
  link.download = filename;
  link.href = href;
  link.rel = "noopener";
  // Safari requires the element to be in the document for download to start.
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

/** Download a Blob via share sheet on iOS, otherwise via object URL. */
export async function downloadBlob(
  blob: Blob,
  filename: string,
): Promise<void> {
  if (isAppleTouchDevice()) {
    const shared = await shareBlobIfPossible(blob, filename);
    if (shared) return;
  }

  const url = URL.createObjectURL(blob);
  try {
    triggerDownload(url, filename);
  } finally {
    delayRevoke(url);
  }
}

export async function downloadTextFile(
  content: string,
  filename: string,
  mimeType: string,
): Promise<void> {
  const blob = new Blob([content], { type: mimeType });
  await downloadBlob(blob, filename);
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type = "image/png",
  quality?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
          return;
        }
        reject(new Error("Canvas export failed"));
      },
      type,
      quality,
    );
  });
}

/** Export a canvas as a PNG download (iOS-safe). */
export async function downloadCanvasPng(
  canvas: HTMLCanvasElement,
  filename: string,
): Promise<void> {
  const blob = await canvasToBlob(canvas, "image/png");
  await downloadBlob(blob, filename);
}

export type ArtExportExtension = "png" | "svg" | "psd";

export function buildArtFilename(
  algorithm: string,
  seed: number | null | undefined,
  extension: ArtExportExtension,
): string {
  const seedPart =
    typeof seed === "number" && Number.isFinite(seed) ? String(seed) : "random";
  return `pixelbloom-${algorithm}-${seedPart}.${extension}`;
}
