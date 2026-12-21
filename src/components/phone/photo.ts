/** The longest side a photo keeps: plenty for a page, a fraction of a phone camera's bytes. */
const LONGEST = 2400;

/**
 * Makes a photo from the phone's camera or library small enough for a page: a JPEG at most
 * 2400 pixels on its longest side. A smaller picture, or one the web view can't draw, stays
 * as it is.
 */
export async function shrinkPhoto(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return file;
  }
  const scale = LONGEST / Math.max(bitmap.width, bitmap.height);
  if (scale >= 1) {
    bitmap.close();
    return file;
  }
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((done) =>
    canvas.toBlob(done, "image/jpeg", 0.85),
  );
  if (!blob) return file;
  const dot = file.name.lastIndexOf(".");
  const stem = dot > 0 ? file.name.slice(0, dot) : file.name || "image";
  return new File([blob], `${stem}.jpg`, { type: "image/jpeg" });
}
