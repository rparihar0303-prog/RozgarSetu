import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Headphones,
  Info,
  Loader2,
  QrCode,
  ShieldCheck,
} from 'lucide-react';

import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { Empty } from '../shared';
import {
  bookingReference,
  fetchBooking,
  type BookingRow,
} from './CustomerBookingConfirmed';
import { services as serviceCatalog } from '../pages/ServicesPage';

/**
 * Your merchant UPI ID. Set VITE_UPI_ID in .env (for example
 * VITE_UPI_ID=yourbusiness@bank). Payments go to this account, so it is
 * deliberately NOT hard-coded.
 */
const UPI_ID = String(import.meta.env.VITE_UPI_ID ?? '').trim();
const PAYEE_NAME = 'Rozgar Setu';

/** Shown in the "Need Help?" box. Leave empty to show a Contact Support link. */
const SUPPORT_PHONE = '';

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

type BillItem = { label: string; amount: number };

/** Accepts an array of { label, amount } objects (jsonb from the database). */
function parseBillItems(raw: unknown): BillItem[] {
  if (!Array.isArray(raw)) return [];

  return raw
    .map((entry) => {
      const item = entry as { label?: unknown; amount?: unknown };
      const amount = Number(item.amount);

      return {
        label: typeof item.label === 'string' && item.label.trim()
          ? item.label.trim()
          : 'Other charges',
        amount,
      };
    })
    .filter((item) => Number.isFinite(item.amount) && item.amount >= 0);
}

function rupees(value: number) {
  return `₹${value.toLocaleString('en-IN')}`;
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

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export function CustomerPayment() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const bookingId = searchParams.get('id') ?? '';

  const [booking, setBooking] = useState<BookingRow | null>(null);
  const [loading, setLoading] = useState(Boolean(bookingId));
  const [loadError, setLoadError] = useState('');

  const [copied, setCopied] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [actionError, setActionError] = useState('');

  /* Load the booking and its bill */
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

  /* A cancelled booking has nothing to pay: show the cancelled screen */
  useEffect(() => {
    if (booking?.status === 'cancelled') {
      navigate(`/customer/booking-confirmed?id=${booking.id}`, { replace: true });
    }
  }, [booking, navigate]);

  /* Payment confirmed by the cooperative -> completion page */
  const paymentStatusNow = booking?.payment_status;

  useEffect(() => {
    if (booking && paymentStatusNow === 'paid') {
      navigate(`/customer/service-completed?id=${booking.id}`, { replace: true });
    }
  }, [booking, paymentStatusNow, navigate]);

  /* While waiting for the cooperative to confirm, check again regularly */
  useEffect(() => {
    if (!bookingId || !user || paymentStatusNow !== 'customer_paid') return;

    const timer = window.setInterval(() => {
      void (async () => {
        const { data, error } = await fetchBooking(bookingId, user.id);
        if (!error && data) setBooking(data);
      })();
    }, 15000);

    return () => window.clearInterval(timer);
  }, [bookingId, user, paymentStatusNow]);

  const billItems = useMemo(
    () => parseBillItems(booking?.bill_items),
    [booking?.bill_items],
  );

  const serviceKey = (booking?.title ?? '').split(' needed - ')[0].trim();

  const catalogEntry = useMemo(() => {
    const term = serviceKey.toLocaleLowerCase();
    if (!term) return null;

    return (
      serviceCatalog.find((item) => item.name.toLocaleLowerCase() === term) ??
      serviceCatalog.find((item) => {
        const name = item.name.toLocaleLowerCase();
        return name.includes(term) || term.includes(name);
      }) ??
      null
    );
  }, [serviceKey]);

  const copyUpiId = async () => {
    try {
      await navigator.clipboard.writeText(UPI_ID);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  /* Customer reports that they paid (we cannot confirm UPI payments here) */
  const reportPaid = async () => {
    setActionError('');

    const client = supabase;

    if (!client || !user || !booking) {
      setActionError('Please log in again to continue.');
      return;
    }

    setReporting(true);

    try {
      const { error } = await client
        .from('service_requests')
        .update({ payment_status: 'customer_paid' })
        .eq('id', booking.id)
        .eq('customer_id', user.id);

      if (error) {
        console.error('Unable to record payment:', error);
        setActionError(
          'We could not record your payment. Please contact support with your booking ID.',
        );
        return;
      }

      setBooking({ ...booking, payment_status: 'customer_paid' });
    } catch (err) {
      console.error('Unexpected payment error:', err);
      setActionError('Something went wrong. Please try again.');
    } finally {
      setReporting(false);
    }
  };

  /* ---------------- States before the page can render ---------------- */

  if (!bookingId) {
    return (
      <div className="mx-auto max-w-[900px] px-4 py-10 sm:px-8">
        <Panel className="p-5">
          <Empty
            title="No booking selected"
            text="Open one of your bookings to see its payment details."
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
        Loading payment details...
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

  const billTotal =
    typeof booking.total_amount === 'number' && booking.total_amount > 0
      ? booking.total_amount
      : billItems.reduce((sum, item) => sum + item.amount, 0);

  const hasBill = billTotal > 0;

  // Before the worker adds a final bill we only show an estimate.
  const estimate = catalogEntry?.price ?? 0;
  const rows: BillItem[] = hasBill
    ? billItems.length > 0
      ? billItems
      : [{ label: 'Service Charges', amount: billTotal }]
    : estimate > 0
      ? [{ label: 'Service Charges (estimated)', amount: estimate }]
      : [];
  const total = hasBill ? billTotal : estimate;

  const paymentStatus = booking.payment_status ?? '';
  const paid = paymentStatus === 'paid';
  const reported = paymentStatus === 'customer_paid';

  const canPay = hasBill && Boolean(UPI_ID) && !paid && !reported;

  const upiParams = `pa=${encodeURIComponent(UPI_ID)}&pn=${encodeURIComponent(
    PAYEE_NAME,
  )}&am=${total.toFixed(2)}&cu=INR&tn=${encodeURIComponent(
    `Booking ${reference}`,
  )}&tr=${encodeURIComponent(reference)}`;

  const upiLink = `upi://pay?${upiParams}`;

  const upiApps = [
    { name: 'PhonePe', href: `phonepe://pay?${upiParams}`, color: 'text-[#5F259F]' },
    { name: 'GPay', href: `tez://upi/pay?${upiParams}`, color: 'text-[#1A73E8]' },
    { name: 'Paytm', href: `paytmmp://pay?${upiParams}`, color: 'text-[#002970]' },
    { name: 'BHIM', href: upiLink, color: 'text-[#E4572E]' },
  ];

  return (
    <div className="bg-[#EEF2FA]">
      <div className="mx-auto w-full max-w-[1100px] px-4 py-5 sm:px-8">
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
          {/* ------------------------ Payment summary ------------------------ */}
          <div className="min-w-0 space-y-4">
            {(paid || reported) && (
              <div
                role="status"
                className="flex items-center gap-3 rounded-2xl border border-[#9AD9B5] bg-[#E6F6EC] px-5 py-4"
              >
                <CheckCircle2 size={28} className="shrink-0 text-[#14A56A]" />
                <div>
                  <p className="text-base font-extrabold text-[#14663A]">
                    {paid ? 'Payment received' : 'Payment submitted'}
                  </p>
                  <p className="text-sm text-[#385477]">
                    {paid
                      ? 'Thank you! Your payment has been confirmed.'
                      : 'Thank you! Your cooperative will confirm your payment shortly.'}
                  </p>
                </div>
              </div>
            )}

            <Panel className="overflow-hidden">
              <div className="flex items-center gap-3 bg-gradient-to-r from-[#274690] to-[#2E5BC0] px-5 py-3.5 text-white">
                <CreditCard size={30} />
                <h1 className="font-display text-[22px] font-extrabold">
                  Payment Summary
                </h1>
              </div>

              <div className="p-5">
                <p className="mb-3 text-xs font-semibold text-[#64748B]">
                  Booking {reference}
                </p>

                {rows.length > 0 ? (
                  <dl className="space-y-2.5">
                    {rows.map((row, index) => (
                      <div
                        key={`${row.label}-${index}`}
                        className="flex items-center justify-between gap-4 text-lg font-extrabold text-[#0B1B3A]"
                      >
                        <dt>{row.label}</dt>
                        <dd className="shrink-0">{rupees(row.amount)}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="py-6 text-center text-sm text-[#475569]">
                    The bill for this booking is not ready yet.
                  </p>
                )}

                <div className="mt-5 flex items-center justify-between gap-4 rounded-xl border-2 border-[#2F6FE4] bg-[#C9D8F0] px-5 py-3.5">
                  <span className="text-[26px] font-extrabold text-[#0B57D0]">
                    {hasBill ? 'Total Amount :-' : 'Estimated Amount :-'}
                  </span>
                  <span className="text-[30px] font-extrabold text-[#0B57D0]">
                    {total > 0 ? rupees(total) : '—'}
                  </span>
                </div>

                {!hasBill && (
                  <p className="mt-3 flex items-start gap-2 rounded-lg bg-[#EEF3FD] p-3 text-xs leading-5 text-[#334155]">
                    <Info size={15} className="mt-0.5 shrink-0 text-[#0B57D0]" />
                    This is only an estimate. Payment opens once your worker adds
                    the final bill for the completed work.
                  </p>
                )}
              </div>
            </Panel>

            <div className="grid gap-3 sm:grid-cols-2">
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
                      Call us:{' '}
                      <strong className="text-[#0F172A]">{SUPPORT_PHONE}</strong>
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
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => navigate(`/customer/booking-confirmed?id=${booking.id}`)}
                className="rounded-full border-2 border-[#0B2A5B] bg-white px-6 py-3 text-sm font-bold text-[#0B2A5B] transition hover:bg-[#EAF1FB]"
              >
                Back to booking
              </button>
              <button
                type="button"
                onClick={() => navigate('/customer')}
                className="rounded-full bg-[#0B57D0] px-6 py-3 text-sm font-bold text-white shadow-md shadow-[#0B57D0]/25 transition hover:bg-[#0A49AE]"
              >
                View my requests
              </button>
            </div>
          </div>

          {/* ---------------------------- Scan QR ---------------------------- */}
          <aside className="overflow-hidden rounded-2xl border border-[#E4EBF6] bg-white shadow-sm lg:sticky lg:top-[98px]">
            <div className="flex items-center gap-3 bg-gradient-to-r from-[#1B2F63] to-[#0B4BA8] px-5 py-3.5 text-lg font-bold text-white">
              <QrCode size={24} /> Scan QR Code
            </div>

            <div className="p-5">
              {canPay ? (
                <>
                  <div className="mx-auto w-fit rounded-2xl bg-white p-3 shadow-[0_2px_14px_rgba(15,40,90,0.14)]">
                    <QRCodeSVG value={upiLink} size={170} level="M" marginSize={1} />
                  </div>

                  <p className="mt-3 text-center text-sm text-[#334155]">
                    Scan this QR code with any UPI app
                  </p>

                  <div className="mt-3 grid grid-cols-4 gap-2">
                    {upiApps.map((app) => (
                      <a
                        key={app.name}
                        href={app.href}
                        className={`grid h-12 place-items-center rounded-xl border border-[#E4EBF6] bg-white text-[12px] font-extrabold shadow-sm transition hover:border-[#0B57D0] ${app.color}`}
                      >
                        {app.name}
                      </a>
                    ))}
                  </div>
                  <p className="mt-1.5 text-center text-[11px] text-[#64748B]">
                    App buttons work on a phone.
                  </p>

                  <div className="my-4 flex items-center gap-3 text-xs font-semibold text-[#475569]">
                    <span className="h-px flex-1 bg-[#DCE6F5]" /> OR
                    <span className="h-px flex-1 bg-[#DCE6F5]" />
                  </div>

                  <button
                    type="button"
                    onClick={() => void copyUpiId()}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full border-2 border-[#0B3C91] bg-white px-4 py-2.5 text-[15px] font-bold text-[#0B3C91] transition hover:bg-[#EAF1FB]"
                  >
                    {copied ? <Check size={18} /> : <Copy size={18} />}
                    {copied ? 'UPI ID copied' : 'Copy UPI ID'}
                  </button>

                  <p className="mt-3 text-center text-sm text-[#334155]">
                    UPI ID: <strong className="text-[#0F172A]">{UPI_ID}</strong>
                  </p>

                  {actionError && (
                    <p
                      role="alert"
                      className="mt-3 flex items-start gap-1.5 text-xs text-[#9B1C1C]"
                    >
                      <AlertCircle size={14} className="mt-0.5 shrink-0" />
                      {actionError}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => void reportPaid()}
                    disabled={reporting}
                    className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#0B3C91] to-[#0B57D0] px-5 py-3 text-[15px] font-bold text-white shadow-md shadow-[#0B57D0]/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {reporting ? (
                      <Loader2 size={18} className="animate-spin" />
                    ) : (
                      <CheckCircle2 size={18} />
                    )}
                    I have completed the payment
                  </button>
                </>
              ) : (
                <div className="grid place-items-center gap-3 py-8 text-center">
                  <span className="grid h-14 w-14 place-items-center rounded-full bg-[#EAF1FB] text-[#0B57D0]">
                    {paid || reported ? (
                      <CheckCircle2 size={28} />
                    ) : (
                      <QrCode size={28} />
                    )}
                  </span>
                  <p className="text-sm font-bold text-[#0B1B3A]">
                    {paid || reported
                      ? 'Payment already submitted'
                      : !hasBill
                        ? 'Payment is not open yet'
                        : 'UPI payment is not set up'}
                  </p>
                  <p className="max-w-[240px] text-xs leading-5 text-[#475569]">
                    {paid || reported
                      ? 'No further action is needed.'
                      : !hasBill
                        ? 'The QR code appears once your worker adds the final bill.'
                        : 'Please contact support to pay for this booking.'}
                  </p>
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}