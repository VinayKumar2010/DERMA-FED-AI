import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  RefreshCw,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { SpatialPanel, SpatialToolbar, SpatialButton } from '../components/spatial';
import { fetchSecurityEvents } from '../api/client';
import { getUserErrorMessage } from '../utils/userMessages';

const PAGE_SIZE = 10;

const EVENT_LABELS = {
  signup: 'Account Created (Signup)',
  login_success: 'Successful Sign In',
  login_failed: 'Failed Sign In Attempt',
  password_change: 'Password Changed',
  logout: 'Signed Out (Session Revoked)',
};

function formatDateTime(iso) {
  if (!iso) return 'Unknown';
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return String(iso);
    return dt.toLocaleString();
  } catch {
    return String(iso);
  }
}

export default function SecurityHistory({ user }) {
  const [events, setEvents] = useState([]);
  const [offset, setOffset] = useState(0);
  const [pagination, setPagination] = useState({ limit: PAGE_SIZE, offset: 0, total: 0, has_more: false });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadEvents = useCallback(async (nextOffset = 0) => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchSecurityEvents({ limit: PAGE_SIZE, offset: nextOffset });
      setEvents(Array.isArray(data?.events) ? data.events : []);
      setPagination(
        data?.pagination || { limit: PAGE_SIZE, offset: nextOffset, total: 0, has_more: false }
      );
      setOffset(nextOffset);
    } catch (err) {
      setError(getUserErrorMessage(err, { action: 'security_history' }));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents(0);
  }, [loadEvents]);

  return (
    <div className="flex-1 flex flex-col justify-between pt-20 sm:pt-[86px] pb-8 px-3 sm:px-6 lg:px-8 xl:px-12 w-full max-w-[1280px] mx-auto space-y-6">
      <SpatialPanel variant="window" padding="none" className="overflow-hidden flex-1 flex flex-col">
        <SpatialToolbar
          title="derma-fed.spatial // security-history"
          statusBadge={`${pagination.total} EVENT${pagination.total === 1 ? '' : 'S'}`}
          leftControls={
            <div className="flex items-center gap-2 text-[11px] font-mono text-[#E8EEF2]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#34D399]" />
              <span className="font-bold tracking-wider uppercase">Security &amp; Login History</span>
            </div>
          }
          rightControls={
            <button
              type="button"
              onClick={() => loadEvents(offset)}
              disabled={loading}
              className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/25 text-[10.5px] font-mono text-white cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          }
        />

        <div className="p-4 sm:p-6 lg:p-8 space-y-5 flex-1">
          <div className="rounded-2xl border border-[#70B9C4]/25 bg-[#70B9C4]/10 p-3.5 text-xs text-[#DCEEFF] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span>
              Showing server-verified security activity for <strong>{user?.email || 'current account'}</strong>. Unauthenticated failed login attempts are isolated and never reveal account existence.
            </span>
            <span className="font-mono text-[10.5px] text-[#7DD3FC] shrink-0">JWT-Scoped Audit</span>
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
            <div className="py-12 flex items-center justify-center gap-2.5 text-sm text-[#CFE8FF]">
              <RefreshCw className="w-4 h-4 animate-spin text-[#7DD3FC]" />
              <span>Loading security events...</span>
            </div>
          ) : events.length === 0 ? (
            <div className="py-14 text-center space-y-2">
              <ShieldCheck className="w-8 h-8 text-[#7DD3FC] mx-auto" />
              <h2 className="text-lg font-bold text-white">No Security Events Found</h2>
              <p className="text-xs text-[#CFE8FF]/80">
                Account signups, successful logins, password changes, and sign-outs will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {events.map((ev) => {
                const label = EVENT_LABELS[ev.event_type] || ev.event_type;
                return (
                  <div
                    key={ev.id}
                    className="rounded-2xl border border-white/12 bg-black/30 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {ev.success ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-mono font-bold text-emerald-300">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>SUCCESS</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/35 bg-rose-500/15 px-2.5 py-0.5 text-[10px] font-mono font-bold text-rose-200">
                            <XCircle className="w-3 h-3" />
                            <span>FAILED</span>
                          </span>
                        )}
                        <span className="text-sm font-bold text-white">{label}</span>
                      </div>
                      <div className="text-[11.5px] font-mono text-[#CFE8FF]/80 break-all">
                        Client: {ev.user_agent || 'unknown'}
                      </div>
                    </div>

                    <div className="text-[11px] font-mono text-[#BAE6FD]/90 sm:text-right shrink-0 space-y-0.5">
                      <div>{formatDateTime(ev.timestamp)}</div>
                      <div className="text-[#7DD3FC]">IP: {ev.ip_address || 'unknown'}</div>
                    </div>
                  </div>
                );
              })}

              {pagination.total > PAGE_SIZE && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
                  <span className="text-xs font-mono text-[#CFE8FF]/80">
                    Showing {offset + 1}–{Math.min(offset + events.length, pagination.total)} of {pagination.total}
                  </span>
                  <div className="flex items-center gap-2">
                    <SpatialButton
                      size="sm"
                      variant="secondary"
                      icon={ChevronLeft}
                      disabled={offset === 0 || loading}
                      onClick={() => loadEvents(Math.max(0, offset - PAGE_SIZE))}
                    >
                      Previous
                    </SpatialButton>
                    <SpatialButton
                      size="sm"
                      variant="secondary"
                      icon={ChevronRight}
                      iconPosition="right"
                      disabled={!pagination.has_more || loading}
                      onClick={() => loadEvents(offset + PAGE_SIZE)}
                    >
                      Next
                    </SpatialButton>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </SpatialPanel>
    </div>
  );
}
