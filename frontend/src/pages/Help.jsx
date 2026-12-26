import React from 'react';
import {
  BookOpen,
  Cpu,
  Network,
  Database,
  ScanEye,
  FileText,
  AlertTriangle,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { SpatialPanel, SpatialToolbar, SpatialButton } from '../components/spatial';

export default function Help({ setActiveTab }) {
  const workflowSteps = [
    {
      step: '1. Upload Image',
      detail: 'Open Analyze Image and upload a dermoscopic scan (JPEG, PNG, or WEBP up to 10 MB) via drag-and-drop or file picker.',
    },
    {
      step: '2. Run Inference',
      detail: 'Click Analyze Lesion Scan to extract 320-D MobileViT-XS embeddings and compute Euclidean distances against the 7 global prototypes.',
    },
    {
      step: '3. Inspect Grad-CAM',
      detail: 'Use the Explainability page to inspect prototype distance gradient heatmaps, adjust overlay opacity, or switch to Optical Triad view.',
    },
    {
      step: '4. Export PDF Report',
      detail: 'Open Reports to download a 2-page PDF dossier generated in server RAM with distances, Grad-CAM visuals, and research disclaimers.',
    },
  ];

  return (
    <div className="flex-1 flex flex-col justify-between pt-2 sm:pt-14 lg:pt-18 pb-28 sm:pb-24 lg:pb-12 px-2.5 sm:px-6 lg:px-8 xl:px-12 w-full max-w-[1640px] min-w-0 box-border mx-auto space-y-6">
      <SpatialPanel variant="window" padding="none" className="overflow-hidden flex-1 flex flex-col w-full max-w-full min-w-0">
        <SpatialToolbar
          title="derma-fed.spatial // help-and-research-documentation"
          statusBadge="ACADEMIC RESEARCH PROTOTYPE"
          leftControls={
            <div className="flex items-center gap-2 text-[11px] font-mono text-white">
              <BookOpen className="w-3.5 h-3.5 text-[#7DD3FC]" />
              <span className="font-bold tracking-wider uppercase hidden sm:inline">
                HELP &amp; RESEARCH INFO
              </span>
            </div>
          }
        />

        <div className="p-3 sm:p-6 lg:p-8 space-y-5 sm:space-y-6 min-w-0">
          {/* Project Overview + Problem Statement */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 min-w-0">
            <div className="p-4 sm:p-5 rounded-[24px] bg-white/[0.03] border border-white/[0.10] space-y-2.5 min-w-0 break-words">
              <div className="text-[11px] font-mono uppercase font-bold text-[#C5A878] flex flex-wrap items-center gap-2 min-w-0">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Project Overview &amp; Problem Statement</span>
              </div>
              <h2 className="text-lg font-bold text-white font-display">
                Privacy-Aware Skin Lesion Classification via Federated Prototypes
              </h2>
              <p className="text-xs sm:text-[13px] text-[#DCD3CB] leading-relaxed">
                Centralizing patient dermoscopy photographs into a single cloud database raises clinical privacy concerns. At the same time, dermatology datasets such as HAM10000 exhibit severe class imbalance (up to 58.3:1) and domain skew across institutions. DERMA-FED AI investigates decentralized learning where raw images stay inside local institutional partitions while class prototype centroids are aggregated across simulated nodes.
              </p>
            </div>

            <div className="p-4 sm:p-5 rounded-[24px] bg-white/[0.03] border border-white/[0.10] space-y-2.5 min-w-0 break-words">
              <div className="text-[11px] font-mono uppercase font-bold text-[#70B9C4] flex flex-wrap items-center gap-2 min-w-0">
                <Cpu className="w-4 h-4 shrink-0" />
                <span>Proposed Solution &amp; Actual ML Pipeline</span>
              </div>
              <h2 className="text-lg font-bold text-white font-display">
                MobileViT-XS + 320-D Federated Nearest-Centroid Prototypes
              </h2>
              <ul className="text-xs sm:text-[13px] text-[#DCD3CB] space-y-1.5 list-disc pl-4 leading-relaxed break-words">
                <li><strong>Preprocessing:</strong> Aspect-preserving reflection padding to square + 256×256 RGB bicubic <code className="text-[#C5A878] font-mono">[0, 1]</code> scaling.</li>
                <li><strong>Backbone:</strong> ImageNet-pretrained <code className="text-[#C5A878] font-mono">MobileViT-XS</code> outputting L2-normalized 320-D embeddings.</li>
                <li><strong>Classification:</strong> Non-parametric Euclidean distance <code className="text-[#C5A878] font-mono break-all sm:break-normal">d_c = ||z(x) − p_c||_2</code> against 7 aggregated class centroids.</li>
                <li><strong>Explainability:</strong> Prototype-metric Grad-CAM gradients backpropagated through <code className="text-[#C5A878] font-mono break-all sm:break-normal">backbone.final_conv</code>.</li>
              </ul>
            </div>
          </div>

          {/* Dataset & 4 Simulated Clients */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 min-w-0">
            <div className="p-4 sm:p-5 rounded-[24px] bg-black/30 border border-white/[0.08] space-y-2.5 min-w-0 break-words">
              <div className="text-[11px] font-mono uppercase font-bold text-[#C5A878] flex flex-wrap items-center gap-2 min-w-0">
                <Database className="w-4 h-4 shrink-0" />
                <span>HAM10000 Dataset Architecture</span>
              </div>
              <p className="text-xs sm:text-[13px] text-[#9BAAB5] leading-relaxed break-words">
                Trained and evaluated on the 10,015-image HAM10000 benchmark partitioned by lesion ID (0 shared lesion leakage): <strong>6,981 training</strong>, <strong>1,540 validation</strong>, and <strong>1,494 holdout test</strong> specimens spanning 7 categories: <code className="text-white font-mono break-words">MEL, NV, BCC, AKIEC, BKL, DF, VASC</code>.
              </p>
            </div>

            <div className="p-4 sm:p-5 rounded-[24px] bg-black/30 border border-white/[0.08] space-y-2.5 min-w-0 break-words">
              <div className="text-[11px] font-mono uppercase font-bold text-[#70B9C4] flex flex-wrap items-center gap-2 min-w-0">
                <Network className="w-4 h-4 shrink-0" />
                <span>Four Simulated Clients &amp; Privacy Boundaries</span>
              </div>
              <p className="text-xs sm:text-[13px] text-[#9BAAB5] leading-relaxed break-words">
                Training simulates four heterogeneous virtual partitions (812 / 2,090 / 408 / 3,671 scans) synchronized via FedAvg + FedProx (μ = 0.01) across 11 selected rounds (12-round schedule) with client-level L2 gradient norm clipping (C = 1.0). Raw training images stay isolated in their local partition; zero Gaussian DP noise or formal (ε, δ) Differential Privacy accounting is implemented. Inference uploads are processed ephemerally in server RAM.
              </p>
            </div>
          </div>

          {/* User Guide */}
          <div className="space-y-3 min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-white flex flex-wrap items-center gap-2 min-w-0">
              <Sparkles className="w-4 h-4 text-[#C5A878] shrink-0" />
              <span>How to Use the Workstation</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 min-w-0">
              {workflowSteps.map((item) => (
                <div key={item.step} className="p-4 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-1.5 min-w-0 break-words">
                  <div className="text-xs font-mono font-bold text-[#C5A878]">{item.step}</div>
                  <p className="text-xs text-[#9BAAB5] leading-relaxed break-words">{item.detail}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Known Limitations & Disclaimer */}
          <div className="p-4 sm:p-5 rounded-[24px] bg-amber-500/10 border border-amber-500/30 space-y-2.5 text-xs sm:text-[13px] min-w-0 break-words">
            <div className="flex flex-wrap items-center gap-2 font-bold text-amber-300 font-mono uppercase text-[11px] min-w-0">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Known Limitations &amp; Academic Research Disclaimer</span>
            </div>
            <p className="text-amber-100/85 leading-relaxed break-words">
              <strong>Not a Medical Device:</strong> DERMA-FED AI is an academic engineering research prototype evaluated on the untouched HAM10000 test split (B5 Round 11: 65.80% held-out research test accuracy, 45.18% balanced accuracy, 0.3794 Macro F1 — not clinically validated). Prototype distances and Relative Proximity ratios are mathematical similarity geometry, not calibrated medical probabilities, and minority/high-risk recall remains constrained (e.g., AKIEC 14.29%, MEL 49.07%). Furthermore, HAM10000 predominantly represents Fitzpatrick I–III skin types and lacks stratified classification validation across Fitzpatrick IV–VI darker skin tones. Always consult a qualified dermatologist and confirmatory histopathology for clinical evaluation.
            </p>
          </div>

          <div className="flex flex-wrap justify-end gap-3 pt-1">
            <SpatialButton variant="secondary" size="md" icon={FileText} onClick={() => setActiveTab('evaluation')}>
              View Model Evaluation
            </SpatialButton>
            <SpatialButton variant="teal" size="md" icon={ScanEye} onClick={() => setActiveTab('analyze')}>
              Open Analyze Workbench
            </SpatialButton>
          </div>
        </div>
      </SpatialPanel>
    </div>
  );
}
