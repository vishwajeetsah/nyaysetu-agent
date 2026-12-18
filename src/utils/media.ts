export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function readBlobAsBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIdx = result.indexOf(",");
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.readAsDataURL(blob);
  });
}

export async function prepareNoticeFile(file: File): Promise<{
  mimeType: string;
  base64Data: string;
  sizeBytes: number;
  previewUrl?: string;
}> {
  if (file.type === "application/pdf") {
    const base64Data = await readBlobAsBase64(file);
    return {
      mimeType: "application/pdf",
      base64Data,
      sizeBytes: file.size,
    };
  }

  // Compress large camera photos while keeping notice text legible.
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image"));
      el.src = objectUrl;
    });

    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    if (scale === 1 && file.size <= 1.2 * 1024 * 1024) {
      const base64Data = await readBlobAsBase64(file);
      return {
        mimeType: file.type || "image/jpeg",
        base64Data,
        sizeBytes: file.size,
        previewUrl: `data:${file.type || "image/jpeg"};base64,${base64Data}`,
      };
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      const base64Data = await readBlobAsBase64(file);
      return {
        mimeType: file.type || "image/jpeg",
        base64Data,
        sizeBytes: file.size,
        previewUrl: `data:${file.type || "image/jpeg"};base64,${base64Data}`,
      };
    }

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const outMime = "image/jpeg";
    const dataUrl = canvas.toDataURL(outMime, 0.86);
    const base64Data = dataUrl.slice(dataUrl.indexOf(",") + 1);
    const approxBytes = Math.floor((base64Data.length * 3) / 4);

    return {
      mimeType: outMime,
      base64Data,
      sizeBytes: approxBytes,
      previewUrl: dataUrl,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
