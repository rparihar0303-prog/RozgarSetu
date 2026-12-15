import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CalendarDays,
  Check,
  CheckCircle2,
  CreditCard,
  Home,
  LayoutGrid,
  Loader2,
  MessageSquare,
  Percent,
  ShieldCheck,
  Star,
  Wrench,
} from 'lucide-react';

import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { Empty } from '../shared';
import {
  bookingReference,
  fetchBooking,
  parseWorkerId,
  type BookingRow,
} from './CustomerBookingConfirmed';
import { services as serviceCatalog } from '../pages/ServicesPage';

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

type BillItem = { label: string; amount: number };

function parseBillItems(raw: unknown): BillItem[] {
  if (!Array.isArray(raw)) return [];

  return raw
    .map((entry) => {
      const item = entry as { label?: unknown; amount?: unknown };
      const amount = Number(item.amount);

      return {
        label:
          typeof item.label === 'string' && item.label.trim()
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

/** "Preferred worker: Name (ID: <uuid>)" -> Name */
function parseWorkerName(description: string | null) {
  const match = description?.match(/Preferred worker:\s*(.+?)\s*\(ID:/);
  return match ? match[1] : '';
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return '—';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';

  return date
    .toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })
    .replace(/\b(am|pm)\b/i, (m) => m.toUpperCase());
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

const CONFETTI: { left: string; top: string; color: string; rotate: number }[] = [
  { left: '6%', top: '8%', color: '#FACC15', rotate: 35 },
  { left: '14%', top: '16%', color: '#3B82F6', rotate: -20 },
  { left: '22%', top: '6%', color: '#8B5CF6', rotate: 60 },
  { left: '31%', top: '12%', color: '#22C1C3', rotate: 20 },
  { left: '44%', top: '4%', color: '#FACC15', rotate: -40 },
  { left: '60%', top: '10%', color: '#34D399', rotate: 45 },
  { left: '70%', top: '5%', color: '#8B5CF6', rotate: -15 },
  { left: '79%', top: '14%', color: '#3B82F6', rotate: 30 },
  { left: '88%', top: '7%', color: '#FACC15', rotate: 70 },
  { left: '94%', top: '17%', color: '#22C1C3', rotate: -30 },
];

function Confetti() {
  return (
    <>
      {CONFETTI.map((piece, index) => (
        <span
          key={index}
          aria-hidden="true"
          className="absolute h-1.5 w-3 rounded-sm"
          style={{
            left: piece.left,
            top: piece.top,
            backgroundColor: piece.color,
            transform: `rotate(${piece.rotate}deg)`,
          }}
        />
      ))}
    </>
  );
}

function CelebrationIllustration() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 270 230"
      className="mx-auto h-[210px] w-auto"
    >
      <path
        d="M20 170 C 4 100, 60 40, 130 52 S 252 90, 246 160 S 150 222, 80 212 S 34 200 20 170Z"
        fill="#DCE9FB"
      />
      {/* worker */}
      <path d="M32 230 C 32 176, 60 152, 96 152 S 150 176, 150 230 Z" fill="#334E8F" />
      <rect x="82" y="128" width="28" height="30" rx="10" fill="#E8B48F" />
      <ellipse cx="96" cy="108" rx="30" ry="34" fill="#F0C29D" />
      <path d="M64 100 C 64 62, 128 62, 128 100 Z" fill="#FACC15" />
      <rect x="60" y="97" width="72" height="8" rx="4" fill="#EAB308" />
      <circle cx="86" cy="112" r="2.6" fill="#3B2A20" />
      <circle cx="106" cy="112" r="2.6" fill="#3B2A20" />
      <path d="M84 124 q12 12 24 0" stroke="#3B2A20" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <rect x="132" y="150" width="20" height="34" rx="9" fill="#F0C29D" transform="rotate(-14 142 167)" />
      <rect x="136" y="140" width="9" height="20" rx="4.5" fill="#F0C29D" transform="rotate(-14 140 150)" />
      {/* customer */}
      <path d="M130 230 C 130 182, 156 160, 188 160 S 246 182, 246 230 Z" fill="#F7B5CE" />
      <rect x="176" y="134" width="24" height="30" rx="9" fill="#E8B48F" />
      <ellipse cx="188" cy="112" rx="28" ry="32" fill="#F0C29D" />
      <path d="M158 112 C 154 70, 224 66, 218 114 C 214 90, 196 84, 178 86 C 166 88, 160 98, 158 112Z" fill="#3B2A2A" />
      <circle cx="178" cy="114" r="2.6" fill="#3B2A20" />
      <circle cx="198" cy="114" r="2.6" fill="#3B2A20" />
      <path d="M176 126 q12 12 24 0" stroke="#3B2A20" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <rect x="214" y="156" width="20" height="34" rx="9" fill="#F0C29D" transform="rotate(14 224 173)" />
      <rect x="216" y="144" width="9" height="20" rx="4.5" fill="#F0C29D" transform="rotate(14 220 154)" />
      {/* sparkles */}
      <g stroke="#1D4ED8" strokeWidth="3.5" strokeLinecap="round">
        <path d="M34 74 L 42 86" />
        <path d="M46 62 L 60 70" />
        <path d="M226 62 L 238 52" />
      </g>
    </svg>
  );
}

function ServiceImage({ src, alt }: { src?: string; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="grid h-full w-full place-items-center bg-gradient-to-br from-[#DCE9FB] to-[#F2F6FC] text-[#0B57D0]">
        <LayoutGrid size={36} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className="h-full w-full object-cover"
    />
  );
}

function StarRating({
  value,
  onChange,
  size = 28,
}: {
  value: number;
  onChange?: (next: number) => void;
  size?: number;
}) {
  return (
    <div className="flex items-center gap-1" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((star) => {
        const active = star <= value;

        return (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={star === value}
            aria-label={`${star} star${star > 1 ? 's' : ''}`}
            disabled={!onChange}
            onClick={() => onChange?.(star)}
            className="rounded p-0.5 transition enabled:hover:scale-110 disabled:cursor-default"
          >
            <Star
              size={size}
              className={active ? 'text-[#F5B400]' : 'text-[#CBD5E1]'}
              fill="currentColor"
            />
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export function CustomerServiceCompleted() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const bookingId = searchParams.get('id') ?? '';

  const [booking, setBooking] = useState<BookingRow | null>(null);
  const [loading, setLoading] = useState(Boolean(bookingId));
  const [loadError, setLoadError] = useState('');

  // Feedback
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');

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
        if (data?.customer_rating) setRating(data.customer_rating);
      }

      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [bookingId, user]);

  /* A cancelled booking has no completion screen */
  useEffect(() => {
    if (booking?.status === 'cancelled') {
      navigate(`/customer/booking-confirmed?id=${booking.id}`, { replace: true });
    }
  }, [booking, navigate]);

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

  const saveFeedback = async () => {
    setFeedbackError('');

    const client = supabase;

    if (!client || !user || !booking) {
      setFeedbackError('Please log in again to send feedback.');
      return;
    }

    if (rating < 1) {
      setFeedbackError('Please choose a star rating first.');
      return;
    }

    setSaving(true);

    try {
      const { error } = await client
        .from('service_requests')
        .update({
          customer_rating: rating,
          customer_feedback: comment.trim() || null,
        })
        .eq('id', booking.id)
        .eq('customer_id', user.id);

      if (error) {
        console.error('Unable to save feedback:', error);
        setFeedbackError(
          'We could not save your feedback. Please try again later.',
        );
        return;
      }

      setBooking({
        ...booking,
        customer_rating: rating,
        customer_feedback: comment.trim() || null,
      });
      setFeedbackOpen(false);
    } catch (err) {
      console.error('Unexpected feedback error:', err);
      setFeedbackError('Something went wrong. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  /* ---------------- States before the page can render ---------------- */

  if (!bookingId) {
    return (
      <div className="mx-auto max-w-[900px] px-4 py-10 sm:px-8">
        <Panel className="p-5">
          <Empty
            title="No booking selected"
            text="Open one of your bookings from My Service Requests."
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
        Loading your booking...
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

  const finished =
    booking.status === 'completed' || booking.payment_status === 'paid';

  if (!finished) {
    return (
      <div className="mx-auto max-w-[900px] px-4 py-10 sm:px-8">
        <Panel className="p-5">
          <Empty
            title="This service is not completed yet"
            text="You will see this page once the work is finished and your payment is confirmed."
          />
          <div className="mt-4 flex justify-center gap-3">
            <Link
              to={`/customer/booking-confirmed?id=${booking.id}`}
              className="rounded-xl bg-[#0B57D0] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0A49AE]"
            >
              Back to booking
            </Link>
          </div>
        </Panel>
      </div>
    );
  }

  /* ----------------------------- Page ------------------------------ */

  const reference = bookingReference(booking.id);
  const serviceName = catalogEntry?.name || serviceKey || booking.title;
  const workerName = parseWorkerName(booking.description) || '—';
  const workerId = parseWorkerId(booking.description);

  const billTotal =
    typeof booking.total_amount === 'number' && booking.total_amount > 0
      ? booking.total_amount
      : billItems.reduce((sum, item) => sum + item.amount, 0);

  const rows: BillItem[] =
    billItems.length > 0
      ? billItems
      : billTotal > 0
        ? [{ label: 'Service Charges', amount: billTotal }]
        : [];

  const paid = booking.payment_status === 'paid';
  const alreadyRated = Boolean(booking.customer_rating);

  const bookAgain = () => {
    if (workerId) {
      navigate(
        `/customer/book?worker=${workerId}&service=${encodeURIComponent(serviceName)}`,
      );
    } else {
      navigate(`/customer/services?q=${encodeURIComponent(serviceName)}`);
    }
  };

  return (
    <div className="bg-[#EEF2FA]">
      <div className="mx-auto w-full max-w-[1100px] px-4 py-5 sm:px-8">
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          {/* ------------------------ Service completion ---------------------- */}
          <Panel className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-[#2A3B8F] to-[#3550B8] px-5 py-3.5 text-white">
              <h1 className="flex items-center gap-3 font-display text-[22px] font-extrabold">
                <CheckCircle2 size={28} /> Service Completion
              </h1>

              <span className="inline-flex items-center gap-2 rounded-full border border-[#7FD4D4] bg-[#1E5C7C]/60 px-4 py-1.5 text-sm font-bold">
                <ShieldCheck size={16} fill="currentColor" stroke="none" />
                Completed
              </span>
            </div>

            <div className="relative px-5 pb-5 pt-6">
              <Confetti />

              <div className="relative text-center">
                <span className="mx-auto grid h-[76px] w-[76px] place-items-center rounded-full bg-gradient-to-br from-[#26B5B5] to-[#12828F] text-white shadow-lg ring-8 ring-[#D8F0F2]">
                  <Check size={42} strokeWidth={3.5} />
                </span>

                <h2 className="mt-3 font-display text-[34px] font-extrabold leading-10 text-[#0B1B3A]">
                  Service Completed!
                </h2>
                <p className="mt-1 text-sm font-medium leading-5 text-[#1E293B]">
                  Your service has been successfully completed.
                  <br />
                  Thank you for using{' '}
                  <strong className="text-[#0B57D0]">RozgarSetu</strong>!
                </p>
              </div>

              <div className="relative mt-5 grid items-center gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
                <CelebrationIllustration />

                <div className="rounded-2xl border border-[#BFD3F2] bg-[#E8F1FD] p-4">
                  <h3 className="flex items-center gap-2.5 text-lg font-extrabold text-[#0B1B3A]">
                    <CalendarDays size={24} className="text-[#0B57D0]" />
                    Booking Details
                  </h3>

                  <dl className="mt-3 space-y-2 text-sm">
                    {[
                      ['Booking ID', reference],
                      ['Service', serviceName],
                      ['Worker', workerName],
                      ['Completed At', formatDateTime(booking.completed_at)],
                    ].map(([label, value]) => (
                      <div key={label} className="grid grid-cols-[96px_12px_minmax(0,1fr)]">
                        <dt className="text-[#334155]">{label}</dt>
                        <dd className="text-[#334155]">:</dd>
                        <dd className="break-words font-bold text-[#0B1B3A]">
                          {value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>

              {/* Feedback */}
              <div className="relative mt-5 rounded-2xl border border-[#BFD3F2] bg-[#E8F1FD] p-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-base font-extrabold text-[#0B1B3A]">
                      How was your experience?
                    </p>
                    <p className="text-xs text-[#334155]">
                      {alreadyRated
                        ? 'Thank you! Your feedback has been recorded.'
                        : 'Please rate the service and share your feedback.'}
                    </p>
                  </div>

                  <StarRating
                    value={rating}
                    onChange={alreadyRated ? undefined : setRating}
                  />

                  <button
                    type="button"
                    onClick={() => setFeedbackOpen((open) => !open)}
                    disabled={alreadyRated}
                    className="flex min-h-11 items-center gap-2 rounded-full bg-[#2A3B8F] px-5 py-2.5 text-sm font-bold text-white shadow transition hover:bg-[#223080] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <MessageSquare size={17} fill="currentColor" />
                    {alreadyRated ? 'Feedback sent' : 'Give Feedback'}
                  </button>
                </div>

                {feedbackOpen && !alreadyRated && (
                  <div className="mt-4 border-t border-[#BFD3F2] pt-4">
                    <label className="block">
                      <span className="mb-1.5 block text-sm font-semibold text-[#0F172A]">
                        Tell us more (optional)
                      </span>
                      <textarea
                        value={comment}
                        onChange={(event) => setComment(event.target.value)}
                        maxLength={500}
                        rows={3}
                        placeholder="What went well? What could be better?"
                        className="w-full resize-none rounded-xl border border-[#CBD5E1] bg-white px-4 py-3 text-sm text-[#0F172A] outline-none focus:border-[#0B57D0] focus:ring-2 focus:ring-[#0B57D0]/20"
                      />
                    </label>

                    {feedbackError && (
                      <p
                        role="alert"
                        className="mt-2 flex items-start gap-1.5 text-xs text-[#9B1C1C]"
                      >
                        <AlertCircle size={14} className="mt-0.5 shrink-0" />
                        {feedbackError}
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={() => void saveFeedback()}
                      disabled={saving}
                      className="mt-3 flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#0B57D0] px-6 py-2.5 text-sm font-bold text-white transition hover:bg-[#0A49AE] disabled:opacity-60"
                    >
                      {saving && <Loader2 size={16} className="animate-spin" />}
                      Submit feedback
                    </button>
                  </div>
                )}
              </div>

              <div className="relative mt-5 grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => navigate('/customer')}
                  className="flex min-h-12 items-center justify-center gap-2.5 rounded-full border-2 border-[#2A3B8F] bg-white px-5 py-3 text-base font-bold text-[#2A3B8F] transition hover:bg-[#EEF1FB]"
                >
                  <Home size={20} fill="currentColor" /> Go to Dashboard
                </button>

                <button
                  type="button"
                  onClick={bookAgain}
                  className="flex min-h-12 items-center justify-center gap-2.5 rounded-full bg-gradient-to-r from-[#2A3B8F] to-[#3550B8] px-5 py-3 text-base font-bold text-white shadow-md shadow-[#2A3B8F]/25 transition hover:brightness-110"
                >
                  <CalendarDays size={20} /> Book Again
                </button>
              </div>
            </div>
          </Panel>

          {/* ------------------------ Payment successful ---------------------- */}
          <aside className="lg:sticky lg:top-[98px]">
            <Panel className="overflow-hidden">
              <div className="flex items-center gap-3 bg-gradient-to-r from-[#3B3FB4] to-[#6A4CD8] px-5 py-4 text-white">
                <CreditCard size={30} />
                <h2 className="font-display text-[22px] font-extrabold">
                  {paid ? 'Payment Successful!' : 'Payment Summary'}
                </h2>
              </div>

              <div className="p-5">
                <div className="flex items-center gap-4">
                  <div className="relative h-[110px] w-[110px] shrink-0 overflow-hidden rounded-xl bg-[#EAF1FB]">
                    <ServiceImage src={catalogEntry?.image} alt={serviceName} />
                    <span className="absolute bottom-1.5 left-1.5 grid h-9 w-9 place-items-center rounded-full bg-[#6A4CD8] text-white shadow">
                      <Check size={18} strokeWidth={3.5} />
                    </span>
                  </div>

                  <div className="min-w-0">
                    <h3 className="text-xl font-extrabold leading-6 text-[#0B1B3A]">
                      {serviceName}
                    </h3>
                    {catalogEntry && (
                      <>
                        <p className="mt-0.5 text-sm text-[#334155]">
                          {catalogEntry.category}
                        </p>
                        <p className="mt-2 flex items-center gap-1.5 text-sm">
                          <Star
                            size={16}
                            className="text-[#F5B400]"
                            fill="currentColor"
                          />
                          <span className="font-bold text-[#0B1B3A]">
                            {catalogEntry.rating}
                          </span>
                          <span className="text-[#475569]">
                            ({catalogEntry.reviews} reviews)
                          </span>
                        </p>
                      </>
                    )}
                  </div>
                </div>

                {rows.length > 0 ? (
                  <dl className="mt-5 space-y-3 border-t border-[#E4EBF6] pt-4">
                    {rows.map((row, index) => (
                      <div
                        key={`${row.label}-${index}`}
                        className="flex items-center justify-between gap-3"
                      >
                        <dt className="flex items-center gap-3 text-base text-[#1E293B]">
                          <span className="grid h-8 w-8 place-items-center text-[#2A3B8F]">
                            {index === 0 ? <Wrench size={26} /> : <Percent size={22} />}
                          </span>
                          {row.label}
                        </dt>
                        <dd className="text-lg font-extrabold text-[#0B1B3A]">
                          {rupees(row.amount)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="mt-5 border-t border-[#E4EBF6] pt-4 text-sm text-[#475569]">
                    No bill is recorded for this booking.
                  </p>
                )}

                <div className="mt-4 overflow-hidden rounded-xl">
                  <div className="flex items-center justify-between bg-[#E6E0FA] px-4 py-3">
                    <span className="text-xl font-extrabold text-[#4B3AB5]">
                      Total Amount
                    </span>
                    <span className="text-[28px] font-extrabold text-[#4B3AB5]">
                      {billTotal > 0 ? rupees(billTotal) : '—'}
                    </span>
                  </div>

                  <div className="bg-gradient-to-r from-[#4B3AB5] to-[#5B7BEA] px-4 py-3 text-white">
                    <p className="text-base font-extrabold">
                      {paid ? 'Payment Confirmed' : 'Payment pending confirmation'}
                    </p>
                    <p className="mt-0.5 text-xs leading-5 text-white/90">
                      {booking.transaction_id
                        ? `Transaction ID: ${booking.transaction_id}`
                        : `Reference: ${reference}`}
                      <br />
                      {paid
                        ? `Paid on: ${formatDateTime(booking.paid_at)}`
                        : 'We will confirm your payment shortly.'}
                    </p>
                  </div>
                </div>

                <p className="mt-4 text-center text-sm text-[#334155]">
                  Thank you for using {serviceName}
                </p>
              </div>
            </Panel>
          </aside>
        </div>
      </div>
    </div>
  );
}