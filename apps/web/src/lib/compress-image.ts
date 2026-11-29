/**
 * Shrink a phone photo before upload: modern phone cameras produce 4–8 MB
 * images, which is slow on mobile data. Resizing to 1600px and re-encoding
 * as WebP usually lands under 400 KB with no visible loss for a skin check.
 *
 * Falls back to the original file if anything is unsupported.
 */
const MAX_SIDE = 1600;
const QUALITY = 0.85;

export async function compressImage(file: File): Promise<File> {
  if (typeof createImageBitmap !== "function" || typeof OffscreenCanvas === "undefined") return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const canvas = new OffscreenCanvas(width, height);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const blob = await canvas.convertToBlob({ type: "image/webp", quality: QUALITY });
    // Keep whichever is smaller (tiny PNGs can grow when re-encoded).
    if (blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".webp", { type: "image/webp" });
  } catch {
    return file;
  }
}
