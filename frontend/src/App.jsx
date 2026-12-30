import React, { useState, useEffect } from 'react';
import SpatialDock from './components/SpatialDock';
import SpatialArchitecturalEnvironment from './components/SpatialArchitecturalEnvironment';
import WelcomeGate from './components/WelcomeGate';
import AuthGate from './components/AuthGate';
import { getUserSession, subscribeUserAuthState, clearUserSession } from './api/client';
import Home from './pages/Home';
import Analyze from './pages/Analyze';
import History from './pages/History';
import Research from './pages/Research';
import Explainability from './pages/Explainability';
import Report from './pages/Report';
import Settings from './pages/Settings';
import {
  loadAppSettings,
  saveAppSettings,
  resetAppSettings,
} from './utils/appSettings';
import {
  loadHistory,
  saveAnalysisToHistory,
  deleteHistoryRecord,
  clearAllHistory,
} from './utils/historyStore';

export default function App() {
  const [authSession, setAuthSession] = useState(() => getUserSession());
  useEffect(() => subscribeUserAuthState(setAuthSession), []);
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('derma_fed_theme') || 'light';
  });

  useEffect(() => {
    localStorage.setItem('derma_fed_theme', theme);
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('theme-dark');
      root.classList.remove('theme-light');
      root.setAttribute('data-theme', 'dark');
    } else {
      root.classList.add('theme-light');
      root.classList.remove('theme-dark');
      root.setAttribute('data-theme', 'light');
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const [appSettings, setAppSettings] = useState(() => loadAppSettings());
  const [historyItems, setHistoryItems] = useState(() => loadHistory());

  useEffect(() => {
    document.documentElement.classList.toggle('density-compact', Boolean(appSettings.compactDensity));
  }, [appSettings.compactDensity]);

  const handleUpdateSettings = (nextSettings) => {
    const saved = saveAppSettings(nextSettings);
    setAppSettings(saved);
  };

  const handleResetSettings = () => {
    const reset = resetAppSettings();
    setAppSettings(reset);
  };
  const [, setHasEntered] = useState(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('welcome') === 'true' || urlParams.get('reset') === 'true') {
      sessionStorage.removeItem('derma_fed_welcome_entered');
      return false;
    }
    if (urlParams.get('skipWelcome') === 'true') {
      return true;
    }
    return sessionStorage.getItem('derma_fed_welcome_entered') === 'true';
  });
  const [showWelcome, setShowWelcome] = useState(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('skipWelcome') === 'true') {
      return false;
    }
    if (urlParams.get('welcome') === 'true' || urlParams.get('reset') === 'true') {
      sessionStorage.removeItem('derma_fed_welcome_entered');
      return true;
    }
    return sessionStorage.getItem('derma_fed_welcome_entered') !== 'true';
  });
  const [activeTab, setActiveTab] = useState(() => {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('tab') || 'home';
  });
  const [activeFile, setActiveFileState] = useState(null);
  const [domainRejection, setDomainRejection] = useState(null);
  const setActiveFile = (file) => {
    setActiveFileState(file);
    setDomainRejection(null);
  };
  const [analysisData, setAnalysisDataState] = useState(() => {
    try {
      const saved = sessionStorage.getItem('derma_fed_analysis_data');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return null;
  });
  const setAnalysisData = (data, options = {}) => {
    setAnalysisDataState(data);
    try {
      if (data) {
        sessionStorage.setItem('derma_fed_analysis_data', JSON.stringify(data));
      } else {
        sessionStorage.removeItem('derma_fed_analysis_data');
      }
    } catch (e) {}

    if (
      data &&
      data.status === 'success' &&
      !options.skipHistorySave &&
      appSettings.autoSaveHistory
    ) {
      const enriched = {
        ...data,
        filename: data.filename || options.filename || activeFile?.name || 'dermoscopic_specimen.jpg',
      };
      saveAnalysisToHistory(enriched).then((updated) => {
        if (Array.isArray(updated)) {
          setHistoryItems(updated);
        }
      });
    }
  };

  const handleOpenHistoryRecord = (record, targetTab = 'analyze') => {
    if (!record) return;
    if (record.image_b64 && typeof record.image_b64 === 'string' && record.image_b64.includes(',')) {
      try {
        const arr = record.image_b64.split(',');
        const mime = arr[0].match(/:(.*?);/)?.[1] || 'image/jpeg';
        const bstr = atob(arr[1]);
        let n = bstr.length;
        const u8arr = new Uint8Array(n);
        while (n--) {
          u8arr[n] = bstr.charCodeAt(n);
        }
        const file = new File([u8arr], record.filename || 'history_specimen.jpg', { type: mime });
        setActiveFile(file);
      } catch (err) {
        console.warn('Could not reconstruct File from history record:', err);
      }
    }
    setAnalysisData(record, { skipHistorySave: true });
    setActiveTab(targetTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteHistoryRecord = (recordId) => {
    setHistoryItems(deleteHistoryRecord(recordId));
  };

  const handleClearHistory = () => {
    setHistoryItems(clearAllHistory());
  };

  // Auto-reconstruct activeFile from base64 image if restored from session storage
  useEffect(() => {
    if (analysisData?.image_b64 && !activeFile) {
      try {
        const arr = analysisData.image_b64.split(',');
        const mime = arr[0].match(/:(.*?);/)?.[1] || 'image/png';
        const bstr = atob(arr[1]);
        let n = bstr.length;
        const u8arr = new Uint8Array(n);
        while (n--) {
          u8arr[n] = bstr.charCodeAt(n);
        }
        const file = new File([u8arr], 'dermoscopic_specimen.png', { type: mime });
        setActiveFile(file);
      } catch (err) {
        console.warn('Could not reconstruct activeFile:', err);
      }
    }
  }, [analysisData, activeFile]);

  // Window test bridge for automated verification
  useEffect(() => {
    window.__DERMA_SET_STATE__ = (data, file) => {
      if (data) setAnalysisData(data);
      if (file) setActiveFile(file);
    };
  }, []);

  // When operation theatre doors close at the center, activate the requested workspace tab behind them
  const handleDoorsClosed = (nextTab = 'home') => {
    sessionStorage.setItem('derma_fed_welcome_entered', 'true');
    setHasEntered(true);
    setActiveTab(typeof nextTab === 'string' && nextTab ? nextTab : 'home');
  };

  // When operation theatre doors finish sliding open, unmount the welcome gate overlay
  const handleTransitionComplete = () => {
    setShowWelcome(false);
  };

  // Allow returning to the cinematic welcome gate anytime from the footer
  const handleReturnToWelcome = () => {
    sessionStorage.removeItem('derma_fed_welcome_entered');
    setHasEntered(false);
    setShowWelcome(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!authSession) return <AuthGate />;

  return (
    <div
      className={`relative min-h-screen flex flex-col justify-between selection:bg-[#0EA5E9]/25 selection:text-white overflow-x-clip font-sans ${
        theme === 'dark' ? 'bg-[#071326] text-[#F4F9FF]' : 'bg-[#16447D] text-white'
      }`}
    >
      
      {/* 1. Cinematic Operation Theatre Welcome Experience */}
      {showWelcome && (
        <WelcomeGate
          onDoorsClosed={handleDoorsClosed}
          onComplete={handleTransitionComplete}
        />
      )}

      {/* 2. Futuristic Medical Laboratory Spatial Environment (Light & Dark Modes) */}
      <SpatialArchitecturalEnvironment activeTab={activeTab} theme={theme} />

      {/* 3. Master Reference Single Unified Navigation Bar + Mobile Dock */}
      <SpatialDock
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        theme={theme}
        toggleTheme={toggleTheme}
        historyCount={historyItems.length}
      />

      {/* 4. Main Viewport Content (Ice-Blue Lab Contrast Harmonizer) */}
      <main className="lab-page-surface relative z-10 flex-1 flex flex-col w-full max-w-full min-w-0">
        {activeTab === 'home' && (
          <Home
            setActiveTab={setActiveTab}
            activeFile={activeFile}
            setActiveFile={setActiveFile}
            analysisData={analysisData}
            setAnalysisData={setAnalysisData}
            setDomainRejection={setDomainRejection}
          />
        )}

        {activeTab === 'analyze' && (
          <Analyze
            setActiveTab={setActiveTab}
            activeFile={activeFile}
            setActiveFile={setActiveFile}
            analysisData={analysisData}
            setAnalysisData={setAnalysisData}
            domainRejection={domainRejection}
            setDomainRejection={setDomainRejection}
            appSettings={appSettings}
          />
        )}

        {activeTab === 'history' && (
          <History
            historyItems={historyItems}
            onOpenRecord={handleOpenHistoryRecord}
            onDeleteRecord={handleDeleteHistoryRecord}
            onClearHistory={handleClearHistory}
            setActiveTab={setActiveTab}
          />
        )}

        {['research', 'federated', 'evaluation', 'help'].includes(activeTab) && (
          <Research activeTab={activeTab} setActiveTab={setActiveTab} />
        )}

        {activeTab === 'explainability' && (
          <Explainability
            setActiveTab={setActiveTab}
            activeFile={activeFile}
            analysisData={analysisData}
            setAnalysisData={setAnalysisData}
            domainRejection={domainRejection}
            setDomainRejection={setDomainRejection}
            appSettings={appSettings}
          />
        )}

        {activeTab === 'report' && (
          <Report
            setActiveTab={setActiveTab}
            activeFile={activeFile}
            analysisData={analysisData}
            setAnalysisData={setAnalysisData}
            domainRejection={domainRejection}
            setDomainRejection={setDomainRejection}
            appSettings={appSettings}
          />
        )}

        {activeTab === 'settings' && (
          <Settings
            theme={theme}
            toggleTheme={toggleTheme}
            appSettings={appSettings}
            onUpdateSettings={handleUpdateSettings}
            onResetSettings={handleResetSettings}
            historyCount={historyItems.length}
            onClearHistory={handleClearHistory}
          />
        )}
      </main>

      {/* 5. Soft Frosted Glass Footer */}
      <footer className="relative z-10 border-t border-[var(--glass-border-subtle)] bg-[var(--glass-header)] backdrop-blur-lg py-4 px-4 sm:px-8 text-xs text-[#DCEEFF]">
        <div className="max-w-[1560px] mx-auto flex flex-wrap justify-between items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#237DF2] to-[#38BDF8] border border-white/80 text-white flex items-center justify-center font-bold text-[10px] shadow-[0_2px_10px_rgba(37,137,245,0.4)]">
              <span>DF</span>
            </div>
            <div className="flex items-center gap-2 text-[12.5px]">
              <span className="font-bold text-white tracking-tight">DERMA-FED AI</span>
              <span className="text-[#38BDF8]">•</span>
              <span className="font-semibold text-[#7DD3FC]">FEDERATED DERMATOLOGY RESEARCH</span>
            </div>
          </div>

          <div className="text-[12px] text-[#CFE8FF] font-medium">
            Academic Research Platform • MobileViT-XS Federated Prototype Matching &amp; Grad-CAM Studio
          </div>

          <div className="flex items-center gap-4 text-[11.5px] font-semibold text-[#DCEEFF]">
            <span className="hidden md:inline max-w-[190px] truncate text-cyan-200" title={authSession.user?.email}>
              {authSession.user?.email}
            </span>
            <button
              onClick={() => clearUserSession()}
              className="hover:text-rose-200 transition-colors cursor-pointer text-rose-200"
            >
              Logout
            </button>
            <span className="text-[#38BDF8]/45">•</span>
            <button
              onClick={() => {
                setActiveTab('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-[#7DD3FC] transition-colors cursor-pointer"
            >
              Back to Top ↑
            </button>
            <span className="text-[#38BDF8]/45">•</span>
            <button
              onClick={handleReturnToWelcome}
              className="hover:text-white transition-colors cursor-pointer text-[#7DD3FC] font-bold"
            >
              Welcome Gate ↗
            </button>
            <span className="text-[#38BDF8]/45">•</span>
            <button
              onClick={() => {
                setActiveTab('analyze');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-[#7DD3FC] transition-colors cursor-pointer"
            >
              Analyze Lesion
            </button>
          </div>
        </div>
      </footer>

    </div>
  );
}
