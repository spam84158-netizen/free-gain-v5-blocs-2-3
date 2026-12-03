/** Réduit une photo (max 1600 px, JPEG) avant l'envoi : les photos de téléphone font souvent 5 à 10 Mo et échouaient. */
export async function compressImage(file: File, max = 1600, quality = 0.82): Promise<File> {
  try {
    if (!file.type.startsWith("image/") || file.size < 300_000) return file;
    const bmp: ImageBitmap | HTMLImageElement = await (typeof createImageBitmap === "function" ? createImageBitmap(file) : Promise.reject()).catch(async () => {
      const url = URL.createObjectURL(file);
      try { return await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; }); } finally { URL.revokeObjectURL(url); }
    });
    const bw = bmp instanceof HTMLImageElement ? bmp.naturalWidth : (bmp as ImageBitmap).width;
    const bh = bmp instanceof HTMLImageElement ? bmp.naturalHeight : (bmp as ImageBitmap).height;
    const k = Math.min(1, max / Math.max(bw, bh));
    const w = Math.round(bw * k), h = Math.round(bh * k);
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const ctx = c.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bmp, 0, 0, w, h);
    const blob: Blob | null = await new Promise((r) => c.toBlob(r, "image/jpeg", quality));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch { return file; }
}
