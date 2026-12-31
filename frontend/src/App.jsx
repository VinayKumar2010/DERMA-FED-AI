import React, { useState, useEffect, useRef } from 'react';
import SpatialDock from './components/SpatialDock';
import SpatialArchitecturalEnvironment from './components/SpatialArchitecturalEnvironment';
import WelcomeGate from './components/WelcomeGate';
import AuthGate from './components/AuthGate';
import {
  getUserSession,
  getLastSessionClearReason,
  subscribeUserAuthState,
  clearUserSession,
  fetchUserProfile,
  fetchUserHistory,
  clearUserHistory,
  logoutUser,
} from './api/client';
import Home from './pages/Home';
import Analyze from './pages/Analyze';
import History from './pages/History';
import Research from './pages/Research';
import Explainability from './pages/Explainability';
import Report from './pages/Report';
import Settings from './pages/Settings';
import AccountProfile from './pages/AccountProfile';
import AccountSettings from './pages/AccountSettings';
import SecurityHistory from './pages/SecurityHistory';
import ChangePassword from './pages/ChangePassword';
import {
  loadAppSettings,
  saveAppSettings,
  resetAppSettings,
} from './utils/appSettings';
import {
  purgeLegacyUnscopedHistory,
  clearSessionAnalysisCache,
} from './utils/historyStore';

export default function App() {
  const [authSession, setAuthSession] = useState(() => getUserSession());
  const [authNotice, setAuthNotice] = useState(null);
  const [signingOut, setSigningOut] = useState(false);
  const hydratedUserIdRef = useRef(null);
  const prevAuthSessionRef = useRef(authSession);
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
  const [historyCount, setHistoryCount] = useState(0);

  useEffect(() => {
    purgeLegacyUnscopedHistory();
  }, []);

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
  const [hasEntered, setHasEntered] = useState(() => {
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
    const paramTab = urlParams.get('tab');
    if (paramTab) {
      sessionStorage.setItem('derma_fed_pending_tab', paramTab);
      return paramTab;
    }
    return sessionStorage.getItem('derma_fed_pending_tab') || 'home';
  });

  useEffect(() => {
    const wasAuthenticated = Boolean(prevAuthSessionRef.current);
    prevAuthSessionRef.current = authSession;

    if (authSession) {
      sessionStorage.removeItem('derma_fed_pending_tab');
      setAuthNotice(null);
      const uid = authSession.user?.id;
      if (uid && hydratedUserIdRef.current !== uid) {
        hydratedUserIdRef.current = uid;
        fetchUserProfile().catch(() => {});
        fetchUserHistory({ limit: 1, offset: 0 })
          .then((res) => {
            if (res?.pagination && typeof res.pagination.total === 'number') {
              setHistoryCount(res.pagination.total);
            }
          })
          .catch(() => {});
      }
    } else {
      hydratedUserIdRef.current = null;
      setHistoryCount(0);
      setActiveFileState(null);
      setDomainRejection(null);
      setAnalysisDataState(null);
      clearSessionAnalysisCache();
      purgeLegacyUnscopedHistory();
      if (wasAuthenticated && getLastSessionClearReason() === 'expired') {
        setAuthNotice({
          type: 'warning',
          message: 'Your session has expired. Please sign in again to continue.',
        });
      }
    }
  }, [authSession]);
  const [activeFile, setActiveFileState] = useState(null);
  const [domainRejection, setDomainRejection] = useState(null);
  const setActiveFile = (file) => {
    setActiveFileState(file);
    setDomainRejection(null);
  };
  const [analysisData, setAnalysisDataState] = useState(null);
  const setAnalysisData = (data) => {
    setAnalysisDataState(data);
    try {
      if (data) {
        sessionStorage.setItem('derma_fed_analysis_data', JSON.stringify(data));
      } else {
        sessionStorage.removeItem('derma_fed_analysis_data');
      }
    } catch (e) {}

    if (data && data.status === 'success' && getUserSession()) {
      fetchUserHistory({ limit: 1, offset: 0 })
        .then((res) => {
          if (res?.pagination && typeof res.pagination.total === 'number') {
            setHistoryCount(res.pagination.total);
          }
        })
        .catch(() => {});
    }
  };

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      const result = await logoutUser();
      setActiveFileState(null);
      setDomainRejection(null);
      setAnalysisDataState(null);
      setHistoryCount(0);
      clearSessionAnalysisCache();
      purgeLegacyUnscopedHistory();
      if (result && !result.revoked && result.warning) {
        setAuthNotice({ type: 'warning', message: result.warning });
      } else {
        setAuthNotice({ type: 'info', message: 'You have been signed out.' });
      }
    } finally {
      setSigningOut(false);
    }
  };

  const handlePasswordChanged = () => {
    clearUserSession();
    setActiveFileState(null);
    setDomainRejection(null);
    setAnalysisDataState(null);
    setHistoryCount(0);
    clearSessionAnalysisCache();
    purgeLegacyUnscopedHistory();
    setAuthNotice({
      type: 'info',
      message: 'Password updated. All previous sessions have been revoked — please sign in with your new password.',
    });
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

  // When operation theatre doors close at the center, activate the requested workspace tab (or reveal AuthGate if unauthenticated)
  const handleDoorsClosed = (nextTab = 'home') => {
    const resolvedTab = typeof nextTab === 'string' && nextTab ? nextTab : 'home';
    sessionStorage.setItem('derma_fed_welcome_entered', 'true');
    if (!authSession) {
      sessionStorage.setItem('derma_fed_pending_tab', resolvedTab);
    } else {
      sessionStorage.removeItem('derma_fed_pending_tab');
    }
    setHasEntered(true);
    setActiveTab(resolvedTab);
  };

  // When operation theatre doors finish sliding open, unmount the welcome gate overlay
  const handleTransitionComplete = () => {
    setShowWelcome(false);
  };

  // Allow returning to the cinematic welcome gate anytime
  const handleReturnToWelcome = () => {
    sessionStorage.removeItem('derma_fed_welcome_entered');
    setHasEntered(false);
    setShowWelcome(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!authSession) {
    return (
      <div className="relative min-h-screen bg-[#05142C] text-white overflow-x-clip font-sans">
        {showWelcome && (
          <WelcomeGate
            onDoorsClosed={handleDoorsClosed}
            onComplete={handleTransitionComplete}
          />
        )}
        {(hasEntered || !showWelcome) && (
          <AuthGate onReturnToWelcome={handleReturnToWelcome} notice={authNotice} />
        )}
      </div>
    );
  }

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
        historyCount={historyCount}
        user={authSession.user}
        onSignOut={handleSignOut}
        signingOut={signingOut}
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
            user={authSession.user}
            setActiveTab={setActiveTab}
            onHistoryCountChange={setHistoryCount}
          />
        )}

        {activeTab === 'profile' && (
          <AccountProfile user={authSession.user} />
        )}

        {activeTab === 'account-settings' && (
          <AccountSettings
            authSession={authSession}
            setActiveTab={setActiveTab}
            onSignOut={handleSignOut}
            signingOut={signingOut}
          />
        )}

        {activeTab === 'security-history' && (
          <SecurityHistory user={authSession.user} />
        )}

        {activeTab === 'change-password' && (
          <ChangePassword user={authSession.user} onPasswordChanged={handlePasswordChanged} />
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
            historyCount={historyCount}
            onClearHistory={async () => {
              try {
                await clearUserHistory();
                setHistoryCount(0);
              } catch {}
            }}
          />
        )}
      </main>

      {/* 5. Soft Frosted Glass Footer */}
      <footer className="relative z-10 border-t border-[var(--glass-border-subtle)] bg-[var(--glass-header)] backdrop-blur-lg pt-4 pb-[calc(6rem+env(safe-area-inset-bottom))] md:py-4 px-4 sm:px-8 text-xs text-[#DCEEFF]">
        <div className="max-w-[1560px] mx-auto flex flex-wrap justify-between items-center gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#237DF2] to-[#38BDF8] border border-white/80 text-white flex items-center justify-center font-bold text-[10px] shadow-[0_2px_10px_rgba(37,137,245,0.4)] shrink-0">
              <span>DF</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] min-w-0">
              <span className="font-bold text-white tracking-tight">DERMA-FED AI</span>
              <span className="text-[#38BDF8]">•</span>
              <span className="font-semibold text-[#7DD3FC]">FEDERATED DERMATOLOGY RESEARCH</span>
            </div>
          </div>

          <div className="text-[12px] text-[#CFE8FF] font-medium leading-snug">
            Academic Research Platform • MobileViT-XS Federated Prototype Matching &amp; Grad-CAM Studio
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5 md:flex-nowrap md:gap-4 w-full md:w-auto text-[11.5px] font-semibold text-[#DCEEFF]">
            <div className="flex w-full md:w-auto items-center justify-between md:justify-start gap-3 md:gap-4 rounded-xl md:rounded-none border border-[#38BDF8]/25 md:border-0 bg-[#071D3D]/60 md:bg-transparent px-3 py-1.5 md:p-0 min-w-0">
              <span
                className="inline min-w-0 flex-1 md:flex-none max-w-full md:max-w-[190px] truncate text-cyan-200"
                title={authSession.user?.email}
              >
                {authSession.user?.display_name || authSession.user?.email}
              </span>
              <button
                type="button"
                disabled={signingOut}
                onClick={handleSignOut}
                className="shrink-0 min-h-[44px] md:min-h-0 px-3.5 md:px-0 inline-flex items-center justify-center rounded-full md:rounded-none border border-rose-300/35 md:border-0 bg-rose-950/40 md:bg-transparent hover:text-rose-100 md:hover:text-rose-200 transition-colors cursor-pointer text-rose-200 disabled:opacity-50"
              >
                {signingOut ? 'Signing Out...' : 'Logout'}
              </button>
            </div>
            <span className="hidden md:inline text-[#38BDF8]/45">•</span>
            <button
              type="button"
              onClick={() => {
                setActiveTab('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="min-h-[36px] md:min-h-0 inline-flex items-center hover:text-[#7DD3FC] transition-colors cursor-pointer"
            >
              Back to Top ↑
            </button>
            <span className="text-[#38BDF8]/45">•</span>
            <button
              type="button"
              onClick={handleReturnToWelcome}
              className="min-h-[36px] md:min-h-0 inline-flex items-center hover:text-white transition-colors cursor-pointer text-[#7DD3FC] font-bold"
            >
              Welcome Gate ↗
            </button>
            <span className="text-[#38BDF8]/45">•</span>
            <button
              type="button"
              onClick={() => {
                setActiveTab('analyze');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="min-h-[36px] md:min-h-0 inline-flex items-center hover:text-[#7DD3FC] transition-colors cursor-pointer"
            >
              Analyze Lesion
            </button>
          </div>
        </div>
      </footer>

    </div>
  );
}
