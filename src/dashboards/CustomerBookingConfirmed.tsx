import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  Headphones,
  Home,
  Info,
  LayoutGrid,
  Loader2,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Search,
  ShieldCheck,
  Star,
  User,
} from 'lucide-react';

import logoImage from '../images/logo.png';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { Empty } from '../shared';
import {
  BASE_COLUMNS,
  EXTENDED_COLUMNS,
  type Worker,
} from '../pages/CustomerServices';
import { services as serviceCatalog } from '../pages/ServicesPage';

/* ------------------------------------------------------------------ */
/* Types and helpers                                                   */
/* ------------------------------------------------------------------ */

export type BookingRow = {
  id: string;
  title: string;
  description: string | null;
  city: string;
  area: string | null;
  address: string | null;
  preferred_date: string | null;
  preferred_time: string | null;
  status: string;
  routing_status: string;
  urgency: string;
  created_at: string;
  // Optional: only present if these columns exist on service_requests
  cancellation_reason?: string | null;
  cancelled_by?: string | null;
  // Optional billing columns (see the payment page)
  bill_items?: unknown;
  total_amount?: number | null;
  payment_status?: string | null;
  // Optional completion / receipt / feedback columns
  completed_at?: string | null;
  paid_at?: string | null;
  transaction_id?: string | null;
  customer_rating?: number | null;
  customer_feedback?: string | null;
};

const BOOKING_COLUMNS =
  'id, title, description, city, area, address, preferred_date, preferred_time, status, routing_status, urgency, created_at';

const CANCEL_COLUMNS = 'cancellation_reason, cancelled_by';
const PAYMENT_COLUMNS = 'bill_items, total_amount, payment_status';
const COMPLETION_COLUMNS =
  'completed_at, paid_at, transaction_id, customer_rating, customer_feedback';

/**
 * Loads one of the customer's own bookings. Tries the cancellation columns
 * first and falls back to the base columns if they do not exist yet.
 */
export async function fetchBooking(
  bookingId: string,
  customerId: string,
): Promise<{ data: BookingRow | null; error: { message: string } | null }> {
  const client = supabase;

  if (!client) {
    return { data: null, error: { message: 'Supabase is not configured.' } };
  }

  const run = async (columns: string) => {
    const { data, error } = await client
      .from('service_requests')
      .select(columns)
      .eq('id', bookingId)
      .eq('customer_id', customerId)
      .maybeSingle();

    return { data: data as unknown as BookingRow | null, error };
  };

  // Optional columns may not exist yet: fall back step by step.
  let result = await run(
    `${BOOKING_COLUMNS}, ${CANCEL_COLUMNS}, ${PAYMENT_COLUMNS}, ${COMPLETION_COLUMNS}`,
  );
  if (result.error) {
    result = await run(`${BOOKING_COLUMNS}, ${CANCEL_COLUMNS}, ${PAYMENT_COLUMNS}`);
  }
  if (result.error) result = await run(`${BOOKING_COLUMNS}, ${CANCEL_COLUMNS}`);
  if (result.error) result = await run(BOOKING_COLUMNS);

  return result;
}

/** sessionStorage key that remembers a booking was verified (OTP page). */
export function verifiedStorageKey(bookingId: string) {
  return `rs-verified-${bookingId}`;
}

function readVerified(bookingId: string) {
  try {
    return window.sessionStorage.getItem(verifiedStorageKey(bookingId)) === '1';
  } catch {
    return false;
  }
}

/** Public booking reference shown to the customer (derived from the row id). */
export function bookingReference(id: string) {
  return `RS-${id.replace(/-/g, '').slice(0, 8).toUpperCase()}`;
}

function parseLocalDate(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function toLocalIso(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function dayLabel(value: string | null) {
  if (!value) return 'To be confirmed';

  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);

  if (value === toLocalIso(today)) return 'Today';
  if (value === toLocalIso(tomorrow)) return 'Tomorrow';

  return parseLocalDate(value).toLocaleDateString('en-IN', {
    weekday: 'short',
  });
}

function formatDate(value: string | null) {
  if (!value) return '';

  return parseLocalDate(value).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/** "Preferred slot: Today (2-4 PM)" -> "2 – 4 PM" */
function parseSlot(description: string | null, fallbackTime: string | null) {
  const match = description?.match(/Preferred slot:\s*.+?\s*\((.+?)\)/);

  if (match) return match[1].replace('-', ' – ');
  if (fallbackTime) return fallbackTime.slice(0, 5);
  return 'To be confirmed';
}

/** "Preferred worker: Name (ID: <uuid>)" -> uuid */
export function parseWorkerId(description: string | null) {
  const match = description?.match(
    /Preferred worker:.*\(ID:\s*([0-9a-fA-F-]{36})\)/,
  );
  return match ? match[1] : '';
}

/** Text the customer wrote (before the system notes we append). */
function parseUserNote(description: string | null) {
  if (!description) return '';

  return description
    .split('\n\n')
    .filter(
      (part) =>
        !/^(Preferred slot:|Service type:|Preferred worker:)/.test(part.trim()),
    )
    .join('\n\n')
    .trim();
}

function statusMessage(status: string) {
  switch (status) {
    case 'assigned':
      return { title: 'Worker assigned', text: 'Your worker has been confirmed.' };
    case 'in_progress':
      return { title: 'Service in progress', text: 'Your worker is on the job.' };
    case 'completed':
      return { title: 'Service completed', text: 'This booking is complete.' };
    case 'cancelled':
      return { title: 'Booking cancelled', text: 'This booking was cancelled.' };
    case 'coordinating':
      return {
        title: 'Cooperative coordinating',
        text: 'Your cooperative is arranging a worker.',
      };
    default:
      return {
        title: 'Assigning Worker...',
        text: 'This may take a few moments',
      };
  }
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

function ServiceImage({ src, alt }: { src?: string; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="grid h-full w-full place-items-center bg-gradient-to-br from-[#DCE9FB] to-[#F2F6FC] text-[#0B57D0]">
        <LayoutGrid size={40} />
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

function WorkerAvatar({ worker }: { worker: Worker }) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="grid h-[104px] w-[104px] shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-[#DCE9FB] to-[#F2F6FC] text-4xl font-extrabold text-[#0B57D0] ring-4 ring-[#E4ECF9]">
      {worker.avatar_url && !failed ? (
        <img
          src={worker.avatar_url}
          alt=""
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        (worker.display_name || 'W').trim().slice(0, 1).toUpperCase()
      )}
    </div>
  );
}

function LocationMap({
  live,
  workerInitial,
}: {
  live: boolean;
  workerInitial: string;
}) {
  return (
    <div className="relative h-[190px] overflow-hidden rounded-xl bg-[#EEF2F8]">
      <svg
        aria-hidden="true"
        viewBox="0 0 640 190"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
      >
        <rect width="640" height="190" fill="#EEF2F8" />
        <g fill="#DCE6F5">
          <rect x="20" y="14" width="110" height="60" rx="6" />
          <rect x="170" y="10" width="130" height="50" rx="6" />
          <rect x="430" y="18" width="150" height="62" rx="6" />
          <rect x="30" y="116" width="100" height="56" rx="6" />
          <rect x="360" y="124" width="120" height="50" rx="6" />
        </g>
        <path
          d="M250 0 C 300 50, 360 70, 400 110 S 500 170, 640 160 L 640 190 L 410 190 C 360 140, 300 110, 230 60 Z"
          fill="#B9D3F2"
        />
        <g stroke="#FFFFFF" strokeWidth="9" strokeLinecap="round" fill="none">
          <path d="M-10 96 L 650 70" />
          <path d="M200 -10 L 230 200" />
          <path d="M470 -10 L 450 200" />
        </g>
        <path
          d="M110 70 C 200 90, 300 110, 420 100"
          stroke="#2F6FE4"
          strokeWidth="3"
          strokeDasharray="7 7"
          fill="none"
        />
      </svg>

      <span
        className={`absolute left-4 top-3 inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-sm font-bold shadow ${
          live ? 'text-[#0B2A5B]' : 'text-[#64748B]'
        }`}
      >
        <span
          className={`h-2.5 w-2.5 rounded-full ${
            live ? 'bg-[#0B57D0]' : 'bg-[#94A3B8]'
          }`}
        />
        {live ? 'Live' : 'Waiting'}
      </span>

      <span className="absolute left-[14%] top-[26%] grid h-12 w-12 place-items-center rounded-full border-[3px] border-[#0B3C91] bg-white text-base font-extrabold text-[#0B3C91] shadow-lg">
        {workerInitial}
      </span>

      <span className="absolute left-[64%] top-[46%] grid h-12 w-12 -translate-x-1/2 place-items-center rounded-full bg-[#0B57D0]/20">
        <span className="h-5 w-5 rounded-full border-[3px] border-white bg-[#0B57D0] shadow" />
      </span>

      <div className="absolute right-3 top-3 flex max-w-[210px] items-center gap-2.5 rounded-xl bg-white px-3 py-2 shadow-lg">
        <Navigation
          size={22}
          className="shrink-0 text-[#0B57D0]"
          fill="currentColor"
        />
        <p className="text-[13px] font-semibold leading-4 text-[#0F172A]">
          {live
            ? 'Worker is on the way'
            : 'Live tracking starts when your worker is on the way'}
        </p>
      </div>
    </div>
  );
}

function CancelledIllustration() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 380 210"
      className="mx-auto h-[190px] w-auto"
    >
      <path
        d="M58 160 C 36 96, 112 22, 196 30 S 340 64, 330 134 S 206 196, 120 186 S 72 184 58 160Z"
        fill="#EAF0FC"
      />
      {/* shoulders and overalls */}
      <path d="M118 210 C 118 156, 150 134, 184 134 S 250 156, 250 210 Z" fill="#4C8DEB" />
      <path d="M150 210 L 156 164 Q 184 152 212 164 L 218 210 Z" fill="#17469B" />
      <circle cx="184" cy="184" r="9" fill="#FFFFFF" />
      {/* neck and head */}
      <rect x="172" y="112" width="24" height="28" rx="9" fill="#F2BF98" />
      <ellipse cx="184" cy="92" rx="31" ry="35" fill="#F8D2B0" />
      {/* cap */}
      <path d="M151 86 C 151 50, 217 50, 217 86 Z" fill="#2F6FE4" />
      <path d="M204 84 q 32 -4 38 9 q -22 5 -40 0 z" fill="#2F6FE4" />
      {/* sad face */}
      <path d="M168 98 q6 5 12 0" stroke="#3B2A20" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <path d="M190 98 q6 5 12 0" stroke="#3B2A20" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <path d="M176 119 q8 -7 16 0" stroke="#3B2A20" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      {/* cancelled badge */}
      <circle cx="274" cy="74" r="34" fill="#EF4444" />
      <path d="M260 60 L 288 88 M288 60 L 260 88" stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" />
      {/* sparks */}
      <g stroke="#1D4ED8" strokeWidth="3.5" strokeLinecap="round">
        <path d="M318 26 L 326 42" />
        <path d="M334 22 L 348 32" />
        <path d="M340 44 L 354 48" />
      </g>
    </svg>
  );
}

function CancelledView({
  serviceName,
  reason,
  cancelledBy,
}: {
  serviceName: string;
  reason: string;
  cancelledBy: string;
}) {
  const navigate = useNavigate();

  const message =
    cancelledBy === 'worker'
      ? 'Unfortunately, the worker has cancelled the service from their end.'
      : cancelledBy === 'customer'
        ? 'You cancelled this service request.'
        : 'Unfortunately, this service request has been cancelled.';

  const findAnother = () =>
    navigate(
      serviceName
        ? `/customer/services?q=${encodeURIComponent(serviceName)}`
        : '/customer/services',
    );

  return (
    <div className="bg-[#EEF2FA]">
      <div className="mx-auto w-full max-w-[1000px] px-4 py-6 sm:px-8">
        <section className="rounded-2xl border border-[#E4EBF6] bg-white p-5 shadow-sm sm:p-8">
          <CancelledIllustration />

          <h1 className="mt-2 text-center font-display text-[36px] font-extrabold leading-10 text-[#0B1B3A] sm:text-[44px] sm:leading-[48px]">
            Service <span className="text-[#E5383B]">Cancelled</span>
          </h1>
          <p className="mx-auto mt-2 max-w-xl text-center text-base font-medium text-[#1E293B]">
            {message}
          </p>

          <div className="mt-6 flex items-start gap-4 rounded-xl bg-[#E4ECFB] px-5 py-4">
            <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#0B3C91] text-white">
              <Info size={22} />
            </span>
            <div>
              <p className="text-lg font-extrabold text-[#0B1B3A]">
                Reason (if provided):
              </p>
              <p className="mt-0.5 text-base text-[#1E293B]">
                {reason || 'No reason was provided.'}
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-3 md:grid-cols-3">
            <button
              type="button"
              onClick={findAnother}
              className="flex min-h-14 items-center justify-center gap-3 rounded-xl bg-[#0B57D0] px-5 py-3 text-lg font-bold text-white shadow-md shadow-[#0B57D0]/25 transition hover:bg-[#0A49AE]"
            >
              <Search size={22} /> Find Another Worker
            </button>

            <button
              type="button"
              onClick={() => navigate('/customer')}
              className="flex min-h-14 items-center justify-center gap-3 rounded-xl border-2 border-[#9FC0F0] bg-white px-5 py-3 text-lg font-bold text-[#0B2A5B] transition hover:bg-[#EAF1FB]"
            >
              <Home size={22} fill="currentColor" /> Go to Home
            </button>

            <button
              type="button"
              onClick={() => navigate('/customer/complaints')}
              className="flex min-h-14 items-center justify-center gap-3 rounded-xl border-2 border-[#9FC0F0] bg-white px-5 py-3 text-lg font-bold text-[#0B2A5B] transition hover:bg-[#EAF1FB]"
            >
              <Headphones size={22} /> Contact Support
            </button>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[#E4ECFB] px-5 py-4">
            <div className="flex items-center gap-4">
              <ShieldCheck
                size={40}
                className="shrink-0 text-[#0B3C91]"
                fill="none"
              />
              <p className="text-sm leading-6 text-[#1E293B] sm:text-base">
                <strong>Your safety and satisfaction are our priority</strong>.
                <br />
                Feel free to reach out if you need any help.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <img
                src={logoImage}
                alt="Rozgar Setu logo"
                className="h-14 w-14 rounded-xl object-contain"
              />
              <span className="text-lg font-extrabold tracking-wide text-[#0B2A5B]">
                ROZGAR <span className="text-[#0B57D0]">SETU</span>
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export function CustomerBookingConfirmed() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const bookingId = searchParams.get('id') ?? '';
  const stateWorker = (location.state as { worker?: Worker } | null)?.worker;

  const [booking, setBooking] = useState<BookingRow | null>(null);
  const [loading, setLoading] = useState(Boolean(bookingId));
  const [loadError, setLoadError] = useState('');

  const [worker, setWorker] = useState<Worker | null>(stateWorker ?? null);
  const [copied, setCopied] = useState(false);

  /* Load the saved booking (so a refresh or a shared link still works) */
  useEffect(() => {
    const client = supabase;

    if (!bookingId) {
      setLoading(false);
      return;
    }

    if (!client || !user) {
      setLoading(false);
      setLoadError('Please log in again to view this booking.');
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

  /* Keep the status fresh: a worker may cancel while the customer is here */
  const bookingStatus = booking?.status;

  useEffect(() => {
    if (!bookingId || !user || !bookingStatus) return;
    if (bookingStatus === 'cancelled' || bookingStatus === 'completed') return;

    const timer = window.setInterval(() => {
      void (async () => {
        const { data, error } = await fetchBooking(bookingId, user.id);
        if (!error && data) setBooking(data);
      })();
    }, 15000);

    return () => window.clearInterval(timer);
  }, [bookingId, user, bookingStatus]);

  /* Load the preferred worker named in the booking */
  const workerId = useMemo(
    () => parseWorkerId(booking?.description ?? null),
    [booking?.description],
  );

  useEffect(() => {
    const client = supabase;
    if (!client || !workerId) return;

    let cancelled = false;

    const query = async (columns: string) => {
      const { data, error } = await client
        .from('public_worker_profiles')
        .select(columns)
        .eq('id', workerId)
        .maybeSingle();

      return { data: data as unknown as Worker | null, error };
    };

    void (async () => {
      try {
        let result = await query(EXTENDED_COLUMNS);
        if (result.error) result = await query(BASE_COLUMNS);

        if (!cancelled && !result.error && result.data) {
          setWorker(result.data);
        }
      } catch (err) {
        console.error('Unable to load worker:', err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [workerId]);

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

  const copyReference = async () => {
    if (!booking) return;

    try {
      await navigator.clipboard.writeText(bookingReference(booking.id));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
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

  /* --------------------------- Cancelled --------------------------- */

  if (booking.status === 'cancelled') {
    return (
      <CancelledView
        serviceName={catalogEntry?.name || serviceKey}
        reason={(booking.cancellation_reason ?? '').trim()}
        cancelledBy={(booking.cancelled_by ?? '').trim().toLowerCase()}
      />
    );
  }

  /* ----------------------------- Page ------------------------------ */

  const status = statusMessage(booking.status);
  const isVerified =
    readVerified(booking.id) ||
    Boolean((location.state as { verified?: boolean } | null)?.verified);
  const assigned = ['assigned', 'in_progress', 'completed'].includes(
    booking.status,
  );
  const live = booking.status === 'in_progress';

  const fullLocation = [booking.address, booking.area, booking.city]
    .filter(Boolean)
    .join(', ');

  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    fullLocation,
  )}`;

  const price = worker?.hourly_rate ?? catalogEntry?.price ?? null;
  const priceSuffix = worker?.hourly_rate != null ? '/hr' : 'onwards';

  const userNote = parseUserNote(booking.description);
  const serviceName = catalogEntry?.name || serviceKey || booking.title;

  const ratingText =
    worker?.rating != null ? worker.rating.toFixed(1) : catalogEntry?.rating;
  const reviewsText =
    worker?.review_count != null
      ? String(worker.review_count)
      : catalogEntry?.reviews;

  return (
    <div className="bg-[#EEF2FA]">
      <div className="mx-auto w-full max-w-[1366px] space-y-5 px-4 py-5 sm:px-8">
        {/* ------------------------- Header band ------------------------ */}
        <div className="grid items-center gap-4 rounded-2xl bg-gradient-to-r from-[#E1EAF9] via-[#EAF1FC] to-[#E1EAF9] p-4 shadow-sm sm:p-5 lg:grid-cols-[minmax(0,1fr)_auto_auto]">
          <div className="flex items-center gap-4">
            <span className="grid h-[72px] w-[72px] shrink-0 place-items-center rounded-full bg-[#0B3C91] text-white shadow-lg">
              <Check size={40} strokeWidth={3.5} />
            </span>

            <div className="min-w-0">
              <h1 className="font-display text-[28px] font-extrabold leading-8 text-[#0B1B3A] sm:text-[34px] sm:leading-9">
                Booking Confirmed!
              </h1>
              <p className="mt-1 text-sm font-medium text-[#1E293B] sm:text-base">
                Your service request has been successfully booked.
              </p>
            </div>
          </div>

          <div className="lg:border-l lg:border-[#9FB3D6] lg:pl-8">
            <p className="text-center text-sm font-bold text-[#0B1B3A]">
              Booking ID
            </p>
            <button
              type="button"
              onClick={() => void copyReference()}
              aria-label="Copy booking ID"
              className="mt-1.5 flex items-center justify-center gap-3 rounded-full bg-[#D5E1F5] px-6 py-2.5 text-lg font-extrabold tracking-wide text-[#0B2A5B] transition hover:bg-[#C8D8F1] sm:text-xl"
            >
              {bookingReference(booking.id)}
              {copied ? (
                <Check size={20} className="text-[#14663A]" />
              ) : (
                <Copy size={20} />
              )}
            </button>
            <p className="mt-1 h-4 text-center text-xs font-semibold text-[#14663A]">
              {copied ? 'Copied!' : ''}
            </p>
          </div>

          {!assigned && (
            <p
              className="hidden max-w-[240px] -rotate-6 text-center text-[26px] leading-7 text-[#0B3C91] xl:block"
              style={{
                fontFamily: "'Caveat', 'Segoe Script', 'Comic Sans MS', cursive",
              }}
            >
              We&rsquo;re finding your assigned worker...
            </p>
          )}
        </div>

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          {/* ------------------------ Left column ------------------------ */}
          <div className="min-w-0 space-y-5">
            <Panel className="p-4">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#0B1B3A]">
                <MapPin size={18} fill="currentColor" /> Live Location
              </h2>
              <LocationMap
                live={live}
                workerInitial={(worker?.display_name || 'W')
                  .trim()
                  .slice(0, 1)
                  .toUpperCase()}
              />
            </Panel>

            <Panel className="overflow-hidden">
              <div className="flex items-center gap-3 bg-[#0B2A5B] px-5 py-3.5 text-lg font-bold text-white">
                <CalendarDays size={22} /> Booking Details
              </div>

              <div className="grid gap-4 p-4 md:grid-cols-[minmax(0,1.6fr)_1fr_1fr_0.8fr] md:items-center">
                <div className="flex gap-4">
                  <div className="relative h-[110px] w-[150px] shrink-0 overflow-hidden rounded-xl bg-[#EAF1FB]">
                    <ServiceImage src={catalogEntry?.image} alt={serviceName} />
                    <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-[#14A56A] px-2.5 py-0.5 text-[11px] font-bold text-white">
                      <CheckCircle2 size={12} />
                      {worker?.is_verified ? 'Verified' : 'Local'}
                    </span>
                  </div>

                  <div className="min-w-0">
                    <h3 className="text-xl font-extrabold text-[#0B1B3A]">
                      {serviceName}
                    </h3>
                    {userNote && (
                      <p className="mt-1 line-clamp-2 text-sm leading-5 text-[#334155]">
                        {userNote}
                      </p>
                    )}
                    {ratingText && (
                      <p className="mt-2 flex items-center gap-1.5 text-sm">
                        <Star
                          size={15}
                          className="text-[#F5A300]"
                          fill="currentColor"
                        />
                        <span className="font-bold text-[#0F172A]">
                          {ratingText}
                        </span>
                        {reviewsText && (
                          <span className="text-[#475569]">
                            ({reviewsText} reviews)
                          </span>
                        )}
                      </p>
                    )}
                  </div>
                </div>

                <div className="text-center md:border-l md:border-[#E4EBF6] md:px-3">
                  <CalendarDays size={26} className="mx-auto text-[#0B2A5B]" />
                  <p className="mt-1 text-sm font-bold text-[#0B1B3A]">
                    Service Date
                  </p>
                  <p className="text-base font-extrabold text-[#0B1B3A]">
                    {dayLabel(booking.preferred_date)}
                  </p>
                  {booking.preferred_date && (
                    <p className="text-xs text-[#475569]">
                      ({formatDate(booking.preferred_date)})
                    </p>
                  )}
                </div>

                <div className="text-center md:border-l md:border-[#E4EBF6] md:px-3">
                  <Clock3 size={26} className="mx-auto text-[#0B2A5B]" />
                  <p className="mt-1 text-sm font-bold text-[#0B1B3A]">
                    Time Slot
                  </p>
                  <p className="text-base font-extrabold text-[#0B1B3A]">
                    {parseSlot(booking.description, booking.preferred_time)}
                  </p>
                </div>

                <div className="text-center md:border-l md:border-[#E4EBF6] md:px-3">
                  {price != null ? (
                    <>
                      <p className="text-[32px] font-extrabold leading-9 text-[#0B1B3A]">
                        ₹{price}
                      </p>
                      <p className="text-sm font-semibold text-[#475569]">
                        {priceSuffix}
                      </p>
                    </>
                  ) : (
                    <p className="text-sm font-semibold text-[#475569]">
                      Price to be confirmed
                    </p>
                  )}
                </div>
              </div>

              <div className="mx-4 mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#E9F0FC] px-4 py-3.5">
                <div className="flex items-center gap-3">
                  <MapPin
                    size={26}
                    className="shrink-0 text-[#0B2A5B]"
                    fill="currentColor"
                  />
                  <div>
                    <p className="text-base font-bold text-[#0B1B3A]">
                      Service Location
                    </p>
                    <p className="text-sm text-[#334155]">
                      {fullLocation || 'Not provided'}
                    </p>
                  </div>
                </div>

                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-[#9FB3D6] bg-white px-5 py-2 text-sm font-bold text-[#0B2A5B] transition hover:bg-[#EAF1FB]"
                >
                  View Map <ArrowRight size={16} />
                </a>
              </div>
            </Panel>

            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => navigate('/customer')}
                className="rounded-full bg-[#0B57D0] px-6 py-3 text-sm font-bold text-white shadow-md shadow-[#0B57D0]/25 transition hover:bg-[#0A49AE]"
              >
                View my requests
              </button>
              <Link
                to="/customer/services"
                className="rounded-full border-2 border-[#0B2A5B] bg-white px-6 py-3 text-center text-sm font-bold text-[#0B2A5B] transition hover:bg-[#EAF1FB]"
              >
                Book another service
              </Link>
            </div>
          </div>

          {/* ------------------------ Right column ----------------------- */}
          <aside className="space-y-5 lg:sticky lg:top-[98px]">
            <Panel className="overflow-hidden">
              <div className="flex items-center gap-2.5 bg-[#0B2A5B] px-5 py-3 text-[15px] font-bold text-white">
                <User size={18} fill="currentColor" />
                {assigned ? 'Assigned Worker' : 'Preferred Worker'}
              </div>

              <div className="p-4">
                {worker ? (
                  <div className="flex items-center gap-4">
                    <WorkerAvatar worker={worker} />

                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-lg font-extrabold text-[#0B1B3A]">
                        <span className="truncate">
                          {worker.display_name || 'Worker'}
                        </span>
                        {worker.is_verified && (
                          <span className="rounded-full bg-[#DCE9FB] px-2.5 py-0.5 text-xs font-bold text-[#0B3C91]">
                            Verified
                          </span>
                        )}
                      </p>

                      {ratingText && worker.rating != null && (
                        <p className="mt-1 flex items-center gap-1.5 text-sm">
                          <Star
                            size={14}
                            className="text-[#F5A300]"
                            fill="currentColor"
                          />
                          <span className="font-bold">{ratingText}</span>
                          {reviewsText && (
                            <span className="text-[#475569]">
                              ({reviewsText} reviews)
                            </span>
                          )}
                        </p>
                      )}

                      {worker.experience_years != null && (
                        <p className="mt-1 text-sm text-[#334155]">
                          {worker.experience_years}+ Years Experience
                        </p>
                      )}

                      <p className="mt-1 flex items-center gap-1.5 text-sm text-[#334155]">
                        <MapPin size={14} className="shrink-0 text-[#0B2A5B]" />
                        {[worker.area, worker.city].filter(Boolean).join(', ') ||
                          'Location not listed'}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="py-4 text-center text-sm text-[#475569]">
                    {workerId
                      ? 'Loading worker details...'
                      : 'Your cooperative will assign a worker for this booking.'}
                  </p>
                )}

                <div className="mt-4 flex items-center gap-3 rounded-xl bg-[#E9F0FC] px-4 py-3">
                  {assigned ? (
                    <CheckCircle2
                      size={26}
                      className="shrink-0 text-[#14A56A]"
                    />
                  ) : (
                    <Clock3 size={26} className="shrink-0 text-[#0B57D0]" />
                  )}
                  <div>
                    <p className="text-sm font-bold text-[#0B1B3A]">
                      {status.title}
                    </p>
                    <p className="text-xs text-[#475569]">{status.text}</p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  {worker ? (
                    <Link
                      to={`/workers/${worker.id}`}
                      className="flex min-h-11 items-center justify-center gap-2 rounded-full border-2 border-[#0B2A5B] bg-white px-4 py-2 text-[15px] font-bold text-[#0B2A5B] transition hover:bg-[#EAF1FB]"
                    >
                      <MessageCircle size={17} fill="currentColor" /> Chat
                    </Link>
                  ) : (
                    <span className="flex min-h-11 cursor-not-allowed items-center justify-center gap-2 rounded-full border-2 border-[#CBD5E1] px-4 py-2 text-[15px] font-bold text-[#94A3B8]">
                      <MessageCircle size={17} fill="currentColor" /> Chat
                    </span>
                  )}

                  <button
                    type="button"
                    disabled
                    title="Phone numbers are not shared on public profiles"
                    className="flex min-h-11 cursor-not-allowed items-center justify-center gap-2 rounded-full border-2 border-[#CBD5E1] px-4 py-2 text-[15px] font-bold text-[#94A3B8]"
                  >
                    <Phone size={17} fill="currentColor" /> Call
                  </button>
                </div>
              </div>
            </Panel>

            <Panel className="p-4">
              <div className="flex items-center gap-3 rounded-xl bg-[#DCE9FB] px-4 py-3.5">
                <ShieldCheck
                  size={34}
                  className="shrink-0 text-[#0B3C91]"
                  fill="currentColor"
                  stroke="white"
                />
                <div>
                  <p className="text-sm font-bold text-[#0B1B3A]">Safety First</p>
                  <p className="text-xs text-[#475569]">
                    Your safety is our priority
                  </p>
                </div>
              </div>

              {isVerified ? (
                <>
                  <div className="mt-3 flex min-h-12 w-full items-center justify-center gap-3 rounded-xl bg-[#E6F6EC] px-5 py-3 text-lg font-bold text-[#14663A]">
                    <CheckCircle2 size={22} /> Booking verified
                  </div>

                  <Link
                    to={`/customer/payment?id=${booking.id}`}
                    className="mt-3 flex min-h-12 w-full items-center justify-center gap-3 rounded-xl bg-[#0B57D0] px-5 py-3 text-lg font-bold text-white shadow-md shadow-[#0B57D0]/25 transition hover:bg-[#0A49AE]"
                  >
                    Proceed to payment <ArrowRight size={22} />
                  </Link>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    navigate(`/customer/verify-otp?id=${booking.id}`)
                  }
                  className="mt-3 flex min-h-12 w-full items-center justify-center gap-3 rounded-xl bg-[#0B57D0] px-5 py-3 text-lg font-bold text-white shadow-md shadow-[#0B57D0]/25 transition hover:bg-[#0A49AE]"
                >
                  OTP Verification <ArrowRight size={22} />
                </button>
              )}
            </Panel>
          </aside>
        </div>
      </div>
    </div>
  );
}