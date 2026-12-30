import React, { useState } from 'react';
import { Activity, ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';
import { loginUser, signupUser } from '../api/client';

export default function AuthGate() {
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
      setError(err?.message || 'Authentication failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="fixed inset-0 z-[200] flex min-h-screen items-center justify-center overflow-y-auto bg-[#061426] px-4 py-10 text-white">
      <div className="pointer-events-none absolute inset-0 opacity-70" style={{
        backgroundImage: 'radial-gradient(ellipse at 18% 18%, rgba(14,165,233,.22), transparent 42%), radial-gradient(ellipse at 85% 82%, rgba(34,211,238,.13), transparent 40%)'
      }} />
      <section className="relative w-full max-w-md rounded-[28px] border border-cyan-200/20 bg-[#0B1D30]/90 p-7 shadow-2xl shadow-black/40 backdrop-blur-2xl sm:p-9">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-200/30 bg-cyan-400/10 text-cyan-300">
            <Activity size={25} />
          </div>
          <div>
            <div className="text-lg font-bold tracking-tight">DERMA-FED AI</div>
            <div className="text-[10px] font-semibold tracking-[.2em] text-cyan-300">RESEARCH WORKSTATION</div>
          </div>
        </div>

        <div className="mb-6">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[.18em] text-cyan-300">
            <ShieldCheck size={15} /> Secure account access
          </div>
          <h1 className="text-3xl font-bold tracking-tight">
            {mode === 'login' ? 'Welcome back' : 'Create your account'}
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-300">
            {mode === 'login'
              ? 'Sign in to enter the privacy-preserving research workspace.'
              : 'Register to access the DERMA-FED AI research workspace.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <label className="block">
            <span className="mb-2 block text-xs font-semibold text-slate-200">Email address</span>
            <span className="flex items-center gap-3 rounded-xl border border-white/15 bg-white/[.06] px-4 focus-within:border-cyan-300/70">
              <Mail size={17} className="shrink-0 text-cyan-300" />
              <input
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full bg-transparent py-3.5 text-sm text-white outline-none placeholder:text-slate-500"
              />
            </span>
          </label>

          <label className="block">
            <span className="mb-2 block text-xs font-semibold text-slate-200">Password</span>
            <span className="flex items-center gap-3 rounded-xl border border-white/15 bg-white/[.06] px-4 focus-within:border-cyan-300/70">
              <LockKeyhole size={17} className="shrink-0 text-cyan-300" />
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                required
                minLength={10}
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 10 characters"
                className="w-full bg-transparent py-3.5 text-sm text-white outline-none placeholder:text-slate-500"
              />
              <button type="button" onClick={() => setShowPassword((v) => !v)}
                className="text-slate-400 hover:text-cyan-300" aria-label={showPassword ? 'Hide password' : 'Show password'}>
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </span>
          </label>

          {error && <div role="alert" className="rounded-xl border border-rose-300/25 bg-rose-400/10 px-4 py-3 text-sm text-rose-200">{error}</div>}

          <button type="submit" disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-sky-500 px-5 py-3.5 text-sm font-bold text-[#041321] shadow-lg shadow-cyan-950/30 transition hover:brightness-110 disabled:cursor-wait disabled:opacity-60">
            {busy ? 'Please wait…' : mode === 'login' ? 'Sign In' : 'Create Account'}
            {!busy && <ArrowRight size={17} />}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-slate-300">
          {mode === 'login' ? "Don't have an account?" : 'Already registered?'}
          <button type="button" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(''); }}
            className="ml-2 font-bold text-cyan-300 hover:text-cyan-200">
            {mode === 'login' ? 'Create account' : 'Sign in'}
          </button>
        </div>

        <p className="mt-7 border-t border-white/10 pt-5 text-center text-[11px] leading-5 text-slate-400">
          Research prototype only. AI outputs are not a medical diagnosis.
          <br />Sessions expire after 60 minutes. Sign in again to continue.
        </p>
      </section>
    </main>
  );
}
