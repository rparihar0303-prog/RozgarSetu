
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Phone,
  ShieldCheck,
  UserRound,
  UserRoundPlus,
  Users,
} from 'lucide-react';

import roleSelectImage from '../images/role_select_page.png';
import { supabase } from '../lib/supabase';

type UserRole = 'worker' | 'customer' | 'employer';

/* -------------------------------------------------------------
 * 1. Customer Illustration
 * ----------------------------------------------------------- */
function CustomerIllustration({
  className = 'h-24 w-auto',
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 160 110"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <path
        d="M40 85 C22 85 12 73 12 56 C12 40 25 30 38 31 C43 16 59 8 80 8 C104 8 122 20 126 36 C138 38 152 47 152 62 C152 78 138 85 124 85 Z"
        fill="#E1F0FE"
      />
      <path
        d="M50 105 C50 82 62 76 80 76 C98 76 110 82 110 105 Z"
        fill="#1D4ED8"
      />
      <path d="M72 76 L80 86 L88 76 Z" fill="#1E40AF" />
      <rect x="74" y="66" width="12" height="12" rx="4" fill="#FCD3B6" />
      <circle cx="80" cy="52" r="16" fill="#FCD3B6" />
      <path
        d="M66 50 C65 38 72 32 82 32 C92 32 97 38 96 46 C92 45 88 47 84 45 C78 48 72 48 66 50 Z"
        fill="#1E293B"
      />
      <circle cx="75" cy="52" r="1.8" fill="#1E293B" />
      <circle cx="85" cy="52" r="1.8" fill="#1E293B" />
      <path
        d="M77 58 Q80 61 83 58"
        stroke="#1E293B"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path d="M85 88 L122 88 L114 62 L88 62 Z" fill="#94A3B8" />
      <path d="M89 64 L112 64 L120 86 L86 86 Z" fill="#CBD5E1" />
      <circle cx="100" cy="74" r="2.5" fill="#FFFFFF" opacity="0.8" />
      <circle cx="84" cy="91" r="5" fill="#FCD3B6" />
      <circle cx="95" cy="92" r="5" fill="#FCD3B6" />
    </svg>
  );
}

/* -------------------------------------------------------------
 * 2. Worker Illustration
 * ----------------------------------------------------------- */
function WorkerIllustration({
  className = 'h-24 w-auto',
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 160 110"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <path
        d="M40 85 C22 85 12 73 12 56 C12 40 25 30 38 31 C43 16 59 8 80 8 C104 8 122 20 126 36 C138 38 152 47 152 62 C152 78 138 85 124 85 Z"
        fill="#E1F0FE"
      />
      <path
        d="M48 105 C48 83 60 76 80 76 C100 76 112 83 112 105 Z"
        fill="#2563EB"
      />
      <path d="M54 105 L60 79 C64 77 70 77 73 78 L70 105 Z" fill="#F97316" />
      <path d="M106 105 L100 79 C96 77 90 77 87 78 L90 105 Z" fill="#F97316" />
      <rect x="63" y="85" width="5" height="18" fill="#F1F5F9" opacity="0.9" />
      <rect x="92" y="85" width="5" height="18" fill="#F1F5F9" opacity="0.9" />
      <path
        d="M55 96 C58 90 72 88 80 91 C88 88 102 90 105 96 C101 106 60 106 55 96 Z"
        fill="#F97316"
      />
      <rect x="68" y="93" width="24" height="9" rx="4.5" fill="#FCD3B6" />
      <rect x="74" y="65" width="12" height="12" rx="3" fill="#FCD3B6" />
      <circle cx="80" cy="52" r="15" fill="#FCD3B6" />
      <path
        d="M68 53 C68 65 73 69 80 69 C87 69 92 65 92 53 C88 56 72 56 68 53 Z"
        fill="#1E293B"
      />
      <path d="M74 58 Q80 60 86 58 Q80 64 74 58 Z" fill="#1E293B" />
      <circle cx="75" cy="50" r="1.8" fill="#1E293B" />
      <circle cx="85" cy="50" r="1.8" fill="#1E293B" />
      <path d="M63 43 C63 27 70 23 80 23 C90 23 97 27 97 43 Z" fill="#FACC15" />
      <rect x="60" y="42" width="40" height="5" rx="2.5" fill="#EAB308" />
    </svg>
  );
}

/* -------------------------------------------------------------
 * 3. Main Register Component
 * ----------------------------------------------------------- */
export default function Register() {
  const [step, setStep] = useState<'role' | 'register'>('role');
  const [role, setRole] = useState<UserRole>('customer');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const selectedRole =
    role === 'worker'
      ? 'Worker'
      : role === 'employer'
        ? 'Employer'
        : 'Customer';

  const handleRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (busy) return;

    setBusy(true);
    setMessage('');

    try {
      const client = supabase;

      if (!client) {
        setMessage('Account services are not connected yet.');
        return;
      }

      const { error } = await client.auth.signUp({
        email,
        password,
        options: {
          data: {
            display_name: name,
            role,
          },
        },
      });

      if (error) {
        setMessage(error.message);
        return;
      }

      setMessage(
        'Your account has been created. Check your email if confirmation is required.',
      );
    } catch (error) {
      console.error('Registration error:', error);
      setMessage('Something went wrong. Please try again later.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen w-full items-center justify-center overflow-x-hidden bg-[#F1F4FA] p-3 sm:p-5 lg:h-screen lg:min-h-0 lg:overflow-hidden">

      {/* Main Container - Matches Login Dimensions */}
      <div className="relative flex w-full max-w-[1150px] flex-col lg:h-[min(780px,calc(100vh-40px))] lg:max-h-[780px]">

        {/* Main Card */}
        <div className="relative h-full overflow-hidden rounded-[24px] border border-slate-200/90 bg-white shadow-[0_20px_50px_rgba(11,37,69,0.12)] sm:rounded-[28px]">

          <div className="grid h-full min-h-0 lg:grid-cols-[1fr_1fr]">

            {/* LEFT PANEL */}
            <section className="relative hidden min-h-0 overflow-hidden bg-[#072247] lg:block">

              {/* Back to Home */}
              <Link
                to="/"
                className="absolute left-6 top-5 z-30 inline-flex items-center gap-2 rounded-lg border border-white/30 bg-white/95 px-3 py-2 text-sm font-semibold text-[#072247] shadow-sm transition hover:bg-white"
              >
                <ArrowLeft size={17} />
                Back to Home
              </Link>

              {/* Interior Image */}
              <div className="absolute inset-x-0 top-0 h-[65%]">
                <img
                  src={roleSelectImage}
                  alt="Skilled workers from different professions"
                  className="h-full w-full object-cover object-center"
                />

                <div className="absolute inset-0 bg-black/10" />
              </div>

              {/* Curved Navy Divider */}
              <svg
                className="pointer-events-none absolute bottom-0 left-0 h-[64%] w-full"
                viewBox="0 0 500 500"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  d="M 0,120 Q 230,135 500,230 L 500,500 L 0,500 Z"
                  fill="#072247"
                />
              </svg>

              {/* Bottom Content */}
              <div className="absolute inset-x-0 bottom-0 z-10 p-7 text-white xl:p-9">

                <h1 className="text-3xl font-extrabold leading-tight tracking-tight xl:text-[34px]">
                  Create
                  <br />
                  Your Account
                </h1>

                <div className="my-3.5 h-[2px] w-12 rounded-full bg-white/70" />

                <p className="max-w-[320px] text-[13px] leading-relaxed text-blue-100/90">
                  {role === 'worker'
                    ? 'Register as a Worker to find work opportunities, showcase your skills and grow.'
                    : role === 'employer'
                      ? 'Register as an Employer to connect with skilled workers and find the right people for your business.'
                      : 'Register as a Customer to explore skilled workers, place service requests and get reliable services.'}
                </p>

                <div className="mt-5 space-y-2.5">
                  <div className="flex items-center gap-2.5 text-xs font-medium text-blue-100/95 xl:text-[13px]">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-white" />
                    <span>Trusted local connections</span>
                  </div>

                  <div className="flex items-center gap-2.5 text-xs font-medium text-blue-100/95 xl:text-[13px]">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-white" />
                    <span>Easy and accessible platform</span>
                  </div>

                  <div className="flex items-center gap-2.5 text-xs font-medium text-blue-100/95 xl:text-[13px]">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-white" />
                    <span>More opportunities to grow</span>
                  </div>
                </div>
              </div>
            </section>

            {/* RIGHT PANEL */}
            <section className="flex min-h-0 flex-col justify-center overflow-y-auto px-5 py-6 sm:px-8 lg:px-10 xl:px-12">

              {/* Mobile Back to Home */}
              <div className="mb-4 lg:hidden">
                <Link
                  to="/"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#072247] shadow-sm"
                >
                  <ArrowLeft size={15} />
                  Back to Home
                </Link>
              </div>

              {step === 'role' ? (

                /* ROLE SELECTION */
                <div className="mx-auto w-full max-w-[520px]">

                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#EBF3FE] text-[#072247]">
                    <Users className="h-7 w-7" />
                  </div>

                  <h2 className="mt-3 text-center text-2xl font-bold text-[#072247] sm:text-[28px]">
                    Choose Your Role
                  </h2>

                  <p className="mt-1 text-center text-xs text-slate-500 sm:text-sm">
                    Select how you want to use Rozgar Setu.
                  </p>

                  <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">

                    {/* Customer */}
                    <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 text-center transition-all hover:border-slate-300 hover:shadow-sm sm:p-5">
                      <div>
                        <CustomerIllustration className="mx-auto h-24 w-auto" />

                        <h3 className="mt-3 text-lg font-bold text-[#072247]">
                          Customer
                        </h3>

                        <p className="mt-1 text-xs leading-relaxed text-slate-500">
                          Hire skilled workers for your home, business or project.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setRole('customer');
                          setStep('register');
                          setMessage('');
                        }}
                        className="mt-5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0755c9] py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#0f346b]"
                      >
                        Continue as Customer
                        <ArrowRight size={14} />
                      </button>
                    </div>

                    {/* Worker */}
                    <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 text-center transition-all hover:border-slate-300 hover:shadow-sm sm:p-5">
                      <div>
                        <WorkerIllustration className="mx-auto h-24 w-auto" />

                        <h3 className="mt-3 text-lg font-bold text-[#072247]">
                          Worker
                        </h3>

                        <p className="mt-1 text-xs leading-relaxed text-slate-500">
                          Find work opportunities, showcase your skills and grow.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setRole('worker');
                          setStep('register');
                          setMessage('');
                        }}
                        className="mt-5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0755c9] py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#0f346b]"
                      >
                        Continue as Worker
                        <ArrowRight size={14} />
                      </button>
                    </div>
                  </div>

                  {/* Employer */}
                  <button
                    type="button"
                    onClick={() => {
                      setRole('employer');
                      setStep('register');
                      setMessage('');
                    }}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200/90 bg-white py-3 text-xs font-semibold text-[#0755c9] shadow-sm transition hover:border-slate-300 hover:bg-slate-50 sm:text-sm"
                  >
                    <Briefcase size={16} />
                    Register as an Employer
                  </button>

                  {/* Login */}
                  <p className="mt-5 text-center text-xs text-slate-600 sm:text-sm">
                    Already have an account?{' '}
                    <Link
                      to="/login"
                      className="font-semibold text-blue-600 hover:text-blue-700 hover:underline text-[#0755c9]"
                    >
                      Login Here
                    </Link>
                  </p>
                </div>

              ) : (

                /* REGISTRATION FORM */
                <div className="mx-auto w-full max-w-[480px]">

                  <button
                    type="button"
                    onClick={() => {
                      setStep('role');
                      setMessage('');
                    }}
                    className="mb-4 flex items-center gap-2 text-xs font-semibold text-slate-500 transition hover:text-[#072247]"
                  >
                    <ArrowLeft size={15} />
                    Back to role selection
                  </button>

                  <div className="mb-5 text-center">
                    <div className="mx-auto flex h-13 w-13 items-center justify-center rounded-2xl bg-[#EBF3FE] text-[#072247]">
                      <UserRoundPlus size={28} />
                    </div>

                    <h2 className="mt-3 text-2xl font-bold tracking-tight text-[#072247]">
                      {selectedRole} Registration
                    </h2>

                    <p className="mt-1 text-xs text-slate-500">
                      Create your account and get started with Rozgar Setu.
                    </p>
                  </div>

                  <form onSubmit={handleRegister} className="space-y-3">

                    {/* Full Name */}
                    <div>
                      <label
                        htmlFor="register-name"
                        className="mb-1.5 block text-xs font-bold text-slate-800"
                      >
                        Full Name <span className="text-red-500">*</span>
                      </label>

                      <div className="relative">
                        <UserRound
                          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                          size={17}
                        />

                        <input
                          id="register-name"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Enter your full name"
                          autoComplete="name"
                          required
                          className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-xs text-slate-900 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100 sm:py-3"
                        />
                      </div>
                    </div>

                    {/* Email */}
                    <div>
                      <label
                        htmlFor="register-email"
                        className="mb-1.5 block text-xs font-bold text-slate-800"
                      >
                        User ID (Email Address) <span className="text-red-500">*</span>
                      </label>

                      <div className="relative">
                        <Mail
                          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                          size={17}
                        />

                        <input
                          id="register-email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="Enter your email address"
                          autoComplete="email"
                          required
                          className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-xs text-slate-900 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100 sm:py-3"
                        />
                      </div>
                    </div>

                    {/* Password */}
                    <div>
                      <label
                        htmlFor="register-password"
                        className="mb-1.5 block text-xs font-bold text-slate-800"
                      >
                        Password <span className="text-red-500">*</span>
                      </label>

                      <div className="relative">
                        <LockKeyhole
                          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                          size={17}
                        />

                        <input
                          id="register-password"
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Create a strong password"
                          autoComplete="new-password"
                          minLength={6}
                          required
                          className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-10 text-xs text-slate-900 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100 sm:py-3"
                        />

                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        >
                          {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                        </button>
                      </div>
                    </div>

                    {/* Mobile Number */}
                    <div>
                      <label
                        htmlFor="register-mobile"
                        className="mb-1.5 block text-xs font-bold text-slate-800"
                      >
                        Mobile Number
                      </label>

                      <div className="relative">
                        <Phone
                          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                          size={17}
                        />

                        <input
                          id="register-mobile"
                          type="tel"
                          value={mobile}
                          onChange={(e) =>
                            setMobile(
                              e.target.value.replace(/\D/g, '').slice(0, 10),
                            )
                          }
                          placeholder="Enter 10-digit mobile number"
                          maxLength={10}
                          inputMode="numeric"
                          className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-xs text-slate-900 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100 sm:py-3"
                        />
                      </div>
                    </div>

                    {/* OTP Verification */}
                    <div>
                      <label
                        htmlFor="register-otp"
                        className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-800"
                      >
                        <ShieldCheck size={16} className="text-[#072247]" />
                        OTP Verification
                      </label>

                      <div className="flex gap-2">
                        <input
                          id="register-otp"
                          value={otp}
                          onChange={(e) =>
                            setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))
                          }
                          placeholder="Enter OTP"
                          inputMode="numeric"
                          maxLength={6}
                          className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 sm:py-3"
                        />

                        <button
                          type="button"
                          onClick={() =>
                            setMessage(
                              'Mobile OTP service is not connected yet. Registration currently uses email and password.',
                            )
                          }
                          className="shrink-0 rounded-xl bg-[#0755c9] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#0f346b]"
                        >
                          Send OTP
                        </button>
                      </div>
                    </div>

                    {message && (
                      <p
                        role="status"
                        aria-live="polite"
                        className="rounded-xl border border-blue-100 bg-blue-50 p-2.5 text-xs text-[#072247]"
                      >
                        {message}
                      </p>
                    )}

                    {/* Register Button */}
                    <button
                      type="submit"
                      disabled={busy}
                      className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0755c9] py-3 text-sm font-bold text-white shadow-md transition hover:bg-[#0f346b] disabled:opacity-60"
                    >
                      <UserRoundPlus size={18} />
                      {busy ? 'Registering...' : 'Register'}
                    </button>
                  </form>

                  <p className="mt-4 text-center text-xs text-slate-600">
                    Already have an account?{' '}
                    <Link
                      to="/login"
                      className="font-semibold text-blue-600 hover:text-blue-700 hover:underline text-[#0755c9]"
                    >
                      Login Here
                    </Link>
                  </p>
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
