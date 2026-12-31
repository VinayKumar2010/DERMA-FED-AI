import React from 'react';
import {
  UserCog,
  User,
  KeyRound,
  ShieldCheck,
  History as HistoryIcon,
  LogOut,
  Sliders,
  Lock,
} from 'lucide-react';
import { SpatialPanel, SpatialToolbar, SpatialButton } from '../components/spatial';

export default function AccountSettings({
  authSession,
  setActiveTab,
  onSignOut,
  signingOut = false,
}) {
  const user = authSession?.user || {};
  const expiresLabel = authSession?.expiresAt
    ? new Date(authSession.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '60-minute memory window';

  return (
    <div className="flex-1 flex flex-col justify-between pt-20 sm:pt-[86px] pb-8 px-3 sm:px-6 lg:px-8 xl:px-12 w-full max-w-[1200px] mx-auto space-y-6">
      <SpatialPanel variant="window" padding="none" className="overflow-hidden">
        <SpatialToolbar
          title="derma-fed.spatial // account-settings"
          statusBadge={user.email || 'JWT SESSION ACTIVE'}
          leftControls={
            <div className="flex items-center gap-2 text-[11px] font-mono text-[#E8EEF2]">
              <UserCog className="w-3.5 h-3.5 text-[#7DD3FC]" />
              <span className="font-bold tracking-wider uppercase">Account Settings</span>
            </div>
          }
        />

        <div className="p-4 sm:p-6 lg:p-8 space-y-6">
          <div className="rounded-2xl border border-[#38BDF8]/30 bg-[#082246]/55 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#7DD3FC]">
                <Lock className="w-3.5 h-3.5" />
                <span>Authenticated Account Session</span>
              </div>
              <h1 className="text-lg sm:text-xl font-bold text-white truncate">
                {user.display_name || user.email || 'Authenticated User'}
              </h1>
              <p className="text-xs sm:text-sm text-[#BAE6FD] truncate">{user.email}</p>
            </div>
            <div className="rounded-xl border border-white/15 bg-black/25 px-3.5 py-2.5 text-[11.5px] font-mono text-[#DCEEFF] space-y-0.5 shrink-0">
              <div>Token Policy: 60-min RAM JWT</div>
              <div>Session Window Ends: {expiresLabel}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-5 rounded-[22px] bg-white/[0.04] border border-white/[0.12] flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <User className="w-4 h-4 text-[#7DD3FC]" />
                  <span>Identity &amp; Affiliation</span>
                </div>
                <p className="text-xs text-[#CFE8FF]/85 leading-relaxed">
                  Manage your display name, medical institution, and clinical role shown on your workspace account.
                </p>
              </div>
              <SpatialButton variant="secondary" size="sm" icon={User} onClick={() => setActiveTab('profile')}>
                Open My Profile
              </SpatialButton>
            </div>

            <div className="p-5 rounded-[22px] bg-white/[0.04] border border-white/[0.12] flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <KeyRound className="w-4 h-4 text-[#7DD3FC]" />
                  <span>Password &amp; Credential Protection</span>
                </div>
                <p className="text-xs text-[#CFE8FF]/85 leading-relaxed">
                  Update your Argon2-protected password. Updating revokes all existing sessions and requires fresh sign-in.
                </p>
              </div>
              <SpatialButton variant="secondary" size="sm" icon={KeyRound} onClick={() => setActiveTab('change-password')}>
                Change Password
              </SpatialButton>
            </div>

            <div className="p-5 rounded-[22px] bg-white/[0.04] border border-white/[0.12] flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <ShieldCheck className="w-4 h-4 text-[#34D399]" />
                  <span>Security &amp; Audit Activity</span>
                </div>
                <p className="text-xs text-[#CFE8FF]/85 leading-relaxed">
                  Inspect your account&apos;s signup, sign-in, password change, and sign-out audit log.
                </p>
              </div>
              <SpatialButton variant="secondary" size="sm" icon={ShieldCheck} onClick={() => setActiveTab('security-history')}>
                View Security History
              </SpatialButton>
            </div>

            <div className="p-5 rounded-[22px] bg-white/[0.04] border border-white/[0.12] flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <HistoryIcon className="w-4 h-4 text-[#C5A878]" />
                  <span>Saved Analysis Metadata</span>
                </div>
                <p className="text-xs text-[#CFE8FF]/85 leading-relaxed">
                  Review or delete your server-stored inference metadata records scoped exclusively to your account.
                </p>
              </div>
              <SpatialButton variant="secondary" size="sm" icon={HistoryIcon} onClick={() => setActiveTab('history')}>
                Open Analysis History
              </SpatialButton>
            </div>
          </div>

          <div className="rounded-2xl border border-white/12 bg-black/25 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Sliders className="w-4 h-4 text-[#7DD3FC]" />
                <span>Workstation Display &amp; Operator API Key Settings</span>
              </div>
              <p className="text-xs text-[#CFE8FF]/80">
                Theme selection, Grad-CAM defaults, PDF options, and operator API keys remain separated in Workstation Settings.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <SpatialButton variant="secondary" size="sm" icon={Sliders} onClick={() => setActiveTab('settings')}>
                Workstation Settings
              </SpatialButton>
              <SpatialButton
                variant="danger"
                size="sm"
                icon={LogOut}
                loading={signingOut}
                disabled={signingOut}
                onClick={onSignOut}
              >
                Sign Out
              </SpatialButton>
            </div>
          </div>
        </div>
      </SpatialPanel>
    </div>
  );
}
