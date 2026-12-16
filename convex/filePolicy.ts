export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const TRASH_RETENTION_DAYS = 30;
export const TRASH_RETENTION_MS = TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000;
export const MAX_FILE_NAME_LENGTH = 120;
export const UPLOAD_ACCEPT = ".pdf,.csv,.png,.jpg,.jpeg";

const formats = {
  pdf: { type: "pdf", mime: "application/pdf" },
  csv: { type: "csv", mime: "text/csv" },
  png: { type: "image", mime: "image/png" },
  jpg: { type: "image", mime: "image/jpeg" },
  jpeg: { type: "image", mime: "image/jpeg" },
} as const;

export type FileFormat = (typeof formats)[keyof typeof formats];

export function getFormat(fileName: string): FileFormat | undefined {
  const extension = fileName.split(".").at(-1)?.toLowerCase();
  if (!extension || !fileName.includes(".") || !Object.prototype.hasOwnProperty.call(formats, extension)) {
    return undefined;
  }
  return formats[extension as keyof typeof formats];
}

export function cleanFileName(name: string) {
  return name.trim().replace(/[\u0000-\u001f\u007f/\\]/g, "-");
}

export function defaultUploadName(name: string) {
  const extension = name.slice(name.lastIndexOf("."));
  const stem = name.slice(0, -extension.length);
  const clipped = stem.slice(0, MAX_FILE_NAME_LENGTH - extension.length);
  // A byte-safe upload header needs complete Unicode characters.
  return clipped.replace(/[\uD800-\uDBFF]$/, "") + extension;
}

export function matchesFileContent(bytes: Uint8Array, format: FileFormat) {
  const startsWith = (signature: number[]) => signature.every((byte, i) => bytes[i] === byte);

  switch (format.mime) {
    case "application/pdf": {
      const header = new TextDecoder().decode(bytes.subarray(0, 8));
      const trailer = new TextDecoder().decode(bytes.subarray(-1024));
      return /^%PDF-[12]\.\d/.test(header) && /%%EOF\s*$/.test(trailer);
    }
    case "image/png":
      return bytes.length >= 45 &&
        startsWith([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82]) &&
        new TextDecoder().decode(bytes.subarray(-8, -4)) === "IEND";
    case "image/jpeg":
      return bytes.length >= 8 && startsWith([255, 216, 255]) &&
        bytes.at(-2) === 255 && bytes.at(-1) === 217;
    case "text/csv":
      try {
        const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
        return Boolean(text.trim()) && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text);
      } catch {
        return false;
      }
  }
}
