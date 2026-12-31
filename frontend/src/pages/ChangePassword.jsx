import React, { useState } from 'react';
import {
  KeyRound,
  Eye,
  EyeOff,
  ShieldAlert,
  AlertTriangle,
  Lock,
} from 'lucide-react';
import { SpatialPanel, SpatialToolbar, SpatialButton } from '../components/spatial';
import { changeUserPassword } from '../api/client';
import { getUserErrorMessage } from '../utils/userMessages';

export default function ChangePassword({ user, onPasswordChanged }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (!currentPassword) {
      setError('Enter your current password.');
      return;
    }
    if (newPassword.length < 10 || newPassword.length > 128) {
      setError('New password must contain between 10 and 128 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setSaving(true);
    try {
      await changeUserPassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      if (onPasswordChanged) {
        onPasswordChanged();
      }
    } catch (err) {
      setError(getUserErrorMessage(err, { action: 'change_password' }));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col justify-between pt-20 sm:pt-[86px] pb-8 px-3 sm:px-6 lg:px-8 xl:px-12 w-full max-w-[920px] mx-auto space-y-6">
      <SpatialPanel variant="window" padding="none" className="overflow-hidden">
        <SpatialToolbar
          title="derma-fed.spatial // change-password"
          statusBadge={user?.email || 'RE-AUTH REQUIRED ON SAVE'}
          leftControls={
            <div className="flex items-center gap-2 text-[11px] font-mono text-[#E8EEF2]">
              <KeyRound className="w-3.5 h-3.5 text-[#7DD3FC]" />
              <span className="font-bold tracking-wider uppercase">Change Password</span>
            </div>
          }
        />

        <div className="p-4 sm:p-6 lg:p-8 space-y-5">
          <div className="rounded-2xl border border-amber-400/30 bg-amber-950/35 p-4 flex items-start gap-3 text-xs sm:text-sm text-amber-100">
            <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <span>
              Changing your password immediately increments your session version and revokes all active tokens. You will be signed out and must log in again.
            </span>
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

          <form onSubmit={handleSubmit} className="space-y-4">
            {[
              {
                id: 'change-current-password',
                name: 'current_password',
                label: 'Current Password',
                value: currentPassword,
                setValue: setCurrentPassword,
                show: showCurrent,
                toggleShow: () => setShowCurrent((v) => !v),
                autoComplete: 'current-password',
                minLen: 1,
                placeholder: 'Enter current password',
              },
              {
                id: 'change-new-password',
                name: 'new_password',
                label: 'New Password (10–128 characters)',
                value: newPassword,
                setValue: setNewPassword,
                show: showNew,
                toggleShow: () => setShowNew((v) => !v),
                autoComplete: 'new-password',
                minLen: 10,
                placeholder: 'Minimum 10 characters',
              },
              {
                id: 'change-confirm-password',
                name: 'confirm_new_password',
                label: 'Confirm New Password',
                value: confirmPassword,
                setValue: setConfirmPassword,
                show: showConfirm,
                toggleShow: () => setShowConfirm((v) => !v),
                autoComplete: 'new-password',
                minLen: 10,
                placeholder: 'Re-enter new password',
              },
            ].map((field) => (
              <label key={field.id} className="block space-y-1.5">
                <span className="flex items-center gap-2 text-xs font-semibold text-[#DCEEFF]">
                  <Lock className="w-3.5 h-3.5 text-[#7DD3FC]" />
                  <span>{field.label}</span>
                </span>
                <span className="flex min-h-[48px] items-center gap-2 rounded-xl border border-white/20 bg-black/35 focus-within:border-[#38BDF8] pl-4 pr-1 transition-colors">
                  <input
                    id={field.id}
                    name={field.name}
                    type={field.show ? 'text' : 'password'}
                    autoComplete={field.autoComplete}
                    required
                    minLength={field.minLen}
                    maxLength={128}
                    value={field.value}
                    onChange={(e) => field.setValue(e.target.value)}
                    placeholder={field.placeholder}
                    className="min-w-0 w-full bg-transparent py-2.5 text-base sm:text-sm text-white placeholder:text-white/40 outline-none"
                  />
                  <button
                    type="button"
                    onClick={field.toggleShow}
                    aria-label={field.show ? `Hide ${field.label}` : `Show ${field.label}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#BAE6FD]/85 hover:text-white cursor-pointer"
                  >
                    {field.show ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </span>
              </label>
            ))}

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11.5px] text-[#CFE8FF]/75">
                Passwords are verified with Argon2id and never stored or cached in browser storage.
              </span>
              <SpatialButton
                type="submit"
                variant="teal"
                size="lg"
                icon={KeyRound}
                loading={saving}
                disabled={saving}
              >
                {saving ? 'Updating Password...' : 'Update Password'}
              </SpatialButton>
            </div>
          </form>
        </div>
      </SpatialPanel>
    </div>
  );
}
