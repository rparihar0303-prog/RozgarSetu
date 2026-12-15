import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  FileText,
  Headphones,
  Info,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';

import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { Empty } from '../shared';
import {
  bookingReference,
  fetchBooking,
  verifiedStorageKey,
  type BookingRow,
} from './CustomerBookingConfirmed';

/** Shown in the "Need Help?" box. Leave empty to show a Contact Support link. */
const SUPPORT_PHONE = '';

const RESEND_SECONDS = 45;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/** Returns an E.164 number (+919876543210) or '' if it is not valid. */
function normalizePhone(raw: string) {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, '');

  if (trimmed.startsWith('+') && digits.length >= 11) return `+${digits}`;
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  return '';
}

function formatPhone(e164: string) {
  if (e164.startsWith('+91') && e164.length === 13) {
    return `+91 ${e164.slice(3, 8)} ${e164.slice(8)}`;
  }
  return e164;
}

function normalizeReference(value: string) {
  return value.replace(/[^a-z0-9]/gi, '').toUpperCase();
}

function formatTimer(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

/* ------------------------------------------------------------------ */
/* Small UI parts                                                      */
/* ------------------------------------------------------------------ */

function Panel({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border border-[#E4EBF6] bg-white shadow-sm ${className}`}
    >
      {children}
    </section>
  );
}

function PhoneIllustration() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 190 240"
      className="mx-auto h-[210px] w-auto"
    >
      <ellipse cx="96" cy="222" rx="70" ry="10" fill="#E3ECFB" />
      <path d="M22 170 C 6 120, 30 90, 58 110 C 44 130, 40 150, 52 176 Z" fill="#C9D8F7" />
      <path d="M36 190 C 16 160, 24 128, 50 132 C 46 150, 50 172, 60 188 Z" fill="#B3C7F2" />
      <rect x="50" y="14" width="102" height="200" rx="16" fill="#1E3A8A" />
      <rect x="57" y="24" width="88" height="180" rx="10" fill="#F4F8FF" />
      <path
        d="M101 54 l 26 9 v 22 c 0 18 -12 30 -26 36 c -14 -6 -26 -18 -26 -36 v -22 z"
        fill="#2F6FE4"
      />
      <path
        d="M90 84 l 8 8 l 15 -17"
        stroke="#FFFFFF"
        strokeWidth="5"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <text
        x="101"
        y="148"
        textAnchor="middle"
        fontSize="18"
        fontWeight="700"
        fill="#1E3A8A"
        letterSpacing="3"
      >
        ******
      </text>
      <rect x="120" y="158" width="46" height="42" rx="8" fill="#2F55B8" />
      <path
        d="M130 158 v -8 a 13 13 0 0 1 26 0 v 8"
        stroke="#2F55B8"
        strokeWidth="6"
        fill="none"
      />
      <circle cx="143" cy="177" r="6" fill="#FFFFFF" />
      <rect x="141" y="179" width="4" height="10" rx="2" fill="#FFFFFF" />
    </svg>
  );
}

function OtpBoxes({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (next: string) => void;
  disabled: boolean;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = value.padEnd(6, ' ').split('');

  const setDigit = (index: number, char: string) => {
    const chars = value.padEnd(6, ' ').split('');
    chars[index] = char || ' ';
    onChange(chars.join('').replace(/\s+$/, ''));
  };

  const handleChange = (index: number, raw: string) => {
    const char = raw.replace(/\D/g, '').slice(-1);
    setDigit(index, char);
    if (char && index < 5) refs.current[index + 1]?.focus();
  };

  const handleKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace' && !digits[index].trim() && index > 0) {
      setDigit(index - 1, '');
      refs.current[index - 1]?.focus();
    }
    if (event.key === 'ArrowLeft' && index > 0) refs.current[index - 1]?.focus();
    if (event.key === 'ArrowRight' && index < 5) refs.current[index + 1]?.focus();
  };

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    event.preventDefault();
    onChange(pasted);
    refs.current[Math.min(pasted.length, 5)]?.focus();
  };

  return (
    <div className="flex justify-center gap-2" role="group" aria-label="6-digit OTP">
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(node) => {
            refs.current[index] = node;
          }}
          value={digit.trim()}
          onChange={(event) => handleChange(index, event.target.value)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onPaste={handlePaste}
          disabled={disabled}
          inputMode="numeric"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          aria-label={`Digit ${index + 1}`}
          className="h-11 w-10 rounded-lg border border-[#CBD5E1] bg-white text-center text-lg font-semibold text-[#0F172A] outline-none transition focus:border-[#0B57D0] focus:ring-2 focus:ring-[#0B57D0]/20 disabled:bg-[#F1F5F9] disabled:text-[#94A3B8]"
        />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export function CustomerOtpVerification() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const bookingId = searchParams.get('id') ?? '';

  const [booking, setBooking] = useState<BookingRow | null>(null);
  const [loading, setLoading] = useState(Boolean(bookingId));
  const [loadError, setLoadError] = useState('');

  const [method, setMethod] = useState<'otp' | 'ref'>('otp');
  const [verifiedVia, setVerifiedVia] = useState<'otp' | 'ref' | null>(null);

  // OTP
  const knownPhone = normalizePhone(
    (profile as { phone?: string | null } | null)?.phone ?? user?.phone ?? '',
  );
  const [phoneInput, setPhoneInput] = useState(knownPhone);
  const [sentTo, setSentTo] = useState('');
  const [otp, setOtp] = useState('');
  const [sending, setSending] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [otpError, setOtpError] = useState('');

  // Booking reference
  const [refInput, setRefInput] = useState('');
  const [refError, setRefError] = useState('');

  /* Load the booking (also checks it belongs to this customer) */
  useEffect(() => {
    if (!bookingId) {
      setLoading(false);
      return;
    }

    if (!user) {
      setLoading(false);
      setLoadError('Please log in again to continue.');
      return;
    }

    let cancelled = false;

    void (async () => {
      setLoading(true);
      setLoadError('');

      const { data, error } = await fetchBooking(bookingId, user.id);
      if (cancelled) return;

      if (error) {
        console.error('Unable to load booking:', error);
        setLoadError(error.message);
      } else {
        setBooking(data);
      }

      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [bookingId, user]);

  /* A cancelled booking cannot be verified: show the cancelled screen */
  useEffect(() => {
    if (booking?.status === 'cancelled') {
      navigate(`/customer/booking-confirmed?id=${booking.id}`, { replace: true });
    }
  }, [booking, navigate]);

  /* Resend countdown */
  useEffect(() => {
    if (cooldown <= 0) return;

    const timer = window.setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const markVerified = (via: 'otp' | 'ref') => {
    setVerifiedVia(via);

    try {
      window.sessionStorage.setItem(verifiedStorageKey(bookingId), '1');
    } catch {
      // Storage may be unavailable (private mode); the flow still continues.
    }
  };

  /* Send an OTP to the customer's mobile number (Supabase phone auth) */
  const sendOtp = async () => {
    setOtpError('');

    const client = supabase;
    const phone = normalizePhone(phoneInput);

    if (!client) {
      setOtpError('Supabase is not configured.');
      return;
    }

    if (!phone) {
      setOtpError('Enter a valid 10-digit mobile number.');
      return;
    }

    setSending(true);

    try {
      const { error } = await client.auth.updateUser({ phone });

      if (error) {
        console.error('Unable to send OTP:', error);
        setOtpError(error.message);
        return;
      }

      setSentTo(phone);
      setOtp('');
      setCooldown(RESEND_SECONDS);
    } catch (err) {
      console.error('Unexpected OTP error:', err);
      setOtpError('Could not send the OTP. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const verifyOtp = async () => {
    setOtpError('');

    const client = supabase;

    if (!client || !sentTo) {
      setOtpError('Please request an OTP first.');
      return;
    }

    if (otp.length !== 6) {
      setOtpError('Enter the 6-digit OTP.');
      return;
    }

    setVerifyingOtp(true);

    try {
      const { error } = await client.auth.verifyOtp({
        phone: sentTo,
        token: otp,
        type: 'phone_change',
      });

      if (error) {
        console.error('OTP verification failed:', error);
        setOtpError('That OTP is incorrect or has expired.');
        return;
      }

      markVerified('otp');
    } catch (err) {
      console.error('Unexpected OTP verification error:', err);
      setOtpError('Could not verify the OTP. Please try again.');
    } finally {
      setVerifyingOtp(false);
    }
  };

  const verifyReference = () => {
    setRefError('');

    if (!booking) return;

    const entered = normalizeReference(refInput);
    const expected = normalizeReference(bookingReference(booking.id));

    if (!entered) {
      setRefError('Enter your order reference.');
      return;
    }

    if (entered !== expected) {
      setRefError('That reference does not match this booking.');
      return;
    }

    markVerified('ref');
  };

  // After verification the customer goes on to pay.
  const continueBooking = () => {
    navigate(`/customer/payment?id=${bookingId}`, { replace: true });
  };

  /* ---------------- States before the page can render ---------------- */

  if (!bookingId) {
    return (
      <div className="mx-auto max-w-[900px] px-4 py-10 sm:px-8">
        <Panel className="p-5">
          <Empty
            title="No booking selected"
            text="Open one of your bookings to verify it."
          />
          <div className="mt-4 flex justify-center">
            <Link
              to="/customer"
              className="rounded-xl bg-[#0B57D0] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0A49AE]"
            >
              Go to my requests
            </Link>
          </div>
        </Panel>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mx-auto flex max-w-[900px] items-center justify-center gap-2 px-4 py-20 text-sm text-[#385477]">
        <Loader2 size={18} className="animate-spin text-[#0B57D0]" />
        Loading verification...
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="mx-auto max-w-[900px] px-4 py-10 sm:px-8">
        <Panel className="p-5">
          <Empty
            title={loadError ? 'Unable to load this booking' : 'Booking not found'}
            text={
              loadError ||
              'We could not find this booking on your account. Check My Service Requests.'
            }
          />
          <div className="mt-4 flex justify-center">
            <Link
              to="/customer"
              className="rounded-xl bg-[#0B57D0] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0A49AE]"
            >
              Go to my requests
            </Link>
          </div>
        </Panel>
      </div>
    );
  }

  /* ----------------------------- Page ------------------------------ */

  const reference = bookingReference(booking.id);
  const verified = verifiedVia !== null;
  const otpSent = Boolean(sentTo);

  const showOtpPanel = method === 'otp';
  const showRefPanel = method === 'ref';

  return (
    <div className="bg-[#EEF2FA]">
      <div className="mx-auto w-full max-w-[1100px] space-y-4 px-4 py-5 sm:px-8">
        {/* ----------------------------- Header ---------------------------- */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-[#274690] to-[#2E5BC0] px-5 py-3.5 text-white shadow-md">
          <h1 className="flex items-center gap-3 font-display text-[26px] font-extrabold">
            <ShieldCheck size={34} />
            OTP Verification
          </h1>

          <span className="inline-flex items-center gap-2 rounded-full border border-white/70 px-5 py-1.5 text-sm font-bold">
            <Lock size={15} /> Secure &amp; Encrypted
          </span>
        </div>

        {/* ----------------------------- Banner ---------------------------- */}
        <div
          className={`flex items-center gap-4 rounded-2xl border px-5 py-4 ${
            verified
              ? 'border-[#9AD9B5] bg-[#E6F6EC]'
              : 'border-[#9FB7E8] bg-[#E6EEFC]'
          }`}
        >
          <span
            className={`grid h-12 w-12 shrink-0 place-items-center rounded-full text-white ${
              verified ? 'bg-[#14A56A]' : 'bg-[#0B3C91]'
            }`}
          >
            <Check size={26} strokeWidth={3.5} />
          </span>
          <div>
            <p className="text-xl font-extrabold text-[#0B1B3A]">
              {verified
                ? 'Verified successfully'
                : 'Please verify to confirm your booking'}
            </p>
            <p className="text-sm text-[#334155] sm:text-base">
              {verified
                ? 'Tap Verify & Continue to go to payment.'
                : 'For your security, we need to verify you via OTP or OR.'}
            </p>
          </div>
        </div>

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
          {/* ------------------------- Verify methods ------------------------ */}
          <div className="min-w-0">
            <div role="tablist" className="grid grid-cols-2 gap-2">
              {(
                [
                  { key: 'otp', label: 'Verify with OTP', icon: <Smartphone size={26} /> },
                  { key: 'ref', label: 'Verify with OR', icon: <FileText size={26} /> },
                ] as const
              ).map((tab) => {
                const active = method === tab.key;

                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setMethod(tab.key)}
                    className={`flex items-center justify-center gap-3 rounded-t-xl border px-4 py-3.5 text-lg font-bold transition ${
                      active
                        ? 'border-[#9FB7E8] border-b-white bg-white text-[#0B1B3A]'
                        : 'border-[#E4EBF6] bg-[#F1F4FA] text-[#334155] hover:bg-[#E9EEF8]'
                    }`}
                  >
                    {tab.icon}
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="grid gap-4 rounded-b-2xl border border-t-0 border-[#E4EBF6] bg-white p-4 shadow-sm md:grid-cols-[170px_minmax(0,1fr)_36px_minmax(0,1fr)] md:items-center">
              <div className="hidden md:block">
                <PhoneIllustration />
              </div>

              {/* OTP */}
              <div className={showOtpPanel ? 'block' : 'hidden md:block'}>
                <h2 className="text-center text-xl font-extrabold text-[#0B1B3A]">
                  Enter 6-Digit OTP
                </h2>

                {otpSent ? (
                  <p className="mt-1 text-center text-xs leading-5 text-[#475569]">
                    We have sent an OTP to your mobile number
                    <br />
                    <strong className="text-[#0F172A]">{formatPhone(sentTo)}</strong>
                  </p>
                ) : (
                  <div className="mt-2">
                    <label className="block">
                      <span className="mb-1 block text-center text-xs text-[#475569]">
                        Mobile number to receive the OTP
                      </span>
                      <input
                        value={phoneInput}
                        onChange={(event) => setPhoneInput(event.target.value)}
                        inputMode="tel"
                        placeholder="98765 43210"
                        aria-label="Mobile number"
                        className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2.5 text-center text-sm font-medium text-[#0F172A] outline-none focus:border-[#0B57D0] focus:ring-2 focus:ring-[#0B57D0]/20"
                      />
                    </label>
                  </div>
                )}

                <div className="mt-3">
                  <OtpBoxes
                    value={otp}
                    onChange={setOtp}
                    disabled={!otpSent || verified}
                  />
                </div>

                {otpError && (
                  <p
                    role="alert"
                    className="mt-2 flex items-start gap-1.5 text-xs text-[#9B1C1C]"
                  >
                    <AlertCircle size={14} className="mt-0.5 shrink-0" />
                    {otpError}
                  </p>
                )}

                {otpSent ? (
                  <button
                    type="button"
                    onClick={() => void verifyOtp()}
                    disabled={otp.length !== 6 || verifyingOtp || verified}
                    className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#0B3C91] to-[#0B57D0] px-5 py-2.5 text-[15px] font-bold text-white shadow-md shadow-[#0B57D0]/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-55"
                  >
                    {verifyingOtp ? (
                      <Loader2 size={18} className="animate-spin" />
                    ) : (
                      <CheckCircle2 size={18} />
                    )}
                    {verifiedVia === 'otp' ? 'OTP verified' : 'Verify OTP'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void sendOtp()}
                    disabled={sending || verified}
                    className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#0B3C91] to-[#0B57D0] px-5 py-2.5 text-[15px] font-bold text-white shadow-md shadow-[#0B57D0]/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-55"
                  >
                    {sending && <Loader2 size={18} className="animate-spin" />}
                    Send OTP
                  </button>
                )}

                {otpSent && !verified && (
                  <p className="mt-2.5 flex items-center justify-center gap-2 text-xs text-[#334155]">
                    <RefreshCw size={14} />
                    {cooldown > 0 ? (
                      <>
                        Resend OTP in{' '}
                        <span className="font-bold text-[#0B57D0]">
                          {formatTimer(cooldown)}
                        </span>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void sendOtp()}
                        disabled={sending}
                        className="font-bold text-[#0B57D0] hover:underline disabled:opacity-60"
                      >
                        Resend OTP
                      </button>
                    )}
                  </p>
                )}
              </div>

              <div className="hidden md:flex md:flex-col md:items-center md:gap-2">
                <span className="h-16 w-px bg-[#CBD5E1]" />
                <span className="grid h-8 w-8 place-items-center rounded-full border border-[#CBD5E1] bg-white text-[11px] font-bold text-[#0B3C91]">
                  OR
                </span>
                <span className="h-16 w-px bg-[#CBD5E1]" />
              </div>

              {/* Booking reference */}
              <div className={showRefPanel ? 'block' : 'hidden md:block'}>
                <h2 className="text-center text-lg font-extrabold text-[#0B1B3A]">
                  Verify with OR
                </h2>
                <p className="mt-1 text-center text-xs leading-4 text-[#475569]">
                  Enter your Order Reference (OR) to verify
                </p>

                <input
                  value={refInput}
                  onChange={(event) => setRefInput(event.target.value)}
                  placeholder="Enter OR Number"
                  aria-label="Order reference"
                  disabled={verified}
                  className="mt-3 w-full rounded-lg border border-[#CBD5E1] px-3 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#0B57D0] focus:ring-2 focus:ring-[#0B57D0]/20 disabled:bg-[#F1F5F9]"
                />

                {refError && (
                  <p
                    role="alert"
                    className="mt-2 flex items-start gap-1.5 text-xs text-[#9B1C1C]"
                  >
                    <AlertCircle size={14} className="mt-0.5 shrink-0" />
                    {refError}
                  </p>
                )}

                <button
                  type="button"
                  onClick={verifyReference}
                  disabled={verified}
                  className="mt-3 flex min-h-10 w-full items-center justify-center gap-2 rounded-full border-2 border-[#0B3C91] bg-white px-4 py-2 text-sm font-bold text-[#0B3C91] transition hover:bg-[#EAF1FB] disabled:cursor-not-allowed disabled:opacity-55"
                >
                  <CheckCircle2 size={16} />
                  {verifiedVia === 'ref' ? 'OR verified' : 'Verify OR'}
                </button>

                <div className="mt-3 flex items-start gap-2 rounded-lg bg-[#EEF1F6] p-2.5 text-[11px] leading-4 text-[#475569]">
                  <Info size={14} className="mt-0.5 shrink-0" />
                  Find your OR (shown as <strong>{reference}</strong> style) on your
                  booking confirmation page, SMS or email.
                </div>
              </div>
            </div>
          </div>

          {/* ---------------------------- QR code --------------------------- */}
          <aside className="overflow-hidden rounded-2xl border border-[#E4EBF6] bg-white shadow-sm">
            <div className="bg-gradient-to-r from-[#274690] to-[#2E5BC0] px-4 py-3 text-center text-xl font-extrabold text-white">
              Scan QR Code
            </div>

            <div className="p-4 text-center">
              <div className="mx-auto inline-block rounded-2xl bg-white p-3 shadow-[0_2px_14px_rgba(15,40,90,0.12)]">
                <QRCodeSVG
                  value={`rozgarsetu:booking:${reference}:${booking.id}`}
                  size={170}
                  level="M"
                  marginSize={1}
                />
              </div>
              <p className="mt-3 text-sm font-bold text-[#0B1B3A]">
                Also scan this QR code and verify
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                Booking {reference}
              </p>
            </div>
          </aside>
        </div>

        {/* ---------------------------- Bottom row ---------------------------- */}
        <div className="grid items-center gap-3 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,0.9fr)]">
          <div className="flex items-center gap-3 rounded-xl border border-[#E4EBF6] bg-white px-4 py-3 shadow-sm">
            <ShieldCheck
              size={34}
              className="shrink-0 text-[#0B3C91]"
              fill="currentColor"
              stroke="white"
            />
            <div>
              <p className="text-sm font-bold text-[#0B1B3A]">
                Your booking is secure!
              </p>
              <p className="text-xs text-[#475569]">
                All your information is protected with bank-level security.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-[#E4EBF6] bg-white px-4 py-3 shadow-sm">
            <Headphones size={32} className="shrink-0 text-[#0B3C91]" />
            <div>
              <p className="text-sm font-bold text-[#0B1B3A]">Need Help?</p>
              {SUPPORT_PHONE ? (
                <p className="text-xs text-[#475569]">
                  Call us: <strong className="text-[#0F172A]">{SUPPORT_PHONE}</strong>
                </p>
              ) : (
                <Link
                  to="/customer/complaints"
                  className="text-xs font-bold text-[#0B57D0] hover:underline"
                >
                  Contact support
                </Link>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={continueBooking}
            disabled={!verified}
            className="flex min-h-14 items-center justify-center gap-3 rounded-full bg-gradient-to-r from-[#0B3C91] to-[#0B57D0] px-6 py-3 text-lg font-bold text-white shadow-md shadow-[#0B57D0]/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-55"
          >
            <Check size={22} strokeWidth={3} /> Verify &amp; Continue
          </button>
        </div>
      </div>
    </div>
  );
}