import React, { useState, useEffect, useCallback } from 'react';
import {
  Network,
  Server,
  Shield,
  RefreshCw,
  AlertTriangle,
  Lock,
  Layers,
  Cpu,
  CheckCircle2,
  ArrowRight,
  GitBranch,
} from 'lucide-react';
import { SpatialPanel, SpatialToolbar, SpatialButton } from '../components/spatial';
import { getFederatedStatus } from '../api/client';
import { getUserErrorMessage } from '../utils/userMessages';
import FederatedNetworkVisual from '../components/FederatedNetworkVisual';

/**
 * Federated Network Visualization Page
 *
 * Explicitly visualizes the FOUR SIMULATED CLIENTS partitioned from HAM10000
 * during federated prototype training — never claiming live hospital deployment
 * or fabricated network telemetry.
 */
export default function Federated({ setActiveTab }) {
  const [fedData, setFedData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedClientIdx, setSelectedClientIdx] = useState(0);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getFederatedStatus();
      setFedData(data);
    } catch (err) {
      setError(getUserErrorMessage(err, { action: 'federated' }));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const clients = fedData?.clients || [];
  const coordinator = fedData?.coordinator || {};
  const dpInfo = fedData?.differential_privacy || {};

  const isA1Dual = fedData?.engine_mode === 'a1_dual_research';

  const pipelineStages = [
    {
      step: '01',
      title: 'Isolated Local Partitions',
      desc: '6,981 HAM10000 training images partitioned non-IID across 4 simulated client partitions without centralized raw image pooling.',
    },
    {
      step: '02',
      title: 'Local MobileViT-XS Encoding',
      desc: 'Each client extracts 320-dimensional normalized feature vectors from preprocessed 256×256 [0, 1] lesion crops.',
    },
    {
      step: '03',
      title: 'Local Class Prototype Generation',
      desc: 'Each simulated client computes mean class centroids per HAM10000 lesion category present in its local split.',
    },
    {
      step: '04',
      title: 'Client Gradient Clipping (C = 1.0)',
      desc: 'Local model updates apply client-side L2 norm clipping (C = 1.0). Zero Gaussian DP noise or formal sample-level (ε, δ) DP guarantee is claimed.',
    },
    {
      step: '05',
      title: 'FedAvg + FedProx Aggregation',
      desc: isA1Dual
        ? 'Exp 3 LP-FT + CBS (2 rounds, FedProx μ=0.02) initialized from B5 Round 11 warmstart; paired with frozen B5 R11 OOD gate.'
        : 'Central coordinator merges client weights & class prototypes over 11 selected rounds (12-round B5 schedule, FedProx μ=0.01) into global [7, 320] centroids.',
    },
    {
      step: '06',
      title: 'Nearest-Centroid Classification',
      desc: 'At inference, Euclidean distance d_c = ||z(x) − p_c||_2 assigns the uploaded scan to the nearest aggregated prototype.',
    },
  ];

  return (
    <div className="flex-1 flex flex-col justify-between pt-2 sm:pt-14 lg:pt-18 pb-28 sm:pb-24 lg:pb-12 px-2.5 sm:px-6 lg:px-8 xl:px-12 w-full max-w-[1640px] mx-auto space-y-6">
      <SpatialPanel variant="window" padding="none" className="overflow-hidden flex-1 flex flex-col">
        <SpatialToolbar
          title="derma-fed.spatial // federated-simulation-architecture"
          statusBadge="4 SIMULATED CLIENTS • FEDAVG"
          leftControls={
            <div className="flex items-center gap-2 text-[11px] font-mono text-white">
              <Network className="w-3.5 h-3.5 text-[#7DD3FC]" />
              <span className="font-bold tracking-wider uppercase hidden sm:inline">
                FEDERATED NETWORK TOPOLOGY
              </span>
            </div>
          }
          rightControls={
            <button
              type="button"
              onClick={loadStatus}
              disabled={loading}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/45 text-[10.5px] font-mono text-white transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
              <span>Sync Metadata</span>
            </button>
          }
        />

        <div className="p-3 sm:p-6 lg:p-8 space-y-5 sm:space-y-6">
          {/* Honest Research Simulation Banner */}
          <div className="p-4 rounded-2xl bg-[#C5A878]/10 border border-[#C5A878]/30 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <Shield className="w-5 h-5 text-[#C5A878] shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs sm:text-[13px] text-[#E8EEF2]">
                <div className="font-bold text-white">
                  Simulated Federated Research Environment (Four Virtual Clients)
                </div>
                <p className="text-[#9BAAB5] leading-relaxed">
                  The four nodes below represent non-IID simulated client partitions derived from the HAM10000 benchmark dataset on local research compute. They are <strong>not</strong> live external hospital servers or real clinical deployments.
                </p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-black/40 border border-white/[0.12] text-[10px] font-mono text-[#70B9C4] shrink-0 self-start md:self-center">
              ACADEMIC SIMULATION
            </span>
          </div>

          {error && (
            <div className="p-4 rounded-2xl bg-rose-950/30 border border-rose-500/35 flex items-center justify-between gap-3 text-xs text-rose-200">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{error} Showing static reference architecture summary below.</span>
              </div>
              <SpatialButton size="sm" variant="secondary" onClick={loadStatus}>
                Retry
              </SpatialButton>
            </div>
          )}

          {/* Main Topology + Coordinator Spec */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 7 cols: Interactive Simulated 4-Client Network Diagram */}
            <div className="lg:col-span-7 p-4 sm:p-5 rounded-[24px] lab-dark-panel space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#7DD3FC]/25 pb-3">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-white">
                  <Server className="w-4 h-4 text-[#7DD3FC]" />
                  <span>Central FedAvg + FedProx Coordinator &amp; 4 Simulated Client Nodes</span>
                </div>
                <span className="text-[10px] font-mono text-[#E0F2FE] px-2.5 py-0.5 rounded-full bg-[#38BDF8]/20 border border-[#7DD3FC]/40">
                  Prototype Dimension: 320-D
                </span>
              </div>

              <FederatedNetworkVisual />

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 text-center font-mono text-[10.5px]">
                <div className="p-2.5 rounded-xl bg-white/10 border border-[#7DD3FC]/25">
                  <div className="text-[9px] text-[#BAE6FD]">STRATEGY</div>
                  <div className="text-white font-bold mt-0.5">{coordinator.strategy || 'FEDAVG + FEDPROX (mu=0.01)'}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-white/10 border border-[#7DD3FC]/25">
                  <div className="text-[9px] text-[#BAE6FD]">FL ROUNDS</div>
                  <div className="text-[#7DD3FC] font-bold mt-0.5">
                    {isA1Dual ? `${coordinator.rounds_completed ?? 2}R CBS (+R11 Base)` : `${coordinator.rounds_completed || 11} Rounds`}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-white/10 border border-[#7DD3FC]/25">
                  <div className="text-[9px] text-[#BAE6FD]">TOTAL TRAIN</div>
                  <div className="text-[#7DD3FC] font-bold mt-0.5">
                    {(coordinator.total_training_samples || 6981).toLocaleString()} Scans
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-white/10 border border-[#7DD3FC]/25">
                  <div className="text-[9px] text-[#9BAAB5]">CLIPPING</div>
                  <div className="text-white font-bold mt-0.5">L2 C = {dpInfo.clip_norm ?? 1.0}</div>
                </div>
              </div>
            </div>

            {/* Right 5 cols: Client Partition Cards + Honest Privacy Boundary */}
            <div className="lg:col-span-5 space-y-4">
              <div className="p-4 sm:p-5 rounded-[24px] bg-white/[0.03] border border-white/[0.10] space-y-3">
                <div className="flex items-center justify-between border-b border-white/[0.06] pb-2.5">
                  <span className="text-xs sm:text-sm font-bold text-white flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#C5A878]" />
                    <span>Simulated Client Partitions</span>
                  </span>
                  <span className="text-[10px] font-mono text-[#9BAAB5]">From Checkpoint Metadata</span>
                </div>

                <div className="space-y-2.5">
                  {(clients.length > 0
                    ? clients
                    : [
                        { id: 'hospital_A', name: 'Client A (Simulated)', train_samples: 812, partition: 'Partition A' },
                        { id: 'hospital_B', name: 'Client B (Simulated)', train_samples: 2090, partition: 'Partition B' },
                        { id: 'hospital_C', name: 'Client C (Simulated)', train_samples: 408, partition: 'Partition C' },
                        { id: 'hospital_D', name: 'Client D (Simulated)', train_samples: 3671, partition: 'Partition D' },
                      ]
                  ).map((client, idx) => {
                    const isSelected = selectedClientIdx === idx;
                    return (
                      <button
                        key={client.id}
                        type="button"
                        onClick={() => setSelectedClientIdx(idx)}
                        className={`w-full text-left p-3 rounded-2xl border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#C5A878]/15 border-[#C5A878]/50'
                            : 'bg-black/30 border-white/[0.08] hover:border-white/[0.16]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-2 h-2 rounded-full bg-[#70B9C4] shrink-0" />
                            <span className="text-xs sm:text-[13px] font-bold text-white whitespace-nowrap">
                              Virtual Client {String.fromCharCode(65 + idx)}
                            </span>
                            <span className="text-[9.5px] font-mono px-2 py-0.5 rounded-full bg-white/[0.06] text-[#C5A878] shrink-0">
                              Simulated
                            </span>
                          </div>
                          <span className="text-xs font-mono font-bold text-[#70B9C4] shrink-0">
                            {Number(client.train_samples).toLocaleString()} train scans
                          </span>
                        </div>
                        <div className="text-[11px] text-[#9BAAB5] mt-1 flex items-center justify-between">
                          <span>Local 320-D Class Prototypes • Zero Raw Image Share</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Privacy Mechanics Card */}
              <div className="p-4 sm:p-5 rounded-[24px] bg-black/35 border border-white/[0.10] space-y-2.5 text-xs">
                <div className="flex items-center gap-2 font-bold text-[#70B9C4] font-mono text-[11px] uppercase">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Privacy &amp; Gradient Accounting Scope</span>
                </div>
                <p className="text-[#DCD3CB] leading-relaxed text-[12px]">
                  {dpInfo.formal_epsilon_note ||
                    'Both Phase 2 and B5 Round 11 training applied client-level L2 gradient norm clipping (C = 1.0) under FedAvg + FedProx (μ = 0.01) without formal DP-SGD Gaussian noise or an RDP privacy accountant. Formal (ε, δ) differential privacy bounds are not claimed.'}
                </p>
                <div className="pt-2 border-t border-white/[0.06] flex flex-wrap gap-2 text-[10px] font-mono text-[#9BAAB5]">
                  <span className="px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/[0.08]">
                    Accountant: {dpInfo.privacy_accountant || 'Not Implemented'}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/[0.08]">
                    Raw Train Image Transfer: 0
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 6-Stage Aggregation & Inference Pipeline */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-2.5">
              <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-[#C5A878]" />
                <span>End-to-End Federated Prototype Pipeline</span>
              </h3>
              <span className="text-[10px] font-mono text-[#9BAAB5]">Static Reference Architecture</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {pipelineStages.map((stage) => (
                <div
                  key={stage.step}
                  className="p-4 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#C5A878]/15 border border-[#C5A878]/35 text-[#C5A878]">
                      STAGE {stage.step}
                    </span>
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#70B9C4]" />
                  </div>
                  <h4 className="text-[13.5px] font-bold text-white">{stage.title}</h4>
                  <p className="text-[11.5px] text-[#9BAAB5] leading-relaxed">{stage.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <SpatialButton
              variant="teal"
              size="md"
              icon={ArrowRight}
              iconPosition="right"
              onClick={() => setActiveTab('evaluation')}
            >
              Inspect Verified Evaluation Metrics
            </SpatialButton>
          </div>
        </div>
      </SpatialPanel>
    </div>
  );
}
