/**
 * Local Browser Analysis History Store (localStorage backed).
 * Stores ONLY completed backend inference results (never fake or partial records,
 * zero sensitive patient PII) with compact thumbnails to preserve browser quota.
 */

const HISTORY_KEY = 'derma_fed_analysis_history_v1';
const MAX_HISTORY_RECORDS = 24;

export function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        typeof item === 'object' &&
        typeof item.pred_code === 'string' &&
        Array.isArray(item.distances) &&
        item.distances.length === 7 &&
        typeof item.pred_dist === 'number'
    );
  } catch {
    return [];
  }
}

function persistHistory(records) {
  const trimmed = records.slice(0, MAX_HISTORY_RECORDS);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed));
    return trimmed;
  } catch {
    // If localStorage quota is tight, drop oldest items until it fits
    const copy = [...trimmed];
    while (copy.length > 1) {
      copy.pop();
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(copy));
        return copy;
      } catch {}
    }
    return trimmed;
  }
}

/**
 * Downscales an image data URI into a compact thumbnail for local browser storage
 * while keeping crisp preview fidelity when reopening records.
 */
export function buildCompactThumbnail(dataUrl, maxDim = 256) {
  return new Promise((resolve) => {
    if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width || maxDim;
        const h = img.naturalHeight || img.height || maxDim;
        const scale = Math.min(1, maxDim / Math.max(w, h));
        const tw = Math.max(1, Math.round(w * scale));
        const th = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement('canvas');
        canvas.width = tw;
        canvas.height = th;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, tw, th);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export async function saveAnalysisToHistory(analysisData) {
  if (
    !analysisData ||
    analysisData.status !== 'success' ||
    typeof analysisData.pred_code !== 'string' ||
    !Array.isArray(analysisData.distances) ||
    analysisData.distances.length !== 7
  ) {
    return loadHistory();
  }

  const thumb = await buildCompactThumbnail(analysisData.image_b64, 280);
  const recordId = analysisData.report_id
    ? `${analysisData.report_id}`
    : `REC-${Date.now()}-${analysisData.pred_class_idx ?? 0}`;

  const entry = {
    id: recordId,
    report_id: analysisData.report_id || recordId,
    filename: analysisData.filename || 'dermoscopic_specimen.jpg',
    timestamp: analysisData.timestamp || new Date().toISOString().slice(0, 19).replace('T', ' '),
    savedAtIso: new Date().toISOString(),
    pred_class_idx: analysisData.pred_class_idx,
    pred_code: analysisData.pred_code,
    pred_full: analysisData.pred_full,
    pred_dist: analysisData.pred_dist,
    relative_proximity: analysisData.relative_proximity ?? analysisData.relative_similarity,
    relative_similarity: analysisData.relative_proximity ?? analysisData.relative_similarity,
    separation_margin: analysisData.separation_margin,
    target_layer: analysisData.target_layer,
    distances: analysisData.distances,
    sorted_idxs: analysisData.sorted_idxs,
    rankings: analysisData.rankings,
    timings: analysisData.timings,
    engine_mode: analysisData.engine_mode || 'b5_baseline',
    is_dual_model: Boolean(analysisData.is_dual_model),
    ood_backbone_id: analysisData.ood_backbone_id || null,
    active_classifier_id: analysisData.active_classifier_id || null,
    model_metadata: analysisData.model_metadata || null,
    image_b64: thumb || analysisData.image_b64,
    status: 'success',
  };

  const existing = loadHistory().filter((r) => r.id !== entry.id);
  return persistHistory([entry, ...existing]);
}

export function deleteHistoryRecord(recordId) {
  const next = loadHistory().filter((r) => r.id !== recordId);
  return persistHistory(next);
}

export function clearAllHistory() {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {}
  return [];
}
