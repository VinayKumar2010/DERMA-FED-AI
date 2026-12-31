import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  History as HistoryIcon,
  Search,
  Trash2,
  ScanEye,
  AlertTriangle,
  Database,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { SpatialPanel, SpatialButton, SpatialToolbar } from '../components/spatial';
import {
  fetchUserHistory,
  deleteUserHistoryItem,
  clearUserHistory,
} from '../api/client';
import { getUserErrorMessage } from '../utils/userMessages';

const HAM10000_FILTERS = ['ALL', 'MEL', 'NV', 'BCC', 'AKIEC', 'BKL', 'DF', 'VASC'];
const PAGE_SIZE = 12;

function formatDate(iso) {
  if (!iso) return 'Unknown date';
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return String(iso);
    return dt.toLocaleString();
  } catch {
    return String(iso);
  }
}

export default function History({
  user,
  setActiveTab,
  onHistoryCountChange,
}) {
  const [items, setItems] = useState([]);
  const [offset, setOffset] = useState(0);
  const [pagination, setPagination] = useState({ limit: PAGE_SIZE, offset: 0, total: 0, has_more: false });
  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [clearingAll, setClearingAll] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [error, setError] = useState('');

  const loadHistoryPage = useCallback(async (nextOffset = 0) => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchUserHistory({ limit: PAGE_SIZE, offset: nextOffset });
      const nextItems = Array.isArray(data?.items) ? data.items : [];
      const nextPagination = data?.pagination || {
        limit: PAGE_SIZE,
        offset: nextOffset,
        total: nextItems.length,
        has_more: false,
      };
      setItems(nextItems);
      setPagination(nextPagination);
      setOffset(nextOffset);
      setConfirmDeleteId(null);
      if (onHistoryCountChange) {
        onHistoryCountChange(Number(nextPagination.total || 0));
      }
    } catch (err) {
      setError(getUserErrorMessage(err, { action: 'history' }));
    } finally {
      setLoading(false);
    }
  }, [onHistoryCountChange]);

  useEffect(() => {
    loadHistoryPage(0);
  }, [loadHistoryPage, user?.id]);

  const handleDeleteRecord = async (recordId) => {
    setBusyId(recordId);
    setError('');
    try {
      await deleteUserHistoryItem(recordId);
      const nextOffset = items.length === 1 && offset >= PAGE_SIZE ? offset - PAGE_SIZE : offset;
      await loadHistoryPage(nextOffset);
    } catch (err) {
      setError(getUserErrorMessage(err, { action: 'history' }));
    } finally {
      setBusyId(null);
    }
  };

  const handleClearAll = async () => {
    setClearingAll(true);
    setError('');
    try {
      await clearUserHistory();
      setConfirmClear(false);
      await loadHistoryPage(0);
    } catch (err) {
      setError(getUserErrorMessage(err, { action: 'history' }));
    } finally {
      setClearingAll(false);
    }
  };

  const getRiskBadge = (code) => {
    switch (code) {
      case 'MEL':
        return { label: 'HIGH PRIORITY', color: 'text-rose-300 bg-rose-500/15 border-rose-500/35' };
      case 'BCC':
        return { label: 'ELEVATED', color: 'text-amber-300 bg-amber-500/15 border-amber-500/35' };
      case 'AKIEC':
        return { label: 'MODERATE', color: 'text-yellow-300 bg-yellow-500/15 border-yellow-500/35' };
      default:
        return { label: 'LOW / BENIGN', color: 'text-[#70B9C4] bg-[#70B9C4]/15 border-[#70B9C4]/35' };
    }
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (classFilter !== 'ALL' && item.pred_code !== classFilter) {
        return false;
      }
      if (!q) return true;
      return (
        (item.filename || '').toLowerCase().includes(q) ||
        (item.pred_code || '').toLowerCase().includes(q) ||
        (item.pred_full || '').toLowerCase().includes(q) ||
        (item.report_id || '').toLowerCase().includes(q) ||
        (item.created_at || '').toLowerCase().includes(q)
      );
    });
  }, [items, searchQuery, classFilter]);

  return (
    <div className="flex-1 flex flex-col justify-between pt-20 sm:pt-[86px] pb-8 px-3 sm:px-6 lg:px-8 xl:px-12 w-full max-w-[1640px] mx-auto space-y-6">
      <SpatialPanel variant="window" padding="none" className="overflow-hidden flex-1 flex flex-col">
        <SpatialToolbar
          title="derma-fed.spatial // analysis-history"
          statusBadge={`${pagination.total} ACCOUNT RECORD${pagination.total === 1 ? '' : 'S'}`}
          leftControls={
            <div className="flex items-center gap-2 text-[11px] font-mono text-[#E8EEF2]">
              <HistoryIcon className="w-3.5 h-3.5 text-[#C5A878]" />
              <span className="font-bold tracking-wider uppercase hidden sm:inline">
                ACCOUNT ANALYSIS HISTORY
              </span>
            </div>
          }
          rightControls={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => loadHistoryPage(offset)}
                disabled={loading}
                className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/25 text-white text-[10.5px] font-mono transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
              {pagination.total > 0 && (
                confirmClear ? (
                  <>
                    <button
                      type="button"
                      disabled={clearingAll}
                      onClick={handleClearAll}
                      className="px-3 py-1 rounded-full bg-rose-500/25 border border-rose-500/50 text-rose-200 text-[10.5px] font-mono font-bold hover:bg-rose-500/35 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {clearingAll ? 'Clearing...' : 'Confirm Clear All'}
                    </button>
                    <button
                      type="button"
                      disabled={clearingAll}
                      onClick={() => setConfirmClear(false)}
                      className="px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/[0.12] text-white/80 text-[10.5px] font-mono cursor-pointer"
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-200 text-[10.5px] font-mono transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Clear History</span>
                  </button>
                )
              )}
            </div>
          }
        />

        <div className="p-4 sm:p-6 lg:p-8 space-y-6 flex-1">
          {/* Privacy-First Metadata Disclosure */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-[#70B9C4]/10 border border-[#70B9C4]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-start sm:items-center gap-2.5 text-[#E8EEF2]">
              <Database className="w-4 h-4 text-[#70B9C4] shrink-0 mt-0.5 sm:mt-0" />
              <span>
                <strong>Metadata-Only Account History ({user?.email || 'authenticated user'}):</strong> Records store only inference metadata and timestamps scoped strictly to your JWT user account. Original dermoscopic images are never stored on the server.
              </span>
            </div>
            <span className="text-[10px] font-mono text-[#70B9C4] shrink-0 uppercase">
              User-Isolated DB
            </span>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-rose-400/40 bg-rose-950/55 px-4 py-3 text-xs sm:text-sm text-rose-100"
            >
              <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
              <span className="break-words">{error}</span>
            </div>
          )}

          {loading ? (
            <div className="py-16 flex items-center justify-center gap-2.5 text-sm text-[#CFE8FF]">
              <RefreshCw className="w-4 h-4 animate-spin text-[#7DD3FC]" />
              <span>Loading your account analysis history...</span>
            </div>
          ) : pagination.total === 0 ? (
            <div className="py-14 sm:py-20 text-center max-w-lg mx-auto space-y-5">
              <div className="w-18 h-18 rounded-full bg-white/[0.04] border border-white/[0.12] mx-auto flex items-center justify-center text-[#C5A878]">
                <HistoryIcon className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <h2 className="text-xl sm:text-2xl font-bold text-white font-display">
                  No Saved Analyses Yet
                </h2>
                <p className="text-xs sm:text-sm text-[#CFE8FF]/85 leading-relaxed">
                  Run a dermoscopic lesion inference while signed in and your non-image result metadata will appear here automatically.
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
                  <Search className="w-4 h-4 text-[#BAE6FD]/70 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="history-search"
                    name="history_search"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter page by filename, class, requisition ID..."
                    aria-label="Filter analysis history"
                    className="w-full pl-10 pr-4 py-2.5 rounded-full bg-black/35 border border-white/[0.15] focus:border-[#38BDF8] text-xs sm:text-sm text-white placeholder-[#CFE8FF]/60 outline-none"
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
                            : 'bg-white/[0.04] border-white/[0.08] text-[#CFE8FF] hover:text-white'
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
                  <p className="text-sm text-white font-semibold">No matching records on this page</p>
                  <p className="text-xs text-[#CFE8FF]/75">Try clearing your search filter or selecting ALL classes.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredItems.map((item) => {
                    const badge = getRiskBadge(item.pred_code);
                    const summary = item.summary && typeof item.summary === 'object' ? item.summary : {};
                    const prox = summary.relative_proximity;
                    const margin = summary.separation_margin;
                    const confirmingThis = confirmDeleteId === item.id;
                    const isDeleting = busyId === item.id;

                    return (
                      <div
                        key={item.id}
                        className="p-4 rounded-[22px] bg-white/[0.04] border border-white/[0.12] hover:border-[#7DD3FC]/40 transition-all flex flex-col justify-between gap-4"
                      >
                        <div className="flex items-start gap-3.5">
                          <div className="w-14 h-14 rounded-2xl bg-[#071521] border border-white/[0.15] shrink-0 flex items-center justify-center">
                            <ScanEye className="w-6 h-6 text-[#7DD3FC]" />
                          </div>

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <span className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded-full border ${badge.color}`}>
                                {badge.label}
                              </span>

                              {confirmingThis ? (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={() => handleDeleteRecord(item.id)}
                                    className="px-2 py-0.5 rounded-full bg-rose-500/25 border border-rose-400/50 text-rose-100 text-[10px] font-mono font-bold cursor-pointer disabled:opacity-50"
                                  >
                                    {isDeleting ? 'Deleting...' : 'Confirm'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="px-2 py-0.5 rounded-full bg-white/10 text-white/80 text-[10px] font-mono cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(item.id)}
                                  title="Delete this record"
                                  aria-label={`Delete ${item.filename}`}
                                  className="p-1.5 rounded-full text-white/60 hover:text-rose-300 hover:bg-rose-500/15 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>

                            <h3 className="text-[14.5px] font-bold text-white leading-tight truncate">
                              {item.pred_full || item.pred_code}{' '}
                              <span className="text-[#C5A878] font-mono text-xs">({item.pred_code})</span>
                            </h3>

                            <div className="text-[11px] font-mono text-[#BAE6FD] truncate" title={item.filename}>
                              {item.filename}
                            </div>
                            <div className="text-[10px] font-mono text-[#CFE8FF]/70 break-all">
                              {formatDate(item.created_at)} • {item.report_id}
                            </div>
                          </div>
                        </div>

                        {/* Metadata Metrics Row */}
                        <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-black/35 border border-white/[0.08] text-center font-mono text-[10.5px]">
                          <div>
                            <div className="text-[9px] text-[#CFE8FF]/70 uppercase">Nearest d</div>
                            <div className="text-white font-bold">
                              {typeof item.pred_dist === 'number'
                                ? item.pred_dist < 0.001
                                  ? item.pred_dist.toExponential(2)
                                  : item.pred_dist.toFixed(4)
                                : 'N/A'}
                            </div>
                          </div>
                          <div>
                            <div className="text-[9px] text-[#70B9C4] uppercase">Proximity</div>
                            <div className="text-[#70B9C4] font-bold">
                              {typeof prox === 'number' ? `${prox.toFixed(1)}%` : 'N/A'}
                            </div>
                          </div>
                          <div>
                            <div className="text-[9px] text-[#C5A878] uppercase">Margin Δd</div>
                            <div className="text-[#C5A878] font-bold">
                              {typeof margin === 'number' ? `+${margin.toFixed(4)}` : 'N/A'}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {pagination.total > PAGE_SIZE && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/10">
                  <span className="text-xs font-mono text-[#CFE8FF]/80">
                    Showing {offset + 1}–{Math.min(offset + items.length, pagination.total)} of {pagination.total}
                  </span>
                  <div className="flex items-center gap-2">
                    <SpatialButton
                      size="sm"
                      variant="secondary"
                      icon={ChevronLeft}
                      disabled={offset === 0 || loading}
                      onClick={() => loadHistoryPage(Math.max(0, offset - PAGE_SIZE))}
                    >
                      Previous
                    </SpatialButton>
                    <SpatialButton
                      size="sm"
                      variant="secondary"
                      icon={ChevronRight}
                      iconPosition="right"
                      disabled={!pagination.has_more || loading}
                      onClick={() => loadHistoryPage(offset + PAGE_SIZE)}
                    >
                      Next
                    </SpatialButton>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </SpatialPanel>
    </div>
  );
}
