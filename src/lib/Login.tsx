
import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Handshake,
  Lock,
  LogIn,
  ShieldCheck,
  User,
  UserPlus,
  Zap,
} from 'lucide-react';

import { supabase, supabaseConfigError } from './supabase';

export function Login() {
  const navigate = useNavigate();
  const location = useLocation();

  const [emailOrUserId, setEmailOrUserId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);

    if (!supabase) {
      setErrorMsg(
        supabaseConfigError || 'Supabase configuration is missing.'
      );
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: emailOrUserId.trim(),
        password,
      });

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      if (data.user) {
        const state = location.state as { from?: unknown } | null;

        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('role, account_status')
          .eq('id', data.user.id)
          .maybeSingle();

        if (profileError || !profile) {
          await supabase.auth.signOut();

          setErrorMsg(
            profileError
              ? `Unable to load your profile: ${profileError.message}`
              : 'Your profile was not found. Please contact support.'
          );
          return;
        }

        if (profile.account_status !== 'active') {
          await supabase.auth.signOut();
          setErrorMsg(
            'Your account is not active. Please contact support.'
          );
          return;
        }

        const allowedRoles = ['worker', 'customer'];

        if (!allowedRoles.includes(profile.role)) {
          await supabase.auth.signOut();
          setErrorMsg(
            'You are not authorized to access this login.'
          );
          return;
        }

        if (
          typeof state?.from === 'string' &&
          state.from.startsWith('/') &&
          !state.from.startsWith('//')
        ) {
          navigate(state.from, {
            replace: true,
            state: { bookingRequested: true },
          });
          return;
        }

        navigate(`/${profile.role}`, { replace: true });
      }
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex h-dvh min-h-0 w-full items-center justify-center overflow-hidden bg-[#F1F4FA] p-2 sm:p-4 lg:p-6">

      {/* Main Login Container */}
      <div className="mx-auto grid h-full min-h-0 w-full max-w-[1200px] grid-cols-1 grid-rows-[minmax(0,0.85fr)_minmax(0,1.15fr)] overflow-hidden rounded-[26px] border border-white bg-white shadow-[0_20px_60px_rgba(7,34,71,0.12)] sm:grid-rows-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:grid-cols-12 lg:grid-rows-1">

        {/* Left Section */}
        <section className="relative flex min-h-0 min-w-0 flex-col justify-center overflow-hidden bg-gradient-to-br from-[#F0F5FF] via-white to-[#E5EEFF] px-5 py-3 sm:px-10 sm:py-5 lg:col-span-6 lg:px-12 lg:py-10">

          <Link
            to="/"
            className="absolute left-5 top-3 z-20 inline-flex items-center gap-2 rounded-lg border border-blue-100 bg-white/90 px-3 py-2 text-xs font-semibold text-[#072247] shadow-sm transition hover:bg-white sm:left-10 sm:top-5 sm:text-sm lg:left-12"
          >
            <ArrowLeft size={15} />
            Back to Home
          </Link>

          {/* Decorative Background */}
          <div className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full bg-blue-100/70 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 -right-16 h-64 w-64 rounded-full bg-sky-100/80 blur-3xl" />

          <div className="relative z-10">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#0755c9] bg-white/80 px-3 py-1.5 text-[10px] font-semibold text-[#0755c9] shadow-sm sm:text-xs">
              <ShieldCheck size={14} />
              Trusted Work Connections
            </span>

            <p className="mt-3 text-xl font-bold tracking-tight text-slate-800 sm:mt-8 sm:text-3xl">
              Welcome to
            </p>

            <h1 className="mt-1 break-words font-display text-3xl font-black leading-tight tracking-tight text-[#072247] sm:text-5xl">
              Rozgar Setu
            </h1>

            {/* Underline */}
            <svg
              className="mt-2 h-3 w-36 text-blue-600 sm:w-44"
              viewBox="0 0 160 12"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M2 7.5C36 2 120 2 158 7.5"
                stroke="currentColor"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
            </svg>

            <p className="mt-2 max-w-md text-xs font-medium leading-relaxed text-slate-600 sm:mt-5 sm:text-base">
              A Digital Platform that Connects Customers with Skilled
              Workers for Everyday Work Needs.
            </p>
          </div>

          {/* Features - Hidden on small mobile screens */}
          <div className="relative z-10 mt-5 hidden items-center justify-start gap-2 sm:flex sm:gap-3 lg:mt-9">

            <div className="flex min-w-0 flex-col items-center text-center">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-white text-[#072247] shadow-sm">
                <Handshake size={22} />
              </div>
              <span className="mt-2 max-w-[80px] text-[11px] font-semibold leading-tight text-slate-700 sm:text-xs">
                Find Workers Easily
              </span>
            </div>

            <div className="h-12 w-px shrink-0 bg-blue-200" />

            <div className="flex min-w-0 flex-col items-center text-center">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-white text-[#072247] shadow-sm">
                <ShieldCheck size={22} />
              </div>
              <span className="mt-2 max-w-[80px] text-[11px] font-semibold leading-tight text-slate-700 sm:text-xs">
                Verified Profiles
              </span>
            </div>

            <div className="h-12 w-px shrink-0 bg-blue-200" />

            <div className="flex min-w-0 flex-col items-center text-center">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-white text-[#072247] shadow-sm">
                <Zap size={22} />
              </div>
              <span className="mt-2 max-w-[85px] text-[11px] font-semibold leading-tight text-slate-700 sm:text-xs">
                Quick & Reliable Service
              </span>
            </div>

          </div>
        </section>

        {/* Right Login Section - White Background */}
        <section className="flex min-h-0 min-w-0 items-center justify-center overflow-y-auto bg-white px-3 py-3 sm:px-8 sm:py-5 lg:col-span-6 lg:overflow-visible lg:px-10 lg:py-8">

          <div className="flex min-h-[520px] w-full max-w-[440px] flex-col justify-center rounded-[22px] border border-blue-100 bg-gradient-to-br from-white via-white to-[#F2F6FF] p-5 shadow-[0_15px_40px_rgba(7,34,71,0.10)] sm:min-h-[700px] sm:p-7">
          

            {/* Form Heading */}
            <div className="text-center">
              <div className="mx-auto mb-3 grid h-10 w-10 place-items-center rounded-2xl bg-blue-50 text-[#072247] shadow-sm sm:mb-4 sm:h-12 sm:w-12">
                <LogIn size={23} />
              </div>

              <h2 className="text-xl font-bold tracking-tight text-[#072247] sm:text-[25px]">
                Login to Your Account
              </h2>

              <p className="mt-1 text-[11px] text-slate-500 sm:text-sm">
                Welcome back to your Rozgar Setu account.
              </p>
            </div>

            {/* Error Message */}
            {errorMsg && (
              <div
                role="alert"
                className="mt-3 break-words rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700"
              >
                {errorMsg}
              </div>
            )}

            {/* Login Form */}
            <form onSubmit={handleSubmit} className="mt-4 space-y-3 sm:mt-6 sm:space-y-4">

              {/* Email */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#072247] sm:mb-2">
                  User ID (Email Address)
                </label>

                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                    <User size={17} />
                  </span>

                  <input
                    type="email"
                    required
                    autoComplete="username"
                    value={emailOrUserId}
                    onChange={(e) => setEmailOrUserId(e.target.value)}
                    placeholder="Enter your email address"
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100 sm:py-3"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#072247] sm:mb-2">
                  Password
                </label>

                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                    <Lock size={17} />
                  </span>

                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-11 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100 sm:py-3"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={
                      showPassword ? 'Hide password' : 'Show password'
                    }
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-[#072247]"
                  >
                    {showPassword ? (
                      <EyeOff size={17} />
                    ) : (
                      <Eye size={17} />
                    )}
                  </button>
                </div>
              </div>

              {/* Forgot Password */}
              <div className="flex justify-end pt-0.5">
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-[#174D96] transition hover:text-blue-700 hover:underline"
                >
                  Forgot Password?
                </Link>
              </div>

              {/* Login Button */}
              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0755c9] py-3 text-sm font-bold text-white shadow-md transition hover:bg-[#10396F] disabled:cursor-not-allowed disabled:opacity-60 sm:py-3.5"
              >
                <LogIn size={18} />
                <span>{loading ? 'Logging in...' : 'Login'}</span>
              </button>

            </form>

            {/* Divider */}
            <div className="relative my-4 text-center sm:my-5">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>

              <span className="relative bg-[#F9FBFF] px-3 text-xs font-medium text-slate-500">
                New to Rozgar Setu?
              </span>
            </div>

            {/* Sign Up Button */}
            <Link
              to="/register"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#0755c9] bg-white py-2.5 text-sm font-bold text-[#0755c9] transition hover:bg-blue-50 sm:py-3"
            >
              <UserPlus size={18} />
              <span>New Sign Up</span>
            </Link>

          </div>
        </section>
      </div>
    </main>
  );
}

export default Login;
