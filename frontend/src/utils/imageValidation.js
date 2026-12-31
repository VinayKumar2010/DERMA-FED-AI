/**
 * Shared Client-Side Image Validation & Advisory Image Quality Helpers
 * Aligns Home and Analyze validation behavior with backend router.py safeguards
 * using clear, plain-language guidance for end users.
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
 * @returns {{ valid: boolean, error: string|null, errorKind: string|null }}
 */
export function validateClientImageFile(file) {
  if (!file) {
    return {
      valid: false,
      errorKind: 'corrupted_image',
      error: "We couldn't read this image. Please choose another image and try again.",
    };
  }
  if (typeof file.size === 'number' && file.size === 0) {
    return {
      valid: false,
      errorKind: 'corrupted_image',
      error: "We couldn't read this image. Please choose another image and try again.",
    };
  }
  if (file.type && !SUPPORTED_IMAGE_MIME_TYPES.includes(file.type.toLowerCase())) {
    return {
      valid: false,
      errorKind: 'unsupported_format',
      error: "This file format isn't supported. Please upload a JPEG, PNG or WEBP image.",
    };
  }
  if (typeof file.size === 'number' && file.size > MAX_IMAGE_UPLOAD_BYTES) {
    return {
      valid: false,
      errorKind: 'file_too_large',
      error: 'This image is too large to upload. Please choose a smaller image and try again.',
    };
  }
  return { valid: true, error: null, errorKind: null };
}

/**
 * Validates decoded natural dimensions (>= 128x128 px) and computes purely advisory
 * clarity/luminance guidance without blocking dark skin tones or dermoscopic gel highlights.
 */
export function inspectLoadedImageQuality(imgEl) {
  const width = imgEl?.naturalWidth || imgEl?.width || 0;
  const height = imgEl?.naturalHeight || imgEl?.height || 0;

  if (!width || !height) {
    return {
      validResolution: false,
      errorKind: 'corrupted_image',
      error: "We couldn't read this image. Please choose another image and try again.",
      width,
      height,
      advisories: [],
    };
  }

  if (Math.min(width, height) < MIN_IMAGE_DIMENSION_PX) {
    return {
      validResolution: false,
      errorKind: 'low_resolution',
      error: 'This image is too small for reliable inspection. Please upload a clearer, higher-resolution image.',
      width,
      height,
      advisories: [],
    };
  }

  const advisories = [];
  if (Math.min(width, height) < 256) {
    advisories.push('Image resolution is modest and will be gently upscaled for inspection.');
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
        advisories.push('Tip: The photo looks slightly soft-focused; a sharper image may improve clarity.');
      }
      if (meanLum < 45 || darkCount / totalPx > 0.65) {
        advisories.push('Tip: Low image brightness detected (normal for darker skin tones or shadowed areas).');
      }
      if (meanLum > 215 || brightCount / totalPx > 0.40) {
        advisories.push('Tip: Bright lighting or surface glare detected; check that the lesion stays clearly visible.');
      }
    }
  } catch {
    // Non-fatal advisory skip if canvas readback fails
  }

  return {
    validResolution: true,
    error: null,
    errorKind: null,
    width,
    height,
    advisories,
  };
}
