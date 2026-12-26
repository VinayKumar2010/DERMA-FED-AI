/**
 * Shared Client-Side Technical Validation & Advisory Image Quality Helpers
 * Aligns Home and Analyze validation behavior with backend router.py safeguards.
 */

export const SUPPORTED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/jpg',
];

export const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024;
export const MIN_IMAGE_DIMENSION_PX = 128;

/**
 * Synchronous container validation prior to previewing or uploading a File object.
 * @returns {{ valid: boolean, error: string|null }}
 */
export function validateClientImageFile(file) {
  if (!file) {
    return { valid: false, error: 'Please select a valid image file.' };
  }
  if (typeof file.size === 'number' && file.size === 0) {
    return {
      valid: false,
      error: 'Uploaded image file is empty (0 bytes). Please choose a valid JPEG, PNG, or WEBP dermoscopic image.',
    };
  }
  if (file.type && !SUPPORTED_IMAGE_MIME_TYPES.includes(file.type.toLowerCase())) {
    return {
      valid: false,
      error: 'Unsupported image format. Please select a valid JPEG, PNG, or WEBP dermoscopic image.',
    };
  }
  if (typeof file.size === 'number' && file.size > MAX_IMAGE_UPLOAD_BYTES) {
    return {
      valid: false,
      error: 'Image file size exceeds the 10MB clinical upload limit.',
    };
  }
  return { valid: true, error: null };
}

/**
 * Validates decoded natural dimensions (>= 128x128 px) and computes purely advisory
 * clarity/luminance warnings without blocking dark skin tones or dermoscopic gel highlights.
 */
export function inspectLoadedImageQuality(imgEl) {
  const width = imgEl?.naturalWidth || imgEl?.width || 0;
  const height = imgEl?.naturalHeight || imgEl?.height || 0;

  if (!width || !height) {
    return {
      validResolution: false,
      error: 'Image could not be decoded cleanly. Please upload an uncorrupted JPEG, PNG, or WEBP scan.',
      width,
      height,
      advisories: [],
    };
  }

  if (Math.min(width, height) < MIN_IMAGE_DIMENSION_PX) {
    return {
      validResolution: false,
      error: `Image dimensions (${width}×${height} px) are below the minimum ${MIN_IMAGE_DIMENSION_PX}×${MIN_IMAGE_DIMENSION_PX} px requirement. Next step: use a suitable higher-resolution dermoscopic image.`,
      width,
      height,
      advisories: [],
    };
  }

  const advisories = [];
  if (Math.min(width, height) < 256) {
    advisories.push(`Resolution (${width}×${height} px) is below optimal 256×256 input size and will be upscaled.`);
  }

  try {
    const sampleSize = 96;
    const canvas = document.createElement('canvas');
    canvas.width = sampleSize;
    canvas.height = sampleSize;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (ctx) {
      ctx.drawImage(imgEl, 0, 0, sampleSize, sampleSize);
      const data = ctx.getImageData(0, 0, sampleSize, sampleSize).data;
      let lumSum = 0;
      let gradSum = 0;
      let darkCount = 0;
      let brightCount = 0;
      const totalPx = sampleSize * sampleSize;
      for (let i = 0; i < data.length; i += 4) {
        const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        lumSum += lum;
        if (lum < 20) darkCount++;
        if (lum > 245) brightCount++;
        if (i + 4 < data.length) {
          const nextLum = 0.299 * data[i + 4] + 0.587 * data[i + 5] + 0.114 * data[i + 6];
          gradSum += Math.abs(lum - nextLum);
        }
      }
      const meanLum = lumSum / totalPx;
      const clarity = gradSum / totalPx;
      if (clarity < 3.5) {
        advisories.push('Advisory: Image appears soft-focused or blurry; inspect specimen clarity before interpreting.');
      }
      if (meanLum < 45 || darkCount / totalPx > 0.65) {
        advisories.push('Advisory: Low image brightness (may reflect dark skin pigmentation or heavy vignetting).');
      }
      if (meanLum > 215 || brightCount / totalPx > 0.40) {
        advisories.push('Advisory: High brightness or surface glare (may reflect immersion gel specular highlights).');
      }
    }
  } catch {
    // Non-fatal advisory skip if canvas readback fails
  }

  return {
    validResolution: true,
    error: null,
    width,
    height,
    advisories,
  };
}
