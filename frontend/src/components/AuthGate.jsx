import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  LockKeyhole,
  LogIn,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { loginUser, signupUser } from '../api/client';
import { getUserErrorMessage } from '../utils/userMessages';

/**
 * AuthGate Component — Redesigned Laboratory Login & Signup Screen
 *
 * Visual identity aligned with WelcomeGate & Home Dashboard:
 * - Dermatology research laboratory backdrop (`public/auth_lab_bg.jpg`)
 * - Top-left DERMA-FED AI cross brand lockup
 * - Centered translucent cobalt/slate frosted glass card (`#071E42` / cyan hairline)
 * - Strictly preserves existing loginUser() / signupUser() JWT API & validation rules
 * - Zero fake features (honest 60-min JWT session & password policy indicators)
 */
export default function AuthGate({ onReturnToWelcome, notice = null }) {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'signup') await signupUser(email.trim(), password);
      else await loginUser(email.trim(), password);
    } catch (err) {
      setError(getUserErrorMessage(err, { action: mode === 'signup' ? 'signup' : 'login' }));
    } finally {
      setBusy(false);
    }
  };

  const handleToggleMode = () => {
    setMode((prev) => (prev === 'login' ? 'signup' : 'login'));
    setError('');
  };

  const handleFieldFocus = (event) => {
    const field = event.currentTarget;
    const container = field.closest('[data-auth-gate]');
    if (!container || container.scrollHeight <= container.clientHeight + 8) return;
    window.setTimeout(() => {
      field.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, 120);
  };

  return (
    <div
      data-auth-gate="true"
      className="fixed inset-0 z-[80] flex min-h-dvh flex-col overflow-y-auto overflow-x-hidden bg-[#05142C] text-white scroll-pb-24 sm:justify-between sm:scroll-pb-0"
      style={{
        fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
        WebkitOverflowScrolling: 'touch',
      }}
    >
      {/* Approved Dermatology Research Laboratory Background (frames microscope cleanly on portrait mobile) */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none bg-cover bg-no-repeat bg-[20%_center] sm:bg-center"
        style={{ backgroundImage: "url('/auth_lab_bg.jpg')" }}
      />

      {/* Balanced Contrast Vignette (with slightly deeper dark-blue wash on small portrait viewports) */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 65% 70% at 50% 52%, rgba(4, 16, 40, 0.56) 0%, rgba(5, 18, 42, 0.44) 55%, rgba(4, 14, 34, 0.72) 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none sm:hidden"
        style={{
          backgroundImage:
            'linear-gradient(180deg, rgba(4, 16, 40, 0.42) 0%, rgba(5, 20, 48, 0.54) 45%, rgba(4, 15, 36, 0.68) 100%)',
        }}
      />

      {/* Top-Left Brand Header (Consistent with WelcomeGate & SpatialDock) */}
      <header className="relative z-10 flex shrink-0 items-center justify-between pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] min-[410px]:pl-[max(1.25rem,env(safe-area-inset-left))] min-[410px]:pr-[max(1.25rem,env(safe-area-inset-right))] sm:px-10 lg:px-14 pt-[max(0.875rem,env(safe-area-inset-top))] sm:pt-7">
        <button
          type="button"
          onClick={onReturnToWelcome}
          disabled={!onReturnToWelcome}
          className={`flex min-h-[44px] items-center gap-2.5 min-[390px]:gap-3 sm:gap-4 text-left ${
            onReturnToWelcome ? 'cursor-pointer group' : 'cursor-default'
          }`}
          title={onReturnToWelcome ? 'Return to Welcome Screen' : undefined}
        >
          <div className="flex items-center justify-center shrink-0">
            <svg
              className="w-8 h-8 min-[390px]:w-9 min-[390px]:h-9 sm:w-11 sm:h-11 drop-shadow-[0_0_12px_rgba(56,189,248,0.55)] group-hover:scale-105 transition-transform"
              viewBox="0 0 64 64"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="authHeaderCrossGrad" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#38BDF8" />
                  <stop offset="50%" stopColor="#22D3EE" />
                  <stop offset="100%" stopColor="#0284C7" />
                </linearGradient>
              </defs>
              <path
                d="M24 8C24 6.343 25.343 5 27 5H37C38.657 5 40 6.343 40 8V24H56C57.657 24 59 25.343 59 27V37C59 38.657 57.657 40 56 40H40V56C40 57.657 38.657 59 37 59H27C25.343 59 24 57.657 24 56V40H8C6.343 40 5 38.657 5 37V27C5 25.343 6.343 24 8 24H24V8Z"
                fill="url(#authHeaderCrossGrad)"
              />
              <circle cx="32" cy="34" r="10.5" fill="#07192D" fillOpacity="0.88" stroke="#A5F3FC" strokeWidth="1.2" />
              <path d="M23.5 34.5C27 32.5 37 32.5 40.5 34.5" stroke="#7DD3FC" strokeWidth="1.3" strokeLinecap="round" />
              <path d="M32 39C32 33 32.5 29 36 25" stroke="#E0F2FE" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </div>
          <div className="w-[1.5px] h-7 min-[390px]:h-8 sm:h-10 bg-gradient-to-b from-[#38BDF8]/15 via-[#7DD3FC]/80 to-[#38BDF8]/15 shrink-0" />
          <div className="flex flex-col drop-shadow-[0_2px_10px_rgba(4,12,24,0.85)]">
            <span className="text-[16px] min-[390px]:text-[17px] sm:text-xl font-bold tracking-[0.04em] leading-tight text-white">
              DERMA-FED <span className="text-[#38BDF8]">AI</span>
            </span>
            <span className="text-[10px] min-[390px]:text-[10.5px] sm:text-xs text-[#DCEEFB]/90 tracking-wide">
              Federated Dermatology Research
            </span>
          </div>
        </button>
      </header>

      {/* Centered Frosted Laboratory Glass Auth Card */}
      <main className="relative z-10 flex flex-1 w-full items-center justify-center px-4 min-[410px]:px-5 sm:px-6 py-4 sm:py-10">
        <section
          aria-label={mode === 'login' ? 'Sign In' : 'Create Account'}
          className="my-auto relative w-full max-w-[440px] rounded-[22px] sm:rounded-[26px] border border-[#7DD3FC]/40 px-4 min-[375px]:px-5 py-5 sm:px-9 sm:py-8 shadow-[0_24px_64px_rgba(2,12,32,0.72),inset_0_1px_0_rgba(224,244,255,0.28)]"
          style={{
            background:
              'linear-gradient(160deg, rgba(10, 42, 86, 0.72) 0%, rgba(7, 29, 64, 0.78) 55%, rgba(8, 34, 72, 0.82) 100%)',
            WebkitBackdropFilter: 'blur(18px) saturate(135%)',
            backdropFilter: 'blur(18px) saturate(135%)',
          }}
        >
          {/* Card Inner Brand Shield Lockup */}
          <div className="flex items-center justify-center gap-3 sm:gap-3.5 pb-3.5 sm:pb-5 border-b border-[#7DD3FC]/20">
            <div className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl sm:rounded-2xl border border-[#C5A878]/55 bg-[#072044]/85 shadow-[0_0_16px_rgba(56,189,248,0.25)]">
              <svg
                className="w-5 h-5 sm:w-6 sm:h-6"
                viewBox="0 0 36 40"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <path
                  d="M18 2L32 7.5V19C32 28.2 26 35.1 18 38C10 35.1 4 28.2 4 19V7.5L18 2Z"
                  fill="#0B2E5E"
                  stroke="#E5C890"
                  strokeWidth="2.2"
                />
                <path
                  d="M15.5 11.5H20.5V16H25V21H20.5V25.5H15.5V21H11V16H15.5V11.5Z"
                  fill="#38BDF8"
                />
              </svg>
            </div>
            <div className="min-w-0 text-left">
              <div className="text-[16px] min-[390px]:text-[17px] sm:text-[18px] font-bold tracking-[0.03em] text-white leading-tight">
                DERMA-FED <span className="text-[#38BDF8]">AI</span>
              </div>
              <div className="text-[10.5px] min-[390px]:text-[11px] font-medium text-[#CBE7FF]/90 tracking-wide">
                Federated Dermatology Research
              </div>
            </div>
          </div>

          {/* Heading */}
          <div className="mt-4 mb-4 sm:mt-5 sm:mb-6 text-center">
            <h1 className="text-[23px] min-[390px]:text-[25px] sm:text-[29px] leading-tight font-bold tracking-tight text-white">
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </h1>
            <p className="mt-1 sm:mt-1.5 text-[12.5px] min-[390px]:text-[13px] sm:text-[13.5px] text-[#DCEEFF]/90 leading-snug">
              {mode === 'login'
                ? 'Sign in to access your research workspace'
                : 'Register to enter the privacy-preserving research workspace'}
            </p>
          </div>

          {notice?.message && (
            <div
              role="status"
              className={`mb-4 break-words rounded-xl border px-3.5 py-2.5 text-[12.5px] leading-snug ${
                notice.type === 'warning'
                  ? 'border-amber-300/45 bg-amber-950/60 text-amber-100'
                  : 'border-[#38BDF8]/40 bg-[#082B59]/75 text-[#E0F2FE]'
              }`}
            >
              {notice.message}
            </div>
          )}

          {/* Credentials Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5 sm:space-y-4">
            <label className="block">
              <span className="sr-only">Email Address</span>
              <span className="flex min-h-[48px] sm:min-h-[46px] items-center gap-2.5 sm:gap-3 rounded-xl border border-[#7DD3FC]/30 bg-[#051B3A]/70 sm:bg-[#051B3A]/65 px-3.5 sm:px-4 transition-colors focus-within:border-[#7DD3FC]/85 focus-within:bg-[#07234B]/80">
                <Mail size={17} className="shrink-0 text-[#BAE6FD]" />
                <input
                  id="auth-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onFocus={handleFieldFocus}
                  placeholder="Email Address"
                  className="min-w-0 w-full bg-transparent py-2.5 sm:py-3 text-base sm:text-sm text-white outline-none placeholder:text-[#CBE7FF]/65"
                />
              </span>
            </label>

            <label className="block">
              <span className="sr-only">Password</span>
              <span className="flex min-h-[48px] sm:min-h-[46px] items-center gap-2.5 sm:gap-3 rounded-xl border border-[#7DD3FC]/30 bg-[#051B3A]/70 sm:bg-[#051B3A]/65 pl-3.5 pr-1 sm:pl-4 sm:pr-2.5 transition-colors focus-within:border-[#7DD3FC]/85 focus-within:bg-[#07234B]/80">
                <LockKeyhole size={17} className="shrink-0 text-[#BAE6FD]" />
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  required
                  minLength={10}
                  maxLength={128}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onFocus={handleFieldFocus}
                  placeholder={mode === 'signup' ? 'Password (at least 10 characters)' : 'Password'}
                  className="min-w-0 w-full bg-transparent py-2.5 sm:py-3 text-base sm:text-sm text-white outline-none placeholder:text-[#CBE7FF]/65"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#BAE6FD]/85 hover:text-white active:text-white transition-colors cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </span>
            </label>

            {/* Honest Session & Password Requirement Line */}
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-0.5 sm:px-1 text-[11.5px] text-[#CBE7FF]/85 sm:text-[#CBE7FF]/80">
              <span>60-minute JWT session</span>
              <span>Min. 10-character password</span>
            </div>

            {error && (
              <div
                role="alert"
                className="break-words rounded-xl border border-rose-300/40 bg-rose-950/70 sm:bg-rose-950/60 px-3.5 py-2.5 sm:px-4 text-[12.5px] sm:text-[13px] text-rose-100 leading-snug"
              >
                {error}
              </div>
            )}

            {/* Primary Glowing Cyan Pill CTA */}
            <button
              type="submit"
              disabled={busy}
              className="mt-1 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-white/75 bg-gradient-to-r from-[#22D3EE] via-[#38BDF8] to-[#2B89F5] px-5 py-3 text-[15px] font-bold text-[#051832] shadow-[0_8px_24px_rgba(56,189,248,0.42),inset_0_1px_0_rgba(255,255,255,0.65)] transition hover:brightness-105 active:scale-[0.99] disabled:cursor-wait disabled:opacity-65 cursor-pointer"
            >
              {busy ? (
                <RefreshCw size={17} className="animate-spin" />
              ) : mode === 'login' ? (
                <LogIn size={17} />
              ) : (
                <UserPlus size={17} />
              )}
              <span>
                {busy
                  ? mode === 'login'
                    ? 'Signing In...'
                    : 'Creating Account...'
                  : mode === 'login'
                  ? 'Sign In'
                  : 'Create Account'}
              </span>
            </button>
          </form>

          {/* Divider */}
          <div className="my-3.5 sm:my-4 flex items-center gap-3 text-xs text-[#CBE7FF]/75">
            <span className="h-[1px] flex-1 bg-[#7DD3FC]/20" />
            <span>or</span>
            <span className="h-[1px] flex-1 bg-[#7DD3FC]/20" />
          </div>

          {/* Secondary Mode Switch Button (Matching Mockup Pill Outline) */}
          <button
            type="button"
            onClick={handleToggleMode}
            disabled={busy}
            className="flex min-h-[46px] sm:min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[#38BDF8]/65 bg-[#08244D]/60 sm:bg-[#08244D]/55 px-5 py-2.5 text-[14px] font-semibold text-[#E0F2FE] transition hover:bg-[#0D3268]/75 hover:border-[#7DD3FC] active:scale-[0.99] disabled:opacity-60 cursor-pointer"
          >
            {mode === 'login' ? <UserPlus size={16} /> : <LogIn size={16} />}
            <span>{mode === 'login' ? 'Create Account' : 'Sign In with Existing Account'}</span>
          </button>

          {/* Security & Prototype Disclaimer */}
          <div className="mt-4 sm:mt-5 flex items-center justify-center gap-2 text-center text-[11px] sm:text-[11.5px] leading-snug text-[#DCEEFF]/90">
            <ShieldCheck size={15} className="shrink-0 text-[#34D399]" />
            <span>Research prototype only • Encrypted token session protection</span>
          </div>
        </section>
      </main>

      {/* Bottom Legal / Non-Diagnostic Strip */}
      <footer className="relative z-10 shrink-0 px-4 pt-1 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pt-0 sm:pb-4 text-center text-[11px] leading-snug text-[#BAE6FD]/75 sm:text-[#BAE6FD]/70">
        Not clinically validated • AI outputs are not a medical diagnosis
      </footer>
    </div>
  );
}
