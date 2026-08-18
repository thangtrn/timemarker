export const STAMP_FONT = '"Roboto", sans-serif';

/** Mime types the canvas.toBlob API can reliably encode across browsers. */
const SUPPORTED_EXPORT_MIMES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;
export type ExportMime = (typeof SUPPORTED_EXPORT_MIMES)[number];

const MIME_TO_EXT: Record<ExportMime, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

const EXT_TO_MIME: Record<string, ExportMime> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

export interface SourceImageInfo {
  /** Original filename without extension */
  baseName: string;
  /** Mime type to encode the export as (falls back to PNG for unsupported types like HEIC/GIF/BMP) */
  mime: ExportMime;
  /** true if we had to fall back away from the original format (e.g. HEIC -> PNG) */
  fellBack: boolean;
}

/** Determines the correct export mime/extension from the uploaded File, so the
 *  downloaded image matches the format the user actually uploaded. */
export function resolveSourceImageInfo(file: File): SourceImageInfo {
  const dot = file.name.lastIndexOf(".");
  const rawExt = dot >= 0 ? file.name.slice(dot + 1).toLowerCase() : "";
  const baseName = dot >= 0 ? file.name.slice(0, dot) : file.name || "image";

  // Prefer the browser-reported MIME type; fall back to the file extension.
  let mime: ExportMime | null = null;
  if ((SUPPORTED_EXPORT_MIMES as readonly string[]).includes(file.type)) {
    mime = file.type as ExportMime;
  } else if (EXT_TO_MIME[rawExt]) {
    mime = EXT_TO_MIME[rawExt];
  }

  if (mime) {
    return { baseName, mime, fellBack: false };
  }
  // Formats canvas can't re-encode as-is (heic, gif, bmp, avif, svg, tiff...) -> PNG (lossless, safest default)
  return { baseName, mime: "image/png", fellBack: true };
}

export function extensionForMime(mime: ExportMime): string {
  return MIME_TO_EXT[mime];
}

/** Renders the canvas to a Blob matching the requested mime and triggers a browser download. */
export function downloadCanvasAs(
  canvas: HTMLCanvasElement,
  mime: ExportMime,
  fileName: string,
): void {
  const quality =
    mime === "image/jpeg" ? 0.95 : mime === "image/webp" ? 0.95 : undefined;
  canvas.toBlob(
    (blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    },
    mime,
    quality,
  );
}
