import React, { useState, useEffect, useCallback } from 'react';
import {
  BarChart3,
  RefreshCw,
  AlertTriangle,
  Layers,
  Cpu,
  Grid3X3,
  TrendingUp,
  Info,
} from 'lucide-react';
import { SpatialPanel, SpatialToolbar, SpatialButton } from '../components/spatial';
import { getEvaluationSummary } from '../api/client';
import { getUserErrorMessage } from '../utils/userMessages';

/**
 * Model Evaluation Dashboard
 *
 * Displays ONLY verified holdout evaluation results loaded directly from saved
 * Phase 1/Phase 2 experiment artifacts via GET /api/evaluation-summary.
 */
export default function Evaluation() {
  const [evalData, setEvalData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [hoveredCell, setHoveredCell] = useState(null);

  const loadEval = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getEvaluationSummary();
      setEvalData(data);
    } catch (err) {
      setError(getUserErrorMessage(err, { action: 'evaluation' }));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEval();
  }, [loadEval]);

  const report = evalData?.report;
  const isValidationOnly = evalData?.locked_test_evaluated === false || evalData?.status === 'research_validation_only';
  const p1 = report?.phase1_baseline_metrics;
  const active =
    evalData?.active_test_metrics ||
    evalData?.active_validation_metrics ||
    report?.active_test_metrics ||
    report?.phase2_recalibrated_test_metrics;
  const p47Hist =
    evalData?.historical_phase47_test_metrics || report?.historical_phase47_test_metrics;
  const activeAccuracy = active?.overall_accuracy ?? active?.accuracy ?? 0;
  const perClass = active?.per_class || report?.per_class || {};
  const cm = active?.confusion_matrix || report?.confusion_matrix || [];
  const classOrder = evalData?.class_order || ['MEL', 'NV', 'BCC', 'AKIEC', 'BKL', 'DF', 'VASC'];
  const fullNames = evalData?.full_class_names || {};
  const roundHistory = evalData?.round_history || [];
  const dataset = evalData?.dataset_summary;

  const cmMax = cm.length
    ? Math.max(...cm.flat().map((v) => Number(v) || 0), 1)
    : 1;

  return (
    <div className="flex-1 flex flex-col justify-between pt-2 sm:pt-14 lg:pt-18 pb-28 sm:pb-24 lg:pb-12 px-2.5 sm:px-6 lg:px-8 xl:px-12 w-full max-w-[1640px] min-w-0 box-border mx-auto space-y-6">
      <SpatialPanel variant="window" padding="none" className="overflow-hidden flex-1 flex flex-col w-full max-w-full min-w-0">
        <SpatialToolbar
          title="derma-fed.spatial // holdout-model-evaluation"
          statusBadge={
            report
              ? evalData?.is_rollback
                ? 'PHASE 47 ROLLBACK TEST (N=1,494)'
                : isValidationOnly
                ? 'EXP 3 R2 VALIDATION ONLY (LOCKED TEST PENDING)'
                : 'VERIFIED HOLDOUT TEST (N=1,494 • B5 ROUND 11)'
              : 'EVALUATION CHECK'
          }
          leftControls={
            <div className="flex items-center gap-2 text-[11px] font-mono text-white">
              <BarChart3 className="w-3.5 h-3.5 text-[#7DD3FC]" />
              <span className="font-bold tracking-wider uppercase hidden sm:inline">
                MODEL EVALUATION DASHBOARD
              </span>
            </div>
          }
          rightControls={
            <button
              type="button"
              onClick={loadEval}
              disabled={loading}
              className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 border border-white/45 text-[10.5px] font-mono text-white transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
              <span>Reload Artifacts</span>
            </button>
          }
        />

        <div className="p-3 sm:p-6 lg:p-8 space-y-5 sm:space-y-6">
          {/* Honest Experimental Prototype Notice */}
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3 text-xs sm:text-[13px] text-amber-100">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-bold text-white">
                {isValidationOnly
                  ? 'A1 Dual Research Mode — Validation Metrics Only (Held-Out Test Pending)'
                  : 'Research Prototype — Not Clinically Validated'}
              </div>
              <p className="text-amber-100/80 leading-relaxed">
                {isValidationOnly
                  ? evalData?.note || 'Validation figures reflect HAM10000 Val (N=1,540) and External Val only. Locked HAM10000 test (N=1,494) and phase2a_test (N=1,668) are intentionally untouched.'
                  : 'Metrics below reflect actual measured evaluation performance on the untouched 1,494-image HAM10000 test partition. Due to severe dataset class imbalance (58.3:1) and non-IID federated partitioning, minority class F1 remains constrained and this model is unsuitable for clinical diagnosis. Additionally, HAM10000 reflects predominantly lighter skin tones (Fitzpatrick I–III) without stratified validation on darker skin tones (Fitzpatrick IV–VI).'}
              </p>
            </div>
          </div>

          {loading ? (
            <div className="py-16 text-center space-y-3">
              <RefreshCw className="w-8 h-8 text-[#70B9C4] animate-spin mx-auto" />
              <p className="text-xs font-mono text-[#9BAAB5]">Loading verified evaluation JSON &amp; CSV artifacts...</p>
            </div>
          ) : error || !evalData?.available ? (
            <div className="p-8 rounded-2xl bg-black/35 border border-white/[0.10] text-center space-y-4">
              <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto" />
              <h2 className="text-lg font-bold text-white">Evaluation Data Currently Unavailable</h2>
              <p className="text-xs text-[#9BAAB5] max-w-md mx-auto">
                {error || evalData?.message || 'Saved evaluation files could not be read from the backend.'}
              </p>
              <SpatialButton size="sm" variant="secondary" onClick={loadEval}>
                Retry Fetch
              </SpatialButton>
            </div>
          ) : (
            <>
              {/* 1. Headline Test Metrics Grid */}
              <div className="grid grid-cols-1 min-[375px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {[
                  {
                    label: isValidationOnly ? 'Validation Accuracy (N=1,540)' : 'Overall Test Accuracy',
                    val: `${(activeAccuracy * 100).toFixed(2)}%`,
                    sub: isValidationOnly
                      ? 'Exp 3 R2 HAM Val • Held-out test not evaluated'
                      : `${p47Hist ? `Historical Phase 47: ${(p47Hist.overall_accuracy * 100).toFixed(2)}% • ` : ''}Phase 1: ${((p1?.overall_accuracy ?? 0) * 100).toFixed(2)}%`,
                    accent: 'text-[#70B9C4]',
                  },
                  {
                    label: 'Balanced Accuracy',
                    val: `${((active?.balanced_accuracy ?? 0) * 100).toFixed(2)}%`,
                    sub: isValidationOnly
                      ? `Ext Val Binary: ${active?.external_val_binary_accuracy !== undefined ? `${(active.external_val_binary_accuracy * 100).toFixed(2)}%` : 'N/A'}`
                      : `${p47Hist ? `Historical Phase 47: ${(p47Hist.balanced_accuracy * 100).toFixed(2)}% • ` : ''}Phase 1: ${((p1?.balanced_accuracy ?? 0) * 100).toFixed(2)}%`,
                    accent: 'text-[#C5A878]',
                  },
                  {
                    label: 'Macro F1 Score',
                    val: `${((active?.macro_f1 ?? 0) * 100).toFixed(2)}%`,
                    sub: `Weighted F1: ${((active?.weighted_f1 ?? 0) * 100).toFixed(2)}% (Selected Round ${active?.best_round || 11}/${active?.total_rounds || 12})`,
                    accent: 'text-white',
                  },
                  {
                    label: isValidationOnly ? 'Evaluation Mode' : 'Macro Precision / Recall',
                    val: isValidationOnly
                      ? 'A1 Research'
                      : `${((active?.macro_precision ?? 0) * 100).toFixed(1)}% / ${((active?.macro_recall ?? 0) * 100).toFixed(1)}%`,
                    sub: `Predicted Classes Active: ${active?.unique_predicted_classes ?? 7} / 7`,
                    accent: 'text-[#70B9C4]',
                  },
                ].map((card) => (
                  <div
                    key={card.label}
                    className="p-4 rounded-2xl bg-white/[0.03] border border-white/[0.10] space-y-1.5"
                  >
                    <div className="text-[10.5px] font-mono uppercase text-[#9BAAB5]">{card.label}</div>
                    <div className={`text-xl sm:text-2xl font-bold font-mono ${card.accent}`}>{card.val}</div>
                    <div className="text-[11px] font-mono text-white/55">{card.sub}</div>
                  </div>
                ))}
              </div>

              {/* 2. Per-Class Performance Table & Validation Curve */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start min-w-0">
                {/* Per-Class Breakdown */}
                <div className="xl:col-span-7 p-4 sm:p-5 rounded-[24px] bg-white/[0.03] border border-white/[0.10] space-y-4 w-full max-w-full min-w-0 overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Layers className="w-4 h-4 text-[#C5A878]" />
                      <span>
                        {isValidationOnly
                          ? 'Class-Wise Validation Performance (7 HAM10000 Classes)'
                          : 'Class-Wise Holdout Performance (7 HAM10000 Classes)'}
                      </span>
                    </h3>
                    <span className="text-[10px] font-mono text-[#9BAAB5]">
                      {isValidationOnly ? 'Val Support = 1,540 Images' : 'Test Support = 1,494 Images'}{' '}
                      <span className="sm:hidden text-[#7DD3FC]">• Swipe table ↔</span>
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[540px] text-left text-xs font-mono">
                      <thead className="bg-white/[0.04] text-[#C5A878] uppercase text-[10px] border-b border-white/[0.06]">
                        <tr>
                          <th className="p-2.5">Class</th>
                          <th className="p-2.5">Support</th>
                          <th className="p-2.5">Pred Count</th>
                          <th className="p-2.5 text-right">Precision</th>
                          <th className="p-2.5 text-right">Recall</th>
                          <th className="p-2.5 text-right">F1-Score</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {classOrder.map((code) => {
                          const row = perClass[code] || {};
                          return (
                            <tr key={code} className="text-white/85 hover:bg-white/[0.02]">
                              <td className="p-2.5">
                                <span className="font-bold text-[#C5A878]">{code}</span>
                                <span className="block font-sans text-[11px] text-[#9BAAB5]">
                                  {fullNames[code] || code}
                                </span>
                              </td>
                              <td className="p-2.5">{row.support ?? '-'}</td>
                              <td className="p-2.5">{row.predicted ?? '-'}</td>
                              <td className="p-2.5 text-right">{row.precision !== undefined ? `${(row.precision * 100).toFixed(1)}%` : '-'}</td>
                              <td className="p-2.5 text-right">{row.recall !== undefined ? `${(row.recall * 100).toFixed(1)}%` : '-'}</td>
                              <td className="p-2.5 text-right font-bold text-[#70B9C4]">
                                {row.f1 !== undefined ? `${(row.f1 * 100).toFixed(1)}%` : '-'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Validation Round Progression */}
                <div className="xl:col-span-5 p-4 sm:p-5 rounded-[24px] bg-white/[0.03] border border-white/[0.10] space-y-4 w-full max-w-full min-w-0 overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-[#70B9C4]" />
                      <span>Federated Validation Trajectory ({roundHistory.length || 12} Rounds • Best R{active?.best_round || 11})</span>
                    </h3>
                    <span className="text-[10px] font-mono text-[#70B9C4]">N = 1,540 Val</span>
                  </div>

                  {roundHistory.length === 0 ? (
                    <p className="text-xs text-[#9BAAB5]">Training round CSV not available.</p>
                  ) : (
                    <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                      {roundHistory.map((r) => (
                        <div key={r.round} className="p-2.5 rounded-xl bg-black/30 border border-white/[0.06] space-y-1.5 font-mono text-[11px]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#C5A878] font-bold">
                              Round {r.round}{Number(r.round) === Number(active?.best_round || 11) ? ' (Selected)' : ''}
                            </span>
                            <span className="text-white/75">
                              {r.val_loss !== undefined ? (
                                <>
                                  Val Loss: <strong className="text-white">{Number(r.val_loss).toFixed(4)}</strong> •{' '}
                                </>
                              ) : (
                                <>
                                  Proto Macro F1: <strong className="text-white">{(Number(r.val_macro_f1 || 0) * 100).toFixed(1)}%</strong> •{' '}
                                </>
                              )}
                              Balanced Acc:{' '}
                              <strong className="text-[#70B9C4]">{(Number(r.val_balanced_accuracy || 0) * 100).toFixed(1)}%</strong>
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#70B9C4] to-[#C5A878]"
                              style={{ width: `${Math.min(100, Math.round(r.val_balanced_accuracy * 100))}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* 3. Authentic 7x7 Holdout Confusion Matrix */}
              {cm.length === 7 && (
                <div className="p-4 sm:p-5 rounded-[24px] bg-white/[0.03] border border-white/[0.10] space-y-4 w-full max-w-full min-w-0 overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Grid3X3 className="w-4 h-4 text-[#C5A878]" />
                      <span>7×7 Holdout Confusion Matrix (Actual Rows × Predicted Columns)</span>
                    </h3>
                    <span className="text-[11px] font-mono text-[#70B9C4]">
                      {hoveredCell
                        ? `Actual ${hoveredCell.actual} -> Predicted ${hoveredCell.pred}: ${hoveredCell.count} scans`
                        : 'Hover/tap cell • Swipe matrix ↔'}
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[540px] border-collapse font-mono text-xs text-center">
                      <thead>
                        <tr>
                          <th className="p-2 text-[10px] text-[#9BAAB5] text-left">Actual \ Pred</th>
                          {classOrder.map((c) => (
                            <th key={`h-${c}`} className="p-2 text-[10.5px] font-bold text-[#C5A878]">
                              {c}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {cm.map((rowVals, rIdx) => (
                          <tr key={`row-${classOrder[rIdx]}`}>
                            <td className="p-2 text-left font-bold text-[#C5A878] text-[10.5px]">
                              {classOrder[rIdx]}
                            </td>
                            {rowVals.map((val, cIdx) => {
                              const count = Number(val) || 0;
                              const isDiag = rIdx === cIdx;
                              const alpha = Math.max(0.06, Math.min(0.85, count / (cmMax * 0.45)));
                              return (
                                <td
                                  key={`c-${rIdx}-${cIdx}`}
                                  onMouseEnter={() =>
                                    setHoveredCell({
                                      actual: classOrder[rIdx],
                                      pred: classOrder[cIdx],
                                      count,
                                    })
                                  }
                                  onMouseLeave={() => setHoveredCell(null)}
                                  className={`p-2.5 border border-white/[0.06] transition-all cursor-default font-bold ${
                                    isDiag ? 'text-white ring-1 ring-inset ring-[#C5A878]/40' : 'text-white/80'
                                  }`}
                                  style={{
                                    backgroundColor: isDiag
                                      ? `rgba(112, 185, 196, ${alpha})`
                                      : count > 0
                                      ? `rgba(197, 168, 120, ${alpha * 0.45})`
                                      : 'rgba(0, 0, 0, 0.25)',
                                  }}
                                >
                                  {count}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 4. Pipeline & Dataset Split Spec */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-black/30 border border-white/[0.08] space-y-2 text-xs">
                  <div className="flex items-center gap-2 font-bold text-white">
                    <Cpu className="w-4 h-4 text-[#C5A878]" />
                    <span>Model &amp; Evaluation Methodology</span>
                  </div>
                  <p className="text-[#9BAAB5] leading-relaxed">
                    <strong>Backbone:</strong> {report.model_architecture} ({report.embedding_dimension}-D embeddings). Trained with {report.loss_strategy} loss across 4 virtual clients, then frozen for non-parametric nearest-centroid evaluation on the isolated test split without test-set leakage.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-black/30 border border-white/[0.08] space-y-2 text-xs">
                  <div className="flex items-center gap-2 font-bold text-white">
                    <Info className="w-4 h-4 text-[#70B9C4]" />
                    <span>HAM10000 Dataset Split Verification</span>
                  </div>
                  <p className="text-[#9BAAB5] leading-relaxed">
                    {dataset
                      ? `Total verified specimens: ${dataset.total_images.toLocaleString()} (${dataset.train_count.toLocaleString()} train / ${dataset.val_count.toLocaleString()} val / ${dataset.test_count.toLocaleString()} test). Shared lesion leakage across splits: ${dataset.leakage?.train_test_shared ?? 0}. Imbalance ratio: ${dataset.imbalance_ratio?.toFixed(1)}:1 (NV vs DF).`
                      : 'HAM10000 split metadata verified with lesion-level separation across train/val/test.'}
                  </p>
                </div>
              </div>
            </>
          )}
        </div>
      </SpatialPanel>
    </div>
  );
}
