import { ALLOWED_IMAGE_MIME_TYPES } from "./billValidation";

const MAX_DIMENSION = 1600;
const TARGET_MAX_BYTES = 1.5 * 1024 * 1024; // Keep well under 4 MB

/**
 * Resizes and compresses a JPG/PNG bill photo entirely in the browser.
 * Returns base64 data (without the data URL prefix) in memory only.
 */
export async function resizeImageForUpload(file) {
  if (!file || !ALLOWED_IMAGE_MIME_TYPES.includes(file.type)) {
    throw new Error("Please select a JPG or PNG image file.");
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);

    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;

    if (!width || !height) {
      throw new Error("Could not read image dimensions.");
    }

    if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
      const ratio = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
      width = Math.max(1, Math.round(width * ratio));
      height = Math.max(1, Math.round(height * ratio));
    }

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Browser image processing is unavailable.");
    }

    let currentWidth = width;
    let currentHeight = height;
    let quality = 0.82;
    let dataUrl = "";
    let approxBytes = Infinity;

    for (let attempt = 0; attempt < 5; attempt++) {
      canvas.width = currentWidth;
      canvas.height = currentHeight;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, currentWidth, currentHeight);
      ctx.drawImage(img, 0, 0, currentWidth, currentHeight);

      dataUrl = canvas.toDataURL("image/jpeg", quality);
      const base64 = dataUrl.split(",")[1] || "";
      approxBytes = Math.ceil((base64.length * 3) / 4);

      if (approxBytes <= TARGET_MAX_BYTES) {
        return {
          base64,
          mimeType: "image/jpeg",
          sizeBytes: approxBytes,
          width: currentWidth,
          height: currentHeight,
        };
      }

      quality = Math.max(0.5, quality - 0.12);
      currentWidth = Math.max(640, Math.round(currentWidth * 0.8));
      currentHeight = Math.max(640, Math.round(currentHeight * 0.8));
    }

    const fallbackBase64 = dataUrl.split(",")[1] || "";
    const fallbackBytes = Math.ceil((fallbackBase64.length * 3) / 4);
    if (fallbackBytes > 3.5 * 1024 * 1024) {
      throw new Error("Image is still too large after resizing. Try a smaller photo.");
    }

    return {
      base64: fallbackBase64,
      mimeType: "image/jpeg",
      sizeBytes: fallbackBytes,
      width: currentWidth,
      height: currentHeight,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load the selected image."));
    img.src = src;
  });
}
