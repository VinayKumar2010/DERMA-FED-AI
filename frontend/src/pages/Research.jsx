import React from 'react';
import { Network, BarChart3, BookOpen } from 'lucide-react';
import Federated from './Federated';
import Evaluation from './Evaluation';
import Help from './Help';

/**
 * Research — Unified Research Workstation Hub
 *
 * Groups Federated Network, Model Evaluation, and Architecture & Research Guide
 * seamlessly beneath a translucent frosted-glass sub-navigation bar synced with
 * activeTab ('research' | 'federated' | 'evaluation' | 'help').
 */
export default function Research({ activeTab = 'research', setActiveTab }) {
  const currentSubTab =
    activeTab === 'evaluation'
      ? 'evaluation'
      : activeTab === 'help'
      ? 'help'
      : 'federated';

  const tabs = [
    {
      id: 'federated',
      label: 'Federated Network',
      sub: '4 Simulated Clients & Prototypes',
      icon: Network,
    },
    {
      id: 'evaluation',
      label: 'Model Evaluation',
      sub: 'Holdout Metrics & Confusion Matrix',
      icon: BarChart3,
    },
    {
      id: 'help',
      label: 'Architecture & Info',
      sub: 'Pipeline, Dataset & Scope',
      icon: BookOpen,
    },
  ];

  return (
    <div className="flex-1 flex flex-col w-full">
      {/* Compact Frosted Sub-Navigation Strip anchored cleanly below SpatialDock */}
      <div className="pt-16 sm:pt-22 px-2.5 sm:px-6 lg:px-8 xl:px-12 max-w-[1640px] w-full mx-auto mb-2 sm:-mb-10 lg:-mb-14 relative z-20">
        <div className="spatial-dock-capsule inline-flex flex-wrap items-center gap-1 sm:gap-1.5 p-1 sm:p-1.5 rounded-2xl sm:rounded-full max-w-full">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isSelected = currentSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab && setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-2 rounded-full text-[11.5px] sm:text-xs font-sans transition-all cursor-pointer min-h-[38px] ${
                  isSelected
                    ? 'bg-gradient-to-r from-[#237DF2] to-[#4AC3FF] text-white font-bold shadow-[0_4px_14px_rgba(37,137,245,0.42)]'
                    : 'text-[#0E3A73] hover:bg-white/70 font-semibold'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-white' : 'text-[#1D6FD8]'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Render the selected research module directly without duplicating chrome */}
      {currentSubTab === 'federated' && <Federated setActiveTab={setActiveTab} />}
      {currentSubTab === 'evaluation' && <Evaluation />}
      {currentSubTab === 'help' && <Help setActiveTab={setActiveTab} />}
    </div>
  );
}
