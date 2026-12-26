import React, { useState, useEffect, useCallback, Component } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, X, Activity, ArrowLeft, RefreshCw, AlertTriangle, Lock } from 'lucide-react';
import { SpatialButton, SpatialIconButton } from './spatial';
import { getFederatedStatus } from '../api/client';

class FederatedCoreErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Federated Core Error Boundary caught error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-xl flex items-center justify-center p-4">
          <div className="w-full max-w-md p-7 border border-rose-500/30 text-center space-y-4 bg-[#0E1620] rounded-[24px] shadow-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold">
              FEDERATED CORE
            </div>
            <h3 className="text-lg font-bold text-white">Unable to initialize Federated Core</h3>
            <p className="text-xs text-white/60">
              An unexpected error occurred while loading the network environment.
            </p>
            <SpatialButton
              variant="teal"
              size="sm"
              onClick={() => {
                this.setState({ hasError: false, error: null });
                if (this.props.onClose) this.props.onClose();
              }}
            >
              Return to Home
            </SpatialButton>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

const NODE_COORDS = [
  { short: 'SIM A', x: 26, y: 21 },
  { short: 'SIM B', x: 74, y: 21 },
  { short: 'SIM C', x: 26, y: 79 },
  { short: 'SIM D', x: 74, y: 79 },
];

function FederatedCoreModalContent({ isOpen, onClose }) {
  const [fedData, setFedData] = useState(null);
  const [loadingFed, setLoadingFed] = useState(false);
  const [fedError, setFedError] = useState(null);
  const [activeHospital, setActiveHospital] = useState(null);
  const [hoveredConcept, setHoveredConcept] = useState(null);
  const [isPulsing, setIsPulsing] = useState(false);
  const [activePulseNode, setActivePulseNode] = useState(null);

  const loadLiveTelemetry = useCallback(async () => {
    setLoadingFed(true);
    setFedError(null);
    setActiveHospital(null);
    try {
      const data = await getFederatedStatus();
      setFedData(data);
    } catch (err) {
      setFedData(null);
      setFedError(err?.message || 'Unable to connect to FastAPI federated status endpoint.');
    } finally {
      setLoadingFed(false);
    }
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      loadLiveTelemetry();
    }
  }, [isOpen, loadLiveTelemetry]);

  if (!isOpen) return null;

  const hospitals = (fedData?.clients || []).map((cli, idx) => {
    const pos = NODE_COORDS[idx] || { short: cli.name, x: 50, y: 50 };
    return {
      ...cli,
      short: pos.short,
      x: pos.x,
      y: pos.y,
    };
  });

  const dpInfo = fedData?.differential_privacy || {};
  const coordInfo = fedData?.coordinator || {};
  const syncInfo = fedData?.synchronization || {};

  const researchConcepts = [
    {
      label: 'FEDERATED PROTOTYPES',
      x: 35,
      y: 16,
      tooltip: 'Sample-weighted FedAvg aggregation of 320-D class centroids without sharing raw dermoscopy images.',
    },
    {
      label: 'PRIVACY ISOLATION',
      x: 65,
      y: 16,
      tooltip: 'Local training splits remain isolated on hospital nodes; zero raw patient imagery crosses the aggregator boundary.',
    },
    {
      label: 'NON-IID ROBUSTNESS',
      x: 18,
      y: 50,
      tooltip: 'Handles heterogeneous class distributions across 4 clinics using logit-adjusted loss and class-count weighting.',
    },
    {
      label: 'CLIPPING & PRIVACY SCOPE',
      x: 82,
      y: 50,
      tooltip: 'Client-level L2 gradient clipping (C=1.0) applied during training. Formal sample-level (ε, δ) DP accounting is not claimed.',
    },
    {
      label: 'XAI ATTRIBUTION',
      x: 35,
      y: 84,
      tooltip: 'Prototype-driven Grad-CAM visual heatmaps calculated on MobileViT spatial feature maps.',
    },
    {
      label: 'HAM10000 BENCHMARK',
      x: 65,
      y: 84,
      tooltip: 'Standardized 7-class dermatological lesion benchmark (6,981 train / 1,540 val / 1,494 holdout test scans).',
    },
  ];

  const triggerFederatedPulse = () => {
    if (isPulsing || !fedData || hospitals.length === 0) return;
    setIsPulsing(true);

    const nodeSequence = [...hospitals.map((h) => h.id), 'core', 'all'];
    nodeSequence.forEach((node, idx) => {
      setTimeout(() => {
        setActivePulseNode(node);
      }, idx * 250);
    });

    setTimeout(() => {
      setIsPulsing(false);
      setActivePulseNode(null);
    }, 2000);
  };

  const modalContent = (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="fixed inset-0 z-[100] overflow-y-auto bg-black/75 backdrop-blur-2xl flex flex-col items-center justify-between p-2 sm:p-4 md:p-6"
      >
        <div className="spatial-window w-full max-w-5xl min-h-[85vh] flex flex-col justify-between relative my-auto rounded-[24px] sm:rounded-[28px] p-3.5 sm:p-8 text-white">
          
          {/* Header Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
            <div className="flex items-center gap-3">
              <SpatialButton
                variant="secondary"
                size="sm"
                icon={ArrowLeft}
                onClick={onClose}
              >
                Back
              </SpatialButton>

              <div className="w-9 h-9 rounded-full bg-white/[0.05] border border-white/[0.10] flex items-center justify-center text-[#C5A878]">
                <Shield className="w-4 h-4 text-[#C5A878]" />
              </div>
              <div>
                <div className="text-[10px] font-mono text-[#C5A878] uppercase tracking-wider font-semibold">
                  LIVE FEDERATED TELEMETRY // {fedData ? 'BACKEND CONNECTED' : fedError ? 'BACKEND UNAVAILABLE' : 'SYNCING'}
                </div>
                <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight font-display">
                  Federated Clinical Core
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <SpatialIconButton
                icon={RefreshCw}
                size="md"
                ariaLabel="Refresh Federated Status"
                title="Refresh Federated Status"
                onClick={loadLiveTelemetry}
              />
              <SpatialIconButton
                icon={X}
                size="md"
                ariaLabel="Close Modal"
                title="Close Modal"
                onClick={onClose}
              />
            </div>
          </div>

          {/* Main Spatial Network Canvas */}
          <div className="relative flex-1 my-4 glass-surface rounded-[22px] overflow-hidden flex flex-col items-center justify-center min-h-[300px] sm:min-h-[460px] p-3 sm:p-0">
            
            {/* Subtle background glow */}
            <div className="absolute inset-0 bg-radial from-[#70B9C4]/10 via-transparent to-transparent pointer-events-none" />

            {loadingFed ? (
              <div className="z-40 text-center space-y-3 p-8 spatial-card rounded-[20px] max-w-sm">
                <div className="w-10 h-10 rounded-full border-2 border-white/[0.10] border-t-[#C5A878] animate-spin mx-auto" />
                <h3 className="text-[15px] font-bold text-white">
                  Querying Simulated Client Nodes...
                </h3>
                <p className="text-[12px] text-white/60">
                  Fetching verified simulated partition counts and privacy configuration from GET /api/federated-status.
                </p>
              </div>
            ) : fedError || !fedData ? (
              <div className="z-40 text-center space-y-4 p-8 bg-[#0E1620] rounded-[20px] border border-rose-500/35 shadow-2xl max-w-md mx-4">
                <div className="w-11 h-11 rounded-full bg-rose-500/15 border border-rose-500/35 flex items-center justify-center mx-auto text-rose-400">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-[16px] font-bold text-white">
                    Live Federated Telemetry Unavailable
                  </h3>
                  <p className="text-[11.5px] text-white/65 leading-relaxed font-mono whitespace-pre-wrap">
                    {fedError || 'Backend /api/federated-status returned no data. Fallback client figures are disabled to prevent unverified telemetry.'}
                  </p>
                </div>
                <SpatialButton
                  variant="teal"
                  size="sm"
                  icon={RefreshCw}
                  onClick={loadLiveTelemetry}
                >
                  Retry Live Status Query
                </SpatialButton>
              </div>
            ) : (
              <>
                {/* Mobile Clean Hub + 4 Client Cards (< 640px) */}
                <div className="sm:hidden w-full space-y-3 z-20">
                  <div className="mx-auto max-w-[230px] rounded-full bg-[#0E1620]/90 border border-[#C5A878]/50 px-4 py-2.5 text-center backdrop-blur-md">
                    <div className="text-[11px] font-bold text-white uppercase font-display">
                      {coordInfo.strategy?.split(' ')[0] || 'FEDAVG'} COORDINATOR
                    </div>
                    <div className="text-[9.5px] font-mono text-[#C5A878] font-bold">
                      R{coordInfo.rounds_completed || 5} • {syncInfo.connected_clients || hospitals.length}/{syncInfo.total_clients || hospitals.length} NODES SYNCED
                    </div>
                  </div>
                  <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5">
                    {hospitals.map((hosp) => {
                      const isSelected = activeHospital?.id === hosp.id;
                      return (
                        <button
                          key={`mnode-${hosp.id}`}
                          type="button"
                          onClick={() => setActiveHospital(hosp)}
                          className={`p-3 rounded-2xl border text-left transition-all cursor-pointer min-h-[58px] ${
                            isSelected
                              ? 'bg-white/[0.14] border-[#C5A878]'
                              : 'bg-[#0E1620]/85 border-white/[0.12]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono font-bold text-xs text-white">{hosp.short}</span>
                            <span className="text-[9.5px] font-mono text-[#C5A878] font-semibold">
                              {hosp.train_samples !== undefined ? `${hosp.train_samples.toLocaleString()} scans` : hosp.status}
                            </span>
                          </div>
                          <div className="text-[9.5px] text-white/60 mt-1 truncate">{hosp.institution}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* SVG Connections between Hospital Clients and Center Core (Desktop/Tablet) */}
                <svg className="hidden sm:block absolute inset-0 w-full h-full pointer-events-none">
                  {hospitals.map((hosp) => {
                    const isNodeActive = activePulseNode === hosp.id || activePulseNode === 'all';
                    const strokeColor = isNodeActive ? '#C5A878' : 'rgba(255, 255, 255, 0.20)';
                    const strokeWidth = isNodeActive ? 2.5 : 1;

                    return (
                      <line
                        key={hosp.id}
                        x1={`${hosp.x}%`}
                        y1={`${hosp.y}%`}
                        x2="50%"
                        y2="50%"
                        stroke={strokeColor}
                        strokeWidth={strokeWidth}
                        strokeDasharray={isNodeActive ? 'none' : '4 4'}
                        strokeOpacity={isNodeActive ? 1 : 0.5}
                      />
                    );
                  })}
                </svg>

                {/* Central Federated Aggregator Core (50%, 50%) — Desktop/Tablet */}
                <div
                  className={`hidden sm:block absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 text-center transition-all duration-500 ${
                    activePulseNode === 'core' || activePulseNode === 'all' ? 'scale-110' : ''
                  }`}
                >
                  <div className="relative group cursor-pointer">
                    <div className="w-32 h-32 sm:w-40 sm:h-40 rounded-full border border-white/[0.12] p-2 bg-[#0E1620]/90 shadow-[0_10px_35px_rgba(0,0,0,0.6)] flex items-center justify-center mx-auto relative overflow-hidden backdrop-blur-md">
                      <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-gradient-to-b from-[#102434] to-[#07111B] border border-[#C5A878]/50 flex flex-col items-center justify-center p-2 text-center">
                        <div className="w-3 h-3 rounded-full bg-[#70B9C4] shadow-[0_0_8px_#70B9C4] mb-1 animate-pulse" />
                        <div className="text-[11px] font-bold text-white tracking-wider uppercase font-display">
                          {coordInfo.strategy?.split(' ')[0] || 'FEDAVG'}
                        </div>
                        <div className="text-[9px] font-mono text-[#C5A878] font-bold">
                          R{coordInfo.rounds_completed || 5} • {coordInfo.embedding_dimension || 320}-D
                        </div>
                      </div>
                    </div>
                    <div className="mt-2 px-3 py-0.5 rounded-full bg-black/70 border border-white/[0.12] text-[10px] font-mono text-[#C5A878] font-semibold inline-block backdrop-blur-md">
                      {syncInfo.connected_clients || hospitals.length}/{syncInfo.total_clients || hospitals.length} NODES SYNCED
                    </div>
                  </div>
                </div>

                {/* 4 Live Hospital Client Nodes — Desktop/Tablet */}
                {hospitals.map((hosp) => {
                  const isNodeActive = activePulseNode === hosp.id || activePulseNode === 'all';
                  const isSelected = activeHospital?.id === hosp.id;

                  return (
                    <div
                      key={hosp.id}
                      style={{ top: `${hosp.y}%`, left: `${hosp.x}%` }}
                      onClick={() => setActiveHospital(hosp)}
                      className={`hidden sm:block absolute -translate-x-1/2 -translate-y-1/2 z-30 cursor-pointer transition-all duration-300 ${
                        isNodeActive ? 'scale-110' : 'hover:scale-105'
                      }`}
                    >
                      <div
                        className={`p-2 sm:p-3 rounded-[14px] sm:rounded-[16px] border backdrop-blur-md transition-all w-[142px] sm:w-[195px] ${
                          isSelected
                            ? 'bg-white/[0.12] border-[#C5A878] shadow-[0_0_20px_rgba(197,168,120,0.3)]'
                            : 'bg-[#0E1620]/90 border-white/[0.10] hover:border-white/[0.20]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1 min-w-0">
                            <span className={`w-2 h-2 rounded-full shrink-0 ${isNodeActive ? 'bg-[#70B9C4] animate-ping' : 'bg-[#70B9C4]'}`} />
                            <span className="font-mono font-bold text-[10.5px] sm:text-xs text-white whitespace-nowrap">{hosp.short}</span>
                          </div>
                          <span className="text-[8.5px] sm:text-[9.5px] font-mono text-[#C5A878] font-semibold whitespace-nowrap">
                            {hosp.train_samples !== undefined ? `${hosp.train_samples.toLocaleString()} scans` : hosp.status}
                          </span>
                        </div>
                        <div className="text-[8.5px] sm:text-[9px] text-white/55 mt-1 font-sans truncate">
                          {hosp.institution}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Floating Architectural Research Concept Pills */}
                {researchConcepts.map((concept, idx) => (
                  <div
                    key={idx}
                    style={{ top: `${concept.y}%`, left: `${concept.x}%` }}
                    onMouseEnter={() => setHoveredConcept(concept)}
                    onMouseLeave={() => setHoveredConcept(null)}
                    className="absolute -translate-x-1/2 -translate-y-1/2 z-20 hidden md:block cursor-help"
                  >
                    <span className="px-3 py-1 rounded-full bg-black/60 border border-white/[0.08] text-[9.5px] font-mono text-[#C5A878] tracking-wider hover:border-[#C5A878] transition-colors backdrop-blur-md">
                      {concept.label}
                    </span>
                  </div>
                ))}

                {/* Tooltip for Hovered Concept */}
                {hoveredConcept && (
                  <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-40 max-w-md p-3.5 rounded-[18px] bg-[#0E1620]/95 border border-[#C5A878]/50 shadow-2xl text-center text-xs text-white backdrop-blur-xl">
                    <div className="font-bold text-[#C5A878] text-[10px] font-mono uppercase mb-1">
                      {hoveredConcept.label}
                    </div>
                    {hoveredConcept.tooltip}
                  </div>
                )}
              </>
            )}

          </div>

          {/* Authentic Privacy & DP Telemetry Strip (from Backend /api/federated-status) */}
          {fedData && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 mb-3 text-[10.5px] font-mono">
              <div className="p-2.5 rounded-xl bg-black/40 border border-white/[0.08]">
                <div className="text-white/45 text-[9px] uppercase">Gradient Clipping</div>
                <div className="text-white font-bold">
                  L2 Bound C = {dpInfo.clip_norm ?? 1.0} (Noise σ = {dpInfo.noise_multiplier ?? 0})
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-black/40 border border-white/[0.08]">
                <div className="text-white/45 text-[9px] uppercase">Formal Privacy Bounds</div>
                <div className="text-amber-300 font-bold">
                  ε: {dpInfo.formal_epsilon || 'Not Available'} (No Accountant)
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-black/40 border border-white/[0.08]">
                <div className="text-white/45 text-[9px] uppercase">Raw Image Isolation</div>
                <div className="text-emerald-400 font-bold flex items-center gap-1">
                  <Lock className="w-3 h-3 shrink-0" />
                  <span>{dpInfo.raw_images_transmitted || '0 Raw Images Sent'}</span>
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-black/40 border border-white/[0.08]">
                <div className="text-white/45 text-[9px] uppercase">Last Checkpoint Sync</div>
                <div className="text-[#70B9C4] font-bold truncate">
                  {syncInfo.last_sync_timestamp || 'Active Session'}
                </div>
              </div>
            </div>
          )}

          {/* Bottom Bar: Hospital Inspector & Broadcast Simulation */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-white/[0.08]">
            <div className="text-xs text-white/60 max-w-lg">
              {activeHospital ? (
                <div>
                  <span className="text-[#C5A878] font-bold font-mono">{activeHospital.name}:</span>{' '}
                  <span>{activeHospital.partition} • {activeHospital.raw_data_retention}</span>
                </div>
              ) : (
                <span>
                  {fedData
                    ? dpInfo.formal_epsilon_note || 'Click any hospital node to inspect verified partition telemetry.'
                    : 'Connect to the FastAPI backend to inspect live federated hospital partition telemetry.'}
                </span>
              )}
            </div>

            <SpatialButton
              variant="teal"
              size="md"
              icon={Activity}
              disabled={isPulsing || !fedData}
              onClick={triggerFederatedPulse}
            >
              {isPulsing ? 'Broadcasting Centroids...' : 'Simulate Federated Pulse'}
            </SpatialButton>
          </div>

        </div>
      </motion.div>
    </AnimatePresence>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}

export default function FederatedCoreModal(props) {
  return (
    <FederatedCoreErrorBoundary onClose={props.onClose}>
      <FederatedCoreModalContent {...props} />
    </FederatedCoreErrorBoundary>
  );
}
