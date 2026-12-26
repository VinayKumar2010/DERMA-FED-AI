import React, { useState, useMemo } from 'react';
import {
  History as HistoryIcon,
  Search,
  Trash2,
  Eye,
  Sparkles,
  FileText,
  ScanEye,
  AlertTriangle,
  CheckCircle2,
  Database,
} from 'lucide-react';
import { SpatialPanel, SpatialButton, SpatialToolbar } from '../components/spatial';

const HAM10000_FILTERS = ['ALL', 'MEL', 'NV', 'BCC', 'AKIEC', 'BKL', 'DF', 'VASC'];

export default function History({
  historyItems = [],
  onOpenRecord,
  onDeleteRecord,
  onClearHistory,
  setActiveTab,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [confirmClear, setConfirmClear] = useState(false);

  const getRiskBadge = (code) => {
    switch (code) {
      case 'MEL':
        return { label: 'HIGH PRIORITY', color: 'text-rose-400 bg-rose-500/15 border-rose-500/30' };
      case 'BCC':
        return { label: 'ELEVATED', color: 'text-amber-400 bg-amber-500/15 border-amber-500/30' };
      case 'AKIEC':
        return { label: 'MODERATE', color: 'text-yellow-400 bg-yellow-500/15 border-yellow-500/30' };
      default:
        return { label: 'LOW / BENIGN', color: 'text-[#70B9C4] bg-[#70B9C4]/15 border-[#70B9C4]/30' };
    }
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return historyItems.filter((item) => {
      if (classFilter !== 'ALL' && item.pred_code !== classFilter) {
        return false;
      }
      if (!q) return true;
      return (
        (item.filename || '').toLowerCase().includes(q) ||
        (item.pred_code || '').toLowerCase().includes(q) ||
        (item.pred_full || '').toLowerCase().includes(q) ||
        (item.report_id || '').toLowerCase().includes(q) ||
        (item.timestamp || '').toLowerCase().includes(q)
      );
    });
  }, [historyItems, searchQuery, classFilter]);

  return (
    <div className="flex-1 flex flex-col justify-between pt-16 sm:pt-24 lg:pt-24 pb-28 sm:pb-24 lg:pb-12 px-2.5 sm:px-6 lg:px-8 xl:px-12 w-full max-w-[1640px] mx-auto space-y-6">
      <SpatialPanel variant="window" padding="none" className="overflow-hidden flex-1 flex flex-col">
        <SpatialToolbar
          title="derma-fed.spatial // analysis-history"
          statusBadge={`${historyItems.length} LOCAL RECORD${historyItems.length === 1 ? '' : 'S'}`}
          leftControls={
            <div className="flex items-center gap-2 text-[11px] font-mono text-[#E8EEF2]">
              <HistoryIcon className="w-3.5 h-3.5 text-[#C5A878]" />
              <span className="font-bold tracking-wider uppercase hidden sm:inline">
                LOCAL BROWSER HISTORY
              </span>
            </div>
          }
          rightControls={
            historyItems.length > 0 && (
              <div className="flex items-center gap-2">
                {confirmClear ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onClearHistory();
                        setConfirmClear(false);
                      }}
                      className="px-3 py-1 rounded-full bg-rose-500/25 border border-rose-500/50 text-rose-200 text-[10.5px] font-mono font-bold hover:bg-rose-500/35 transition-colors cursor-pointer"
                    >
                      Confirm Clear All
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/[0.12] text-white/70 text-[10.5px] font-mono cursor-pointer"
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 text-[10.5px] font-mono transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Clear History</span>
                  </button>
                )}
              </div>
            )
          }
        />

        <div className="p-4 sm:p-6 lg:p-8 space-y-6 flex-1">
          {/* Local Browser Storage Disclosure */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-[#70B9C4]/10 border border-[#70B9C4]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-start sm:items-center gap-2.5 text-[#E8EEF2]">
              <Database className="w-4 h-4 text-[#70B9C4] shrink-0 mt-0.5 sm:mt-0" />
              <span>
                <strong>Local Browser Storage Only:</strong> Completed analyses are saved ephemerally in your browser{' '}
                <code className="text-[#C5A878] font-mono">localStorage</code> for quick review. No central patient database or external server storage is used.
              </span>
            </div>
            <span className="text-[10px] font-mono text-[#70B9C4] shrink-0 uppercase">
              Privacy-First Cache
            </span>
          </div>

          {historyItems.length === 0 ? (
            <div className="py-14 sm:py-20 text-center max-w-lg mx-auto space-y-5">
              <div className="w-18 h-18 rounded-full bg-white/[0.04] border border-white/[0.12] mx-auto flex items-center justify-center text-[#C5A878]">
                <HistoryIcon className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <h2 className="text-xl sm:text-2xl font-bold text-white font-display">
                  No Saved Analyses Yet
                </h2>
                <p className="text-xs sm:text-sm text-[#9BAAB5] leading-relaxed">
                  Run a real MobileViT prototype inference on the Analyze Image page and completed results will appear here automatically.
                </p>
              </div>
              <SpatialButton
                variant="teal"
                size="md"
                icon={ScanEye}
                onClick={() => setActiveTab('analyze')}
              >
                Analyze Dermoscopic Image
              </SpatialButton>
            </div>
          ) : (
            <>
              {/* Search & Class Filter Toolbar */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-[#9BAAB5] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search filename, class code, requisition ID..."
                    aria-label="Search analysis history"
                    className="w-full pl-10 pr-4 py-2.5 rounded-full bg-black/35 border border-white/[0.12] focus:border-[#C5A878]/60 text-xs sm:text-sm text-white placeholder-[#9BAAB5]/70 outline-none"
                  />
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  {HAM10000_FILTERS.map((code) => {
                    const active = classFilter === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => setClassFilter(code)}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-mono transition-colors cursor-pointer shrink-0 border ${
                          active
                            ? 'bg-[#C5A878]/25 border-[#C5A878]/60 text-white font-bold'
                            : 'bg-white/[0.04] border-white/[0.08] text-[#9BAAB5] hover:text-white'
                        }`}
                      >
                        {code}
                      </button>
                    );
                  })}
                </div>
              </div>

              {filteredItems.length === 0 ? (
                <div className="p-8 rounded-2xl bg-black/25 border border-white/[0.08] text-center space-y-2">
                  <AlertTriangle className="w-6 h-6 text-[#C5A878] mx-auto" />
                  <p className="text-sm text-white font-semibold">No matching history records</p>
                  <p className="text-xs text-[#9BAAB5]">Try clearing your search filter or selecting ALL classes.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredItems.map((item) => {
                    const badge = getRiskBadge(item.pred_code);
                    const prox = item.relative_proximity ?? item.relative_similarity;
                    return (
                      <div
                        key={item.id}
                        className="p-4 rounded-[22px] bg-white/[0.03] border border-white/[0.10] hover:border-[#C5A878]/40 transition-all flex flex-col justify-between gap-4"
                      >
                        <div className="flex items-start gap-3.5">
                          <div className="w-20 h-20 rounded-2xl overflow-hidden bg-[#071521] border border-white/[0.12] shrink-0 flex items-center justify-center">
                            {item.image_b64 ? (
                              <img
                                src={item.image_b64}
                                alt={item.filename}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <ScanEye className="w-6 h-6 text-[#9BAAB5]" />
                            )}
                          </div>

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <span className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded-full border ${badge.color}`}>
                                {badge.label}
                              </span>
                              <button
                                type="button"
                                onClick={() => onDeleteRecord(item.id)}
                                title="Delete this record"
                                aria-label={`Delete ${item.filename}`}
                                className="p-1.5 rounded-full text-white/45 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <h3 className="text-[14.5px] font-bold text-white leading-tight truncate">
                              {item.pred_full} <span className="text-[#C5A878] font-mono text-xs">({item.pred_code})</span>
                            </h3>

                            <div className="text-[10.5px] font-mono text-[#9BAAB5] truncate">
                              {item.filename}
                            </div>
                            <div className="text-[10px] font-mono text-white/50">
                              {item.timestamp} • {item.report_id}
                            </div>
                          </div>
                        </div>

                        {/* Verified Backend Metrics Row */}
                        <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-black/35 border border-white/[0.06] text-center font-mono text-[10.5px]">
                          <div>
                            <div className="text-[9px] text-[#9BAAB5] uppercase">Nearest d</div>
                            <div className="text-white font-bold">
                              {item.pred_dist < 0.001 ? item.pred_dist.toExponential(2) : item.pred_dist.toFixed(4)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[9px] text-[#70B9C4] uppercase">Proximity</div>
                            <div className="text-[#70B9C4] font-bold">
                              {prox !== undefined ? `${Number(prox).toFixed(1)}%` : 'N/A'}
                            </div>
                          </div>
                          <div>
                            <div className="text-[9px] text-[#C5A878] uppercase">Margin Δd</div>
                            <div className="text-[#C5A878] font-bold">
                              +{typeof item.separation_margin === 'number' ? item.separation_margin.toFixed(4) : '0.0000'}
                            </div>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="grid grid-cols-3 gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => onOpenRecord(item, 'analyze')}
                            className="flex items-center justify-center gap-1 py-2 px-2 rounded-xl bg-[#C5A878]/20 hover:bg-[#C5A878]/30 border border-[#C5A878]/40 text-white text-[11px] font-semibold transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 text-[#C5A878]" />
                            <span>Open</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenRecord(item, 'explainability')}
                            className="flex items-center justify-center gap-1 py-2 px-2 rounded-xl bg-[#70B9C4]/15 hover:bg-[#70B9C4]/25 border border-[#70B9C4]/35 text-[#70B9C4] text-[11px] font-semibold transition-colors cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Grad-CAM</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenRecord(item, 'report')}
                            className="flex items-center justify-center gap-1 py-2 px-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-white/85 text-[11px] font-semibold transition-colors cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Report</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </SpatialPanel>
    </div>
  );
}
