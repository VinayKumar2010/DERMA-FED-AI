import React, { useState, useEffect } from 'react';
import {
  User,
  Mail,
  Building2,
  Stethoscope,
  CalendarClock,
  Save,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { SpatialPanel, SpatialToolbar, SpatialButton } from '../components/spatial';
import { fetchUserProfile, updateUserProfile } from '../api/client';
import { getUserErrorMessage } from '../utils/userMessages';

function formatTimestamp(iso) {
  if (!iso) return 'Not available';
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return String(iso);
    return dt.toLocaleString();
  } catch {
    return String(iso);
  }
}

export default function AccountProfile({ user, onProfileUpdated }) {
  const [profile, setProfile] = useState(user || null);
  const [displayName, setDisplayName] = useState(user?.display_name || '');
  const [institution, setInstitution] = useState(user?.institution || '');
  const [clinicalRole, setClinicalRole] = useState(user?.clinical_role || '');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const hydrateFields = (nextUser) => {
    setProfile(nextUser || null);
    setDisplayName(nextUser?.display_name || '');
    setInstitution(nextUser?.institution || '');
    setClinicalRole(nextUser?.clinical_role || '');
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetchUserProfile()
      .then((fresh) => {
        if (!active) return;
        hydrateFields(fresh);
        if (onProfileUpdated && fresh) onProfileUpdated(fresh);
      })
      .catch((err) => {
        if (!active) return;
        setError(getUserErrorMessage(err, { action: 'profile' }));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');

    const rawPairs = [
      ['Display Name', displayName, 80],
      ['Institution', institution, 120],
      ['Clinical Role', clinicalRole, 80],
    ];
    for (const [label, raw, maxLen] of rawPairs) {
      if (raw.length > 0 && !raw.trim()) {
        setError(`${label} cannot contain only whitespace. Clear the field completely or enter text.`);
        return;
      }
      if (raw.trim().length > maxLen) {
        setError(`${label} must be ${maxLen} characters or fewer.`);
        return;
      }
    }

    setSaving(true);
    try {
      const updated = await updateUserProfile({
        display_name: displayName.trim(),
        institution: institution.trim(),
        clinical_role: clinicalRole.trim(),
      });
      hydrateFields(updated);
      if (onProfileUpdated && updated) onProfileUpdated(updated);
      setSuccess('Profile saved to your authenticated account.');
    } catch (err) {
      setError(getUserErrorMessage(err, { action: 'profile' }));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col justify-between pt-20 sm:pt-[86px] pb-8 px-3 sm:px-6 lg:px-8 xl:px-12 w-full max-w-[1200px] mx-auto space-y-6">
      <SpatialPanel variant="window" padding="none" className="overflow-hidden">
        <SpatialToolbar
          title="derma-fed.spatial // my-profile"
          statusBadge={profile?.email || 'AUTHENTICATED USER'}
          leftControls={
            <div className="flex items-center gap-2 text-[11px] font-mono text-[#E8EEF2]">
              <User className="w-3.5 h-3.5 text-[#7DD3FC]" />
              <span className="font-bold tracking-wider uppercase">My Profile</span>
            </div>
          }
        />

        <div className="p-4 sm:p-6 lg:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/[0.08]">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#237DF2] to-[#38BDF8] border border-white/60 flex items-center justify-center text-white text-lg font-bold shadow-[0_6px_20px_rgba(37,137,245,0.4)] shrink-0">
                {(profile?.display_name || profile?.email || 'U').slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-bold text-white truncate">
                  {profile?.display_name || 'Researcher Profile'}
                </h1>
                <p className="text-xs sm:text-sm text-[#BAE6FD] truncate">
                  {profile?.email || 'Signed-in account'}
                </p>
              </div>
            </div>

            <div className="text-[11px] font-mono text-[#CFE8FF]/85 space-y-0.5 sm:text-right">
              <div className="flex items-center sm:justify-end gap-1.5">
                <CalendarClock className="w-3.5 h-3.5 text-[#7DD3FC]" />
                <span>Created: {formatTimestamp(profile?.created_at)}</span>
              </div>
              <div>Last Updated: {formatTimestamp(profile?.updated_at)}</div>
            </div>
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

          {success && (
            <div
              role="status"
              className="flex items-center gap-2.5 rounded-2xl border border-emerald-400/40 bg-emerald-950/50 px-4 py-3 text-xs sm:text-sm text-emerald-100"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2.5 text-sm text-[#CFE8FF]">
              <RefreshCw className="w-4 h-4 animate-spin text-[#7DD3FC]" />
              <span>Loading authenticated profile...</span>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="block space-y-1.5 md:col-span-2">
                  <span className="flex items-center gap-2 text-xs font-semibold text-[#DCEEFF]">
                    <Mail className="w-3.5 h-3.5 text-[#7DD3FC]" />
                    <span>Email Address (Read-Only Account Identity)</span>
                  </span>
                  <input
                    id="profile-email"
                    name="email"
                    type="email"
                    value={profile?.email || ''}
                    readOnly
                    disabled
                    className="w-full min-h-[46px] rounded-xl border border-white/15 bg-black/30 px-4 text-sm text-[#BAE6FD]/80 cursor-not-allowed outline-none"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="flex items-center gap-2 text-xs font-semibold text-[#DCEEFF]">
                    <User className="w-3.5 h-3.5 text-[#7DD3FC]" />
                    <span>Display Name</span>
                  </span>
                  <input
                    id="profile-display-name"
                    name="display_name"
                    type="text"
                    maxLength={80}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g., Dr. A. Rivera"
                    className="w-full min-h-[46px] rounded-xl border border-white/20 bg-black/35 focus:border-[#38BDF8] px-4 text-base sm:text-sm text-white placeholder:text-white/40 outline-none"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="flex items-center gap-2 text-xs font-semibold text-[#DCEEFF]">
                    <Stethoscope className="w-3.5 h-3.5 text-[#7DD3FC]" />
                    <span>Clinical Role</span>
                  </span>
                  <input
                    id="profile-clinical-role"
                    name="clinical_role"
                    type="text"
                    maxLength={80}
                    value={clinicalRole}
                    onChange={(e) => setClinicalRole(e.target.value)}
                    placeholder="e.g., Dermatology Researcher"
                    className="w-full min-h-[46px] rounded-xl border border-white/20 bg-black/35 focus:border-[#38BDF8] px-4 text-base sm:text-sm text-white placeholder:text-white/40 outline-none"
                  />
                </label>

                <label className="block space-y-1.5 md:col-span-2">
                  <span className="flex items-center gap-2 text-xs font-semibold text-[#DCEEFF]">
                    <Building2 className="w-3.5 h-3.5 text-[#7DD3FC]" />
                    <span>Institution / Laboratory</span>
                  </span>
                  <input
                    id="profile-institution"
                    name="institution"
                    type="text"
                    maxLength={120}
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    placeholder="e.g., University Medical Research Center"
                    className="w-full min-h-[46px] rounded-xl border border-white/20 bg-black/35 focus:border-[#38BDF8] px-4 text-base sm:text-sm text-white placeholder:text-white/40 outline-none"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <p className="text-[11.5px] text-[#CFE8FF]/75">
                  Profile updates are scoped strictly to your authenticated JWT account.
                </p>
                <SpatialButton
                  type="submit"
                  variant="teal"
                  size="lg"
                  icon={Save}
                  loading={saving}
                  disabled={saving}
                >
                  {saving ? 'Saving Profile...' : 'Save Profile'}
                </SpatialButton>
              </div>
            </form>
          )}
        </div>
      </SpatialPanel>
    </div>
  );
}
