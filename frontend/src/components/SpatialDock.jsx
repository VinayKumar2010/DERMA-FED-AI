import React, { useState, useEffect, useRef } from 'react';
import {
  Home as HomeIcon,
  BarChart3,
  BookOpen,
  Box,
  FolderOpen,
  History,
  Settings,
  Menu,
  X,
  Network,
  Sparkles,
  Sun,
  Moon,
  User,
  UserCog,
  ShieldCheck,
  KeyRound,
  LogOut,
  ChevronDown,
} from 'lucide-react';

/**
 * BrandMark — Glowing cyan-blue medical cross with dermal emblem matching the Master Reference.
 */
function BrandCrossEmblem({ className = 'w-7 h-7' }) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="dockCrossGrad" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="50%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
      </defs>
      <path
        d="M23 11C23 8.79086 24.7909 7 27 7H37C39.2091 7 41 8.79086 41 11V23H53C55.2091 23 57 24.7909 57 27V37C57 39.2091 55.2091 41 53 41H41V53C41 55.2091 39.2091 57 37 57H27C24.7909 57 23 55.2091 23 53V41H11C8.79086 41 7 39.2091 7 37V27C7 24.7909 8.79086 23 11 23H23V11Z"
        fill="url(#dockCrossGrad)"
        fillOpacity="0.92"
        stroke="#7DD3FC"
        strokeWidth="2.2"
      />
      <path
        d="M21 37C24.5 34 29 33 32 33C35 33 39.5 34 43 37"
        stroke="#E0F2FE"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M32 38C32 31.5 32.5 23.5 36.5 17"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="27" cy="27" r="2.1" fill="#E0F2FE" />
      <circle cx="38" cy="26" r="1.7" fill="#E0F2FE" />
    </svg>
  );
}

/**
 * SpatialDock — Master Reference Unified Navigation
 *
 * Mirrors the exact top-bar layout of the Master Home Dashboard Reference:
 * - Top-Left: Frosted glass brand badge ("DERMA-FED AI / Federated Dermatology Research")
 * - Top-Center: Centered frosted glass capsule with the exact 5 reference links:
 *     Home | Analyze | Research | Studio | Dossier
 * - Top-Right: Compact frosted glass pills for History (with count badge) & Settings
 * - Mobile (< md): Compact header + 5-tab bottom navigation dock + drawer directory
 */
export default function SpatialDock({
  activeTab = 'home',
  setActiveTab,
  theme = 'light',
  toggleTheme,
  historyCount = 0,
  user = null,
  onSignOut,
  signingOut = false,
}) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [mobileProfileOpen, setMobileProfileOpen] = useState(false);
  const profileMenuRef = useRef(null);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 12);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setProfileMenuOpen(false);
        setMobileProfileOpen(false);
        setMobileDrawerOpen(false);
      }
    };
    const handleMouseDown = (e) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleMouseDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleMouseDown);
    };
  }, []);

  const isResearchActive = ['research', 'federated', 'evaluation', 'help'].includes(activeTab);

  // Exact 5 Master Reference navigation links
  const primaryNavItems = [
    { id: 'home', label: 'Home', icon: HomeIcon, isActive: activeTab === 'home' },
    { id: 'analyze', label: 'Analyze', icon: BarChart3, isActive: activeTab === 'analyze' },
    { id: 'research', label: 'Research', icon: BookOpen, isActive: isResearchActive },
    { id: 'explainability', label: 'Studio', icon: Box, isActive: activeTab === 'explainability' },
    { id: 'report', label: 'Dossier', icon: FolderOpen, isActive: activeTab === 'report' },
  ];

  // Utility & mobile drawer items (preserving every route in the app)
  const utilityNavItems = [
    { id: 'history', label: 'History', icon: History, badge: historyCount },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const drawerDirectoryItems = [
    { id: 'home', label: 'Home Dashboard', icon: HomeIcon, isActive: activeTab === 'home' },
    { id: 'analyze', label: 'Analyze Specimen', icon: BarChart3, isActive: activeTab === 'analyze' },
    { id: 'explainability', label: 'Grad-CAM Studio', icon: Sparkles, isActive: activeTab === 'explainability' },
    { id: 'report', label: 'Clinical Dossier', icon: FolderOpen, isActive: activeTab === 'report' },
    { id: 'federated', label: 'Research — Federated Network', icon: Network, isActive: activeTab === 'federated' || activeTab === 'research' },
    { id: 'evaluation', label: 'Research — Model Evaluation', icon: BarChart3, isActive: activeTab === 'evaluation' },
    { id: 'help', label: 'Research — Architecture & Guide', icon: BookOpen, isActive: activeTab === 'help' },
    { id: 'history', label: 'Analysis History', icon: History, badge: historyCount, isActive: activeTab === 'history' },
    { id: 'settings', label: 'Workstation Settings', icon: Settings, isActive: activeTab === 'settings' },
  ];

  const mobileBottomItems = [
    primaryNavItems[0], // Home
    primaryNavItems[1], // Analyze
    primaryNavItems[2], // Research
    primaryNavItems[3], // Studio
  ];

  const handleTabClick = (id) => {
    if (setActiveTab) {
      setActiveTab(id);
    }
    setMobileDrawerOpen(false);
    setProfileMenuOpen(false);
    setMobileProfileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleProfileAction = (action) => {
    setProfileMenuOpen(false);
    setMobileProfileOpen(false);
    setMobileDrawerOpen(false);
    if (action === 'signout') {
      if (onSignOut) onSignOut();
      return;
    }
    if (setActiveTab) {
      setActiveTab(action);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const profileMenuItems = [
    { id: 'profile', label: 'My Profile', icon: User },
    { id: 'account-settings', label: 'Account Settings', icon: UserCog },
    { id: 'history', label: 'Analysis History', icon: History },
    { id: 'security-history', label: 'Security & Login History', icon: ShieldCheck },
    { id: 'change-password', label: 'Change Password', icon: KeyRound },
    { id: 'signout', label: 'Sign Out', icon: LogOut, danger: true },
  ];

  const displayAccountLabel = user?.display_name || user?.email || 'Account';
  const accountInitial = String(displayAccountLabel || 'U').trim().slice(0, 1).toUpperCase();
  const isAccountTab = ['profile', 'account-settings', 'security-history', 'change-password'].includes(activeTab);

  const currentTabLabel =
    activeTab === 'home' ? 'Home' :
    activeTab === 'analyze' ? 'Analyze' :
    isResearchActive ? 'Research' :
    activeTab === 'explainability' ? 'Studio' :
    activeTab === 'report' ? 'Dossier' :
    activeTab === 'history' ? 'History' :
    activeTab === 'profile' ? 'Profile' :
    activeTab === 'account-settings' ? 'Account' :
    activeTab === 'security-history' ? 'Security' :
    activeTab === 'change-password' ? 'Password' :
    activeTab === 'settings' ? 'Settings' : 'Workstation';

  return (
    <>
      {/* =========================================================================
          1. DESKTOP & TABLET FLOATING REFERENCE HEADER BAR (md: & UP)
          ========================================================================= */}
      <header className="hidden md:block fixed top-0 inset-x-0 z-50 pt-4 px-4 lg:px-10 pointer-events-none">
        <div className="max-w-[1580px] mx-auto flex items-center justify-between gap-2 lg:gap-4 pointer-events-none">

          {/* TOP-LEFT: Frosted Brand Capsule matching reference */}
          <button
            type="button"
            onClick={() => handleTabClick('home')}
            className="pointer-events-auto spatial-dock-capsule flex items-center gap-2 lg:gap-3 pl-2.5 pr-3 lg:pl-4 lg:pr-5 py-1.5 lg:py-2 cursor-pointer group select-none shrink-0"
          >
            <BrandCrossEmblem className="w-7 h-7 lg:w-9 lg:h-9 shrink-0 drop-shadow-[0_2px_10px_rgba(14,165,233,0.45)] group-hover:scale-105 transition-transform" />
            <div className="flex flex-col text-left">
              <span className="nav-brand-title font-sans font-extrabold text-[12px] lg:text-[15.5px] tracking-tight text-[#0A2548] leading-none whitespace-nowrap">
                DERMA-FED <span className="text-[#0EA5E9]">AI</span>
              </span>
              <span className="nav-brand-sub hidden xl:block text-[10.5px] font-medium text-[#2E5482] mt-0.5 leading-none whitespace-nowrap">
                Federated Dermatology Research
              </span>
            </div>
          </button>

          {/* TOP-CENTER: Exact 5-Tab Centered Navigation Pill */}
          <div className="flex justify-center min-w-0 pointer-events-none">
            <nav
              aria-label="Primary Workstation Navigation"
              className={`pointer-events-auto spatial-dock-capsule flex items-center gap-0.5 lg:gap-1.5 p-1 lg:p-1.5 transition-all duration-200 ${
                scrolled ? 'shadow-[0_14px_38px_rgba(10,44,96,0.32)]' : ''
              }`}
            >
              {primaryNavItems.map((item) => {
                const ItemIcon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleTabClick(item.id)}
                    aria-current={item.isActive ? 'page' : undefined}
                    className={`relative flex items-center gap-1 lg:gap-2 px-2.5 lg:px-5 py-1.5 lg:py-2 rounded-full text-[11.5px] lg:text-[13.5px] font-sans whitespace-nowrap transition-all duration-200 cursor-pointer shrink-0 ${
                      item.isActive
                        ? 'bg-gradient-to-r from-[#237DF2] via-[#38A4FF] to-[#52CEFF] text-white font-bold shadow-[0_4px_18px_rgba(37,137,245,0.52),inset_0_1px_0_rgba(255,255,255,0.50)] border border-white/65'
                        : 'nav-link-inactive text-[#0E2B50] hover:text-[#071A33] hover:bg-white/50 border border-transparent font-semibold'
                    }`}
                  >
                    <ItemIcon
                      className={`w-3.5 h-3.5 lg:w-4 lg:h-4 shrink-0 ${
                        item.isActive ? 'text-white' : 'text-[#1D6FD8]'
                      }`}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* TOP-RIGHT: Compact Frosted History, Settings & Theme Toggle Utilities */}
          <div className="pointer-events-auto flex items-center gap-1 lg:gap-1.5 justify-end shrink-0">
            {utilityNavItems.map((item) => {
              const isActive = activeTab === item.id;
              const ItemIcon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTabClick(item.id)}
                  aria-label={item.label}
                  aria-current={isActive ? 'page' : undefined}
                  title={item.label}
                  className={`spatial-dock-capsule flex items-center gap-1.5 px-2.5 lg:px-3 py-1.5 lg:py-2 text-[12px] font-sans font-semibold cursor-pointer transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-[#237DF2] to-[#4AC3FF] text-white border-white/80 shadow-[0_4px_16px_rgba(37,137,245,0.45)]'
                      : 'nav-link-inactive text-[#0E2B50] hover:bg-white/70 opacity-90 hover:opacity-100'
                  }`}
                >
                  <ItemIcon className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-[#1D6FD8]'}`} />
                  <span className="hidden 2xl:inline">{item.label}</span>
                  {item.badge > 0 && (
                    <span
                      className={`text-[9.5px] font-mono px-1.5 py-0.2 rounded-full leading-tight font-bold ${
                        isActive ? 'bg-white text-[#1D4ED8]' : 'bg-[#0EA5E9] text-white'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

            {toggleTheme && (
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle Light/Dark Theme"
                title={theme === 'dark' ? 'Switch to Light Lab Glass' : 'Switch to Dark Lab Glass'}
                className="spatial-dock-capsule w-9 h-9 flex items-center justify-center cursor-pointer transition-all hover:scale-105"
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-[#7DD3FC]" />
                ) : (
                  <Moon className="w-4 h-4 text-[#1D6FD8]" />
                )}
              </button>
            )}

            {/* Desktop Top-Right Profile Dropdown */}
            <div ref={profileMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={profileMenuOpen}
                aria-label="Profile Menu"
                title={user?.email || 'Account Profile'}
                className={`spatial-dock-capsule flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 text-[12px] font-sans font-semibold cursor-pointer transition-all ${
                  isAccountTab || profileMenuOpen
                    ? 'bg-gradient-to-r from-[#237DF2] to-[#4AC3FF] text-white border-white/80 shadow-[0_4px_16px_rgba(37,137,245,0.45)]'
                    : 'nav-link-inactive text-[#0E2B50] hover:bg-white/70 opacity-95 hover:opacity-100'
                }`}
              >
                <span className="w-7 h-7 rounded-full bg-gradient-to-br from-[#237DF2] to-[#38BDF8] border border-white/80 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  {accountInitial}
                </span>
                <span className="hidden xl:inline max-w-[130px] truncate">{displayAccountLabel}</span>
                <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform ${profileMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  aria-label="Account Menu"
                  className={`absolute right-0 mt-2.5 w-64 rounded-[22px] border p-2 shadow-[0_20px_50px_rgba(6,24,52,0.5)] backdrop-blur-2xl z-50 ${
                    theme === 'dark'
                      ? 'bg-[#081A34]/95 border-[#38BDF8]/30 text-white'
                      : 'bg-[#0B2A55]/92 border-[#7DD3FC]/45 text-white'
                  }`}
                >
                  <div className="px-3 py-2.5 border-b border-white/15 mb-1.5">
                    <div className="text-xs font-bold text-white truncate">{user?.display_name || 'Researcher Account'}</div>
                    <div className="text-[11px] font-mono text-[#BAE6FD] truncate" title={user?.email}>
                      {user?.email || 'Authenticated session'}
                    </div>
                  </div>
                  <div className="space-y-1">
                    {profileMenuItems.map((item) => {
                      const ItemIcon = item.icon;
                      const isCurrent = item.id !== 'signout' && activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="menuitem"
                          disabled={item.id === 'signout' && signingOut}
                          onClick={() => handleProfileAction(item.id)}
                          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-left transition-colors cursor-pointer ${
                            item.danger
                              ? 'text-rose-200 hover:bg-rose-500/20'
                              : isCurrent
                              ? 'bg-[#237DF2]/40 text-white border border-[#7DD3FC]/40'
                              : 'text-[#E0F2FE] hover:bg-white/15'
                          }`}
                        >
                          <ItemIcon className={`w-4 h-4 shrink-0 ${item.danger ? 'text-rose-300' : 'text-[#7DD3FC]'}`} />
                          <span>{item.id === 'signout' && signingOut ? 'Signing Out...' : item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* =========================================================================
          2. MOBILE TOP HEADER BAR (< md screens)
          ========================================================================= */}
      <header className="md:hidden fixed top-0 inset-x-0 z-40 px-2.5 min-[360px]:px-3 py-2 bg-[var(--glass-nav)] backdrop-blur-2xl border-b border-[var(--glass-border)] flex items-center justify-between gap-2 shadow-[0_6px_24px_rgba(14,58,115,0.14)]">
        <button
          type="button"
          onClick={() => handleTabClick('home')}
          className="flex items-center gap-2 cursor-pointer select-none active:opacity-80 min-w-0"
        >
          <div className="w-8 h-8 rounded-full bg-white/85 border border-white flex items-center justify-center shadow-sm shrink-0">
            <BrandCrossEmblem className="w-5 h-5" />
          </div>
          <div className="flex flex-col text-left min-w-0">
            <span className="nav-brand-title font-sans font-extrabold text-[12px] min-[360px]:text-[12.5px] tracking-tight text-[#0E2F5C] leading-none truncate">
              DERMA-FED <span className="text-[#1D6FD8]">AI</span>
            </span>
            <span className="nav-brand-sub text-[8px] font-medium text-[#355A86] mt-0.5 leading-none truncate">
              Federated Dermatology
            </span>
          </div>
        </button>

        <div className="hidden min-[360px]:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/25 border border-white/50 font-mono text-[10px] nav-link-inactive font-bold shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-[#0EA5E9] shrink-0" />
          <span className="truncate max-w-[82px]">{currentTabLabel}</span>
        </div>

        <div className="flex items-center gap-1.5">
          {toggleTheme && (
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle Clinical Theme"
              className="w-9 h-9 rounded-full flex items-center justify-center bg-white/25 hover:bg-white/40 border border-white/50 shadow-sm active:scale-95 transition-all cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-[#7DD3FC]" /> : <Moon className="w-4 h-4 text-[#0E3A73]" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setMobileDrawerOpen(false);
              setMobileProfileOpen((v) => !v);
            }}
            aria-label="Open Account Menu"
            aria-expanded={mobileProfileOpen}
            className="w-9 h-9 rounded-full flex items-center justify-center bg-gradient-to-br from-[#237DF2] to-[#38BDF8] text-white text-xs font-bold border border-white/80 shadow-sm active:scale-95 transition-all cursor-pointer"
          >
            {accountInitial}
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileProfileOpen(false);
              setMobileDrawerOpen(!mobileDrawerOpen);
            }}
            aria-label="Open Navigation Menu"
            className="w-9 h-9 rounded-full flex items-center justify-center nav-link-inactive bg-white/25 hover:bg-white/40 border border-white/50 shadow-sm active:scale-95 transition-all cursor-pointer"
          >
            {mobileDrawerOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* =========================================================================
          2B. MOBILE PROFILE & ACCOUNT MENU SHEET (< md screens)
          ========================================================================= */}
      {mobileProfileOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-[#071832]/55 backdrop-blur-md overflow-y-auto p-3 pt-16 pb-24"
          onClick={() => setMobileProfileOpen(false)}
        >
          <div
            role="menu"
            aria-label="Mobile Account Menu"
            className="spatial-window max-w-sm mx-auto p-4 rounded-[26px] space-y-2 border border-[#7DD3FC]/40 bg-[#081F42]/95 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/15">
              <div className="min-w-0">
                <div className="text-sm font-bold text-white truncate">{user?.display_name || 'Account Menu'}</div>
                <div className="text-[11px] font-mono text-[#BAE6FD] truncate">{user?.email}</div>
              </div>
              <button
                type="button"
                onClick={() => setMobileProfileOpen(false)}
                className="w-9 h-9 rounded-full bg-white/10 border border-white/25 flex items-center justify-center text-white shrink-0"
                aria-label="Close Account Menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5 pt-1">
              {profileMenuItems.map((item) => {
                const ItemIcon = item.icon;
                const isCurrent = item.id !== 'signout' && activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="menuitem"
                    disabled={item.id === 'signout' && signingOut}
                    onClick={() => handleProfileAction(item.id)}
                    className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-[13px] font-semibold text-left transition-colors cursor-pointer ${
                      item.danger
                        ? 'bg-rose-500/15 border border-rose-400/35 text-rose-100'
                        : isCurrent
                        ? 'bg-gradient-to-r from-[#237DF2] to-[#4AC3FF] text-white font-bold shadow-md'
                        : 'text-white hover:bg-white/15'
                    }`}
                  >
                    <ItemIcon className={`w-4 h-4 shrink-0 ${item.danger ? 'text-rose-200' : 'text-[#7DD3FC]'}`} />
                    <span>{item.id === 'signout' && signingOut ? 'Signing Out...' : item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          3. MOBILE FULL NAVIGATION DRAWER (< md screens)
          ========================================================================= */}
      {mobileDrawerOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-[#0B2240]/35 backdrop-blur-md overflow-y-auto p-3 pt-16 pb-24"
          onClick={() => setMobileDrawerOpen(false)}
        >
          <div
            className="spatial-window max-w-sm mx-auto p-4 rounded-[26px] space-y-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-[var(--glass-border-subtle)] text-[11px] font-mono font-bold text-[#7DD3FC]">
              <span>WORKSTATION DIRECTORY</span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="w-8 h-8 rounded-full bg-[var(--glass-nested-bg)] border border-[var(--glass-border)] flex items-center justify-center text-white"
                aria-label="Close Menu"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {drawerDirectoryItems.map((item) => {
              const ItemIcon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTabClick(item.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-[13px] font-sans transition-all cursor-pointer active:scale-[0.98] ${
                    item.isActive
                      ? 'bg-gradient-to-r from-[#237DF2] to-[#4AC3FF] text-white font-bold shadow-md'
                      : 'text-white hover:bg-white/15 font-semibold'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <ItemIcon className={`w-4 h-4 ${item.isActive ? 'text-white' : 'text-[#7DD3FC]'}`} />
                    <span>{item.label}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {item.badge > 0 && (
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold ${
                          item.isActive ? 'bg-white text-[#1D4ED8]' : 'bg-[#0EA5E9] text-white'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                    {item.isActive && (
                      <span className="text-[9px] font-mono text-white/90 px-2 py-0.5 rounded-full bg-white/20">
                        ACTIVE
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* =========================================================================
          4. MOBILE FIXED BOTTOM DOCK (< md screens)
          ========================================================================= */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="md:hidden fixed bottom-2.5 inset-x-2.5 max-w-lg mx-auto z-40 pb-[max(0px,env(safe-area-inset-bottom))]"
      >
        <div className="spatial-dock-capsule flex items-center justify-between gap-1 p-1.5 shadow-[0_14px_38px_rgba(14,58,115,0.28)]">
          {mobileBottomItems.map((item) => {
            const ItemIcon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleTabClick(item.id)}
                aria-label={item.label}
                aria-current={item.isActive ? 'page' : undefined}
                className={`relative flex-1 min-w-0 min-h-[46px] flex flex-col items-center justify-center py-1 px-0.5 rounded-full transition-all duration-150 cursor-pointer active:scale-95 ${
                  item.isActive
                    ? 'bg-gradient-to-r from-[#237DF2] to-[#4AC3FF] text-white font-bold shadow-[0_4px_14px_rgba(37,137,245,0.45)]'
                    : theme === 'dark'
                    ? 'text-[#DCEEFF] hover:bg-white/10 font-semibold'
                    : 'text-[#12335B] hover:bg-white/60 font-semibold'
                }`}
              >
                <ItemIcon
                  className={`w-4 h-4 ${
                    item.isActive
                      ? 'text-white'
                      : theme === 'dark'
                      ? 'text-[#7DD3FC]'
                      : 'text-[#1D6FD8]'
                  }`}
                />
                <span
                  className={`text-[9.5px] tracking-tight mt-0.5 leading-none ${
                    item.isActive
                      ? 'font-bold text-white'
                      : theme === 'dark'
                      ? 'font-semibold text-[#DCEEFF]'
                      : 'font-semibold text-[#12335B]'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMobileDrawerOpen((prev) => !prev)}
            aria-label="Dossier & More"
            className={`relative flex-1 min-w-0 min-h-[46px] flex flex-col items-center justify-center py-1 px-0.5 rounded-full transition-all duration-150 cursor-pointer active:scale-95 ${
              mobileDrawerOpen || ['report', 'history', 'settings'].includes(activeTab)
                ? 'bg-gradient-to-r from-[#237DF2] to-[#4AC3FF] text-white font-bold shadow-[0_4px_14px_rgba(37,137,245,0.45)]'
                : theme === 'dark'
                ? 'text-[#DCEEFF] hover:bg-white/10 font-semibold'
                : 'text-[#12335B] hover:bg-white/60 font-semibold'
            }`}
          >
            <FolderOpen
              className={`w-4 h-4 ${
                mobileDrawerOpen || ['report', 'history', 'settings'].includes(activeTab)
                  ? 'text-white'
                  : theme === 'dark'
                  ? 'text-[#7DD3FC]'
                  : 'text-[#1D6FD8]'
              }`}
            />
            <span
              className={`text-[9.5px] tracking-tight mt-0.5 leading-none font-semibold ${
                mobileDrawerOpen || ['report', 'history', 'settings'].includes(activeTab)
                  ? 'text-white'
                  : theme === 'dark'
                  ? 'text-[#DCEEFF]'
                  : 'text-[#12335B]'
              }`}
            >
              Dossier
            </span>
            {historyCount > 0 && (
              <span className="absolute top-1 right-1.5 w-3.5 h-3.5 rounded-full bg-[#0EA5E9] text-white text-[8px] font-mono font-bold flex items-center justify-center">
                {historyCount > 9 ? '9+' : historyCount}
              </span>
            )}
          </button>
        </div>
      </nav>
    </>
  );
}
