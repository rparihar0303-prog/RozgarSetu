import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Droplets,
  Headphones,
  Loader2,
  MapPin,
  Radio,
  Search,
  Star,
  Trophy,
  UserRound,
  Wallet,
  Wrench,
  X,
  Zap,
} from 'lucide-react';

import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { money } from '../shared';

/* ================================================================== */
/* Online / offline status (shared by the navbar and the home page)    */
/* ================================================================== */

type WorkerStatus = {
  isOnline: boolean;
  loading: boolean;
  busy: boolean;
  message: string;
  error: string;
  lastUpdate: string | null;
  toggle: () => void;
};

const WorkerStatusContext = createContext<WorkerStatus | null>(null);

export function useWorkerStatus(): WorkerStatus {
  const context = useContext(WorkerStatusContext);

  if (!context) {
    throw new Error('useWorkerStatus must be used inside WorkerStatusProvider');
  }

  return context;
}

const GEO_MESSAGES: Record<number, string> = {
  1: 'Please allow location permission in your browser.',
  2: 'Your current location is unavailable. Please try again.',
  3: 'Location request timed out. Please try again.',
};

function errorText(error: unknown, fallback: string) {
  if (error && typeof error === 'object') {
    const code = (error as { code?: number }).code;
    if (typeof code === 'number' && GEO_MESSAGES[code]) return GEO_MESSAGES[code];

    const message = (error as { message?: string }).message;
    if (message) return message;
  }

  return fallback;
}

export function WorkerStatusProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();

  const [isOnline, setIsOnline] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [lastUpdate, setLastUpdate] = useState<string | null>(null);

  const workerId = user?.id;

  useEffect(() => {
    const client = supabase;
    let cancelled = false;

    if (!client || !workerId) {
      setLoading(false);
      return;
    }

    void (async () => {
      try {
        const { data, error: queryError } = await client
          .from('worker_profiles')
          .select('is_online, current_location_updated_at')
          .eq('user_id', workerId)
          .maybeSingle();

        if (cancelled) return;

        if (queryError) {
          console.error('Availability loading failed:', queryError);
          setError('Unable to load your availability status.');
        } else if (data) {
          setIsOnline(Boolean(data.is_online));
          setLastUpdate(data.current_location_updated_at ?? null);
        }
      } catch (err) {
        console.error('Availability loading failed:', err);
        if (!cancelled) setError('Unable to load your availability status.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [workerId]);

  const setOnline = useCallback(
    async (next: boolean) => {
      const client = supabase;
      if (!client || !workerId || busy) return;

      setBusy(true);
      setError('');
      setMessage('');

      try {
        if (next) {
          if (!navigator.geolocation) {
            setError('GPS is not supported by this browser.');
            return;
          }

          const position = await new Promise<GeolocationPosition>(
            (resolve, reject) =>
              navigator.geolocation.getCurrentPosition(resolve, reject, {
                enableHighAccuracy: true,
                timeout: 15000,
                maximumAge: 0,
              }),
          );

          const { error: rpcError } = await client.rpc('update_worker_location', {
            p_latitude: position.coords.latitude,
            p_longitude: position.coords.longitude,
            p_is_online: true,
          });

          if (rpcError) throw rpcError;

          setIsOnline(true);
          setLastUpdate(new Date().toISOString());
          setMessage('You are now online and available for service requests.');
        } else {
          const { error: rpcError } = await client.rpc('update_worker_location', {
            p_latitude: null,
            p_longitude: null,
            p_is_online: false,
          });

          if (rpcError) throw rpcError;

          setIsOnline(false);
          setMessage('You are now offline.');
        }
      } catch (err) {
        console.error('Status update failed:', err);
        setError(errorText(err, 'Unable to update your status.'));
      } finally {
        setBusy(false);
      }
    },
    [workerId, busy],
  );

  const value = useMemo<WorkerStatus>(
    () => ({
      isOnline,
      loading,
      busy,
      message,
      error,
      lastUpdate,
      toggle: () => void setOnline(!isOnline),
    }),
    [isOnline, loading, busy, message, error, lastUpdate, setOnline],
  );

  return (
    <WorkerStatusContext.Provider value={value}>
      {children}
    </WorkerStatusContext.Provider>
  );
}

/* ================================================================== */
/* Helpers                                                             */
/* ================================================================== */

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function startOfWeek(date: Date) {
  const result = new Date(date);
  const offset = (result.getDay() + 6) % 7; // Monday = 0
  result.setHours(0, 0, 0, 0);
  result.setDate(result.getDate() - offset);
  return result;
}

function weekValues(
  records: { created_at: string; amount: number }[],
  weekStart: Date,
) {
  const values = Array<number>(7).fill(0);
  const start = weekStart.getTime();

  for (const record of records) {
    const time = new Date(record.created_at).getTime();
    if (Number.isNaN(time)) continue;

    const index = Math.floor((time - start) / 86_400_000);
    if (index >= 0 && index < 7) values[index] += record.amount;
  }

  return values;
}

function timeAgo(iso: string) {
  const minutes = Math.max(
    0,
    Math.round((Date.now() - new Date(iso).getTime()) / 60000),
  );

  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;

  const days = Math.round(hours / 24);
  return `${days} day${days > 1 ? 's' : ''} ago`;
}

function formatDateTime(iso: string | null | undefined) {
  if (!iso) return '—';

  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';

  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();

  const time = date
    .toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })
    .replace(/\b(am|pm)\b/i, (m) => m.toUpperCase());

  return sameDay
    ? `Today, ${time}`
    : `${date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}, ${time}`;
}

function compactRupees(value: number) {
  if (value >= 1000) {
    const k = value / 1000;
    return `₹${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return `₹${Math.round(value)}`;
}

function niceMax(max: number) {
  if (max <= 0) return 1000;

  const power = 10 ** Math.floor(Math.log10(max));
  const n = max / power;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;

  return step * power;
}

function hoursBetween(start: string, end: string) {
  const toMinutes = (value: string) => {
    const [h, m] = value.split(':').map(Number);
    return h * 60 + (m || 0);
  };

  return Math.max(0, (toMinutes(end) - toMinutes(start)) / 60);
}

/* ================================================================== */
/* Types                                                               */
/* ================================================================== */

type BookingRow = {
  id: string;
  service_title: string | null;
  status: string;
  scheduled_start: string | null;
  agreed_amount: number | null;
  created_at: string;
};

type PaymentRow = {
  agreed_amount: number | null;
  amount_received: number | null;
  created_at: string;
};

type NearbyItem = {
  id: string;
  kind: 'request' | 'job';
  title: string;
  place: string;
  createdAt: string;
  icon: 'plumb' | 'electric' | 'other';
  details: { label: string; value: string }[];
};

type ServiceCategory = { id: string; name: string };

/* ================================================================== */
/* Small UI parts                                                      */
/* ================================================================== */

function Card({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border border-[#E4EBF6] bg-white shadow-[0_4px_18px_rgba(15,40,90,0.05)] ${className}`}
    >
      {children}
    </section>
  );
}

function Delta({ value, suffix = '' }: { value: number | null; suffix?: string }) {
  if (value == null || value === 0) return null;

  const up = value > 0;

  return (
    <span
      className={`inline-flex items-center gap-0.5 text-xs font-bold ${
        up ? 'text-[#14A56A]' : 'text-[#DC2626]'
      }`}
    >
      {up ? <ArrowUp size={12} /> : <ArrowDown size={12} />}
      {up ? '+' : ''}
      {value}
      {suffix}
    </span>
  );
}

function StatCard({
  icon,
  tint,
  value,
  label,
  delta,
}: {
  icon: ReactNode;
  tint: string;
  value: string;
  label: string;
  delta?: ReactNode;
}) {
  return (
    <Card className="flex items-center gap-4 p-4">
      <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl ${tint}`}>
        {icon}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="truncate text-[26px] font-extrabold leading-8 text-[#0B1B3A]">
            {value}
          </p>
          {delta}
        </div>
        <p className="text-sm text-[#475569]">{label}</p>
      </div>
    </Card>
  );
}

function NearbyIcon({ type }: { type: NearbyItem['icon'] }) {
  if (type === 'plumb') {
    return (
      <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-[#DDEBFB] text-[#1D4ED8]">
        <Droplets size={28} />
      </span>
    );
  }

  if (type === 'electric') {
    return (
      <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-[#E9E9EC] text-[#F5A300]">
        <Zap size={28} fill="currentColor" />
      </span>
    );
  }

  return (
    <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-[#DDEBFB] text-[#1D4ED8]">
      <Wrench size={26} />
    </span>
  );
}

function Skyline() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 520 190"
      preserveAspectRatio="xMaxYMax slice"
      className="pointer-events-none absolute bottom-0 right-0 h-full w-[62%] opacity-80"
    >
      <g fill="#C9D8EE">
        <rect x="250" y="70" width="34" height="120" />
        <rect x="290" y="40" width="30" height="150" />
        <rect x="326" y="86" width="44" height="104" />
        <rect x="380" y="30" width="26" height="160" />
        <rect x="412" y="76" width="40" height="114" />
        <rect x="458" y="56" width="30" height="134" />
      </g>
      <g fill="#8FB89C" opacity="0.7">
        <path d="M0 190 C 60 150, 120 140, 200 170 L 200 190 Z" />
        <path d="M330 190 C 380 160, 450 150, 520 176 L 520 190 Z" />
      </g>
    </svg>
  );
}

/* ================================================================== */
/* Activity chart                                                      */
/* ================================================================== */

function ActivityChart({ values }: { values: number[] }) {
  const width = 620;
  const height = 250;
  const padLeft = 46;
  const padRight = 18;
  const padTop = 34;
  const padBottom = 30;

  const maxValue = Math.max(...values, 0);
  const top = niceMax(maxValue);
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const x = (index: number) => padLeft + (plotW / 6) * index;
  const y = (value: number) => padTop + plotH - (value / top) * plotH;

  const highest = maxValue > 0 ? values.indexOf(maxValue) : -1;
  const [hovered, setHovered] = useState<number | null>(null);
  const active = hovered ?? (highest >= 0 ? highest : null);

  const line = values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  const area = `${x(0)},${y(0)} ${line} ${x(6)},${y(0)}`;

  const ticks = [0, 1, 2, 3, 4].map((i) => (top / 4) * i);

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full">
        <defs>
          <linearGradient id="worker-activity-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6C7FE8" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#6C7FE8" stopOpacity="0.03" />
          </linearGradient>
        </defs>

        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={y(tick)}
              y2={y(tick)}
              stroke="#E4EBF6"
              strokeWidth="1"
            />
            <text
              x={padLeft - 8}
              y={y(tick) + 4}
              textAnchor="end"
              fontSize="12"
              fill="#475569"
            >
              {tick === 0 ? '0' : compactRupees(tick).replace('₹', '')}
            </text>
          </g>
        ))}

        <polygon points={area} fill="url(#worker-activity-fill)" />
        <polyline
          points={line}
          fill="none"
          stroke="#4F6BD8"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />

        {values.map((value, index) => (
          <g key={DAY_LABELS[index]}>
            <circle
              cx={x(index)}
              cy={y(value)}
              r={active === index ? 6 : 4.5}
              fill="#FFFFFF"
              stroke="#4F6BD8"
              strokeWidth="2.5"
            />
            {/* larger invisible target for hover and touch */}
            <rect
              x={x(index) - plotW / 12}
              y={padTop}
              width={plotW / 6}
              height={plotH}
              fill="transparent"
              onMouseEnter={() => setHovered(index)}
              onMouseLeave={() => setHovered(null)}
              onTouchStart={() => setHovered(index)}
            />
            <text
              x={x(index)}
              y={height - 8}
              textAnchor="middle"
              fontSize="12"
              fill="#475569"
            >
              {DAY_LABELS[index]}
            </text>
          </g>
        ))}

        {active != null && values[active] > 0 && (
          <g>
            <rect
              x={x(active) - 34}
              y={y(values[active]) - 38}
              width="68"
              height="26"
              rx="13"
              fill="#16254F"
            />
            <text
              x={x(active)}
              y={y(values[active]) - 20}
              textAnchor="middle"
              fontSize="13"
              fontWeight="700"
              fill="#FFFFFF"
            >
              ₹{Math.round(values[active]).toLocaleString('en-IN')}
            </text>
          </g>
        )}
      </svg>

      {maxValue === 0 && (
        <p className="absolute inset-x-0 top-[42%] text-center text-sm font-medium text-[#64748B]">
          No earnings recorded for this week.
        </p>
      )}
    </div>
  );
}

/* ================================================================== */
/* Job details modal                                                   */
/* ================================================================== */

function DetailsModal({
  item,
  onClose,
  onBrowse,
}: {
  item: NearbyItem;
  onClose: () => void;
  onBrowse: () => void;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[#0B2A5B]/50 p-4"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 bg-gradient-to-r from-[#0B2A5B] to-[#16346E] p-5 text-white">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#CFE0FA]">
              {item.kind === 'request' ? 'Service request' : 'Job opening'}
            </p>
            <h2 className="mt-1 text-xl font-bold">{item.title}</h2>
            <p className="mt-1 text-sm text-[#DCE9FB]">
              {item.place} · Posted {timeAgo(item.createdAt)}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-white/80 hover:bg-white/10"
          >
            <X size={20} />
          </button>
        </div>

        <dl className="space-y-3 p-5">
          {item.details.map((detail) => (
            <div key={detail.label}>
              <dt className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                {detail.label}
              </dt>
              <dd className="mt-0.5 text-sm text-[#0F172A]">{detail.value}</dd>
            </div>
          ))}
        </dl>

        <div className="flex gap-3 border-t border-[#E4EBF6] p-4">
          <button
            type="button"
            onClick={onBrowse}
            className="flex-1 rounded-xl bg-[#0B2A5B] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#0B57D0]"
          >
            Browse all jobs
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#CBD5E1] px-4 py-3 text-sm font-bold text-[#334155] hover:bg-[#F4F7FC]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

/* ================================================================== */
/* Page                                                                */
/* ================================================================== */

export function WorkerHome() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const status = useWorkerStatus();

  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [weeklyHours, setWeeklyHours] = useState(0);
  const [rating, setRating] = useState<number | null>(null);
  const [loadingStats, setLoadingStats] = useState(true);
  const [statsError, setStatsError] = useState('');

  const [nearby, setNearby] = useState<NearbyItem[]>([]);
  const [loadingNearby, setLoadingNearby] = useState(true);
  const [nearbyError, setNearbyError] = useState('');
  const [selected, setSelected] = useState<NearbyItem | null>(null);

  const [chartRange, setChartRange] = useState<'this' | 'last'>('this');

  const workerCity = profile?.city?.trim() ?? '';
  const firstName = profile?.display_name?.trim().split(' ')[0] || 'there';

  const goTo = (section: string) =>
    navigate(section === 'overview' ? '/worker' : `/worker/${section}`);

  /* Bookings, earnings, schedule and rating */
  useEffect(() => {
    const client = supabase;

    if (!client || !user) {
      setLoadingStats(false);
      return;
    }

    let cancelled = false;

    void (async () => {
      setLoadingStats(true);
      setStatsError('');

      try {
        const [bookingResult, paymentResult, availabilityResult] =
          await Promise.all([
            client
              .from('bookings')
              .select('id, service_title, status, scheduled_start, agreed_amount, created_at')
              .eq('worker_id', user.id)
              .order('created_at', { ascending: false })
              .limit(300),
            client
              .from('payment_records')
              .select('agreed_amount, amount_received, created_at')
              .eq('worker_id', user.id),
            client
              .from('worker_availability')
              .select('start_time, end_time, available')
              .eq('worker_id', user.id),
          ]);

        if (cancelled) return;

        if (bookingResult.error || paymentResult.error) {
          console.error(
            'Dashboard data failed:',
            bookingResult.error ?? paymentResult.error,
          );
          setStatsError('Some of your dashboard numbers could not be loaded.');
        }

        setBookings((bookingResult.data ?? []) as BookingRow[]);
        setPayments((paymentResult.data ?? []) as PaymentRow[]);

        const hours = (availabilityResult.data ?? [])
          .filter((row) => row.available)
          .reduce(
            (sum, row) => sum + hoursBetween(String(row.start_time), String(row.end_time)),
            0,
          );
        setWeeklyHours(Math.round(hours * 10) / 10);

        // Rating is optional: it only exists if worker_profiles has a rating column.
        const ratingResult = await client
          .from('worker_profiles')
          .select('rating')
          .eq('user_id', user.id)
          .maybeSingle();

        if (!cancelled && !ratingResult.error) {
          const value = Number((ratingResult.data as { rating?: unknown } | null)?.rating);
          setRating(Number.isFinite(value) && value > 0 ? value : null);
        }
      } catch (err) {
        console.error('Dashboard data failed:', err);
        if (!cancelled) setStatsError('Some of your dashboard numbers could not be loaded.');
      } finally {
        if (!cancelled) setLoadingStats(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user]);

  /* Nearby requests: service requests in the worker's city, else open jobs */
  useEffect(() => {
    const client = supabase;

    if (!client || !user) {
      setLoadingNearby(false);
      return;
    }

    let cancelled = false;

    void (async () => {
      setLoadingNearby(true);
      setNearbyError('');

      try {
        let requestQuery = client
          .from('service_requests')
          .select(
            'id, title, description, city, area, address, urgency, preferred_date, preferred_time, budget_min, budget_max, created_at, category_id',
          )
          .in('status', ['awaiting_cooperative', 'coordinating'])
          .order('created_at', { ascending: false })
          .limit(3);

        if (workerCity) requestQuery = requestQuery.ilike('city', workerCity);

        const [requestResult, categoryResult] = await Promise.all([
          requestQuery,
          client.from('skill_categories').select('id, name'),
        ]);

        if (cancelled) return;

        if (!requestResult.error) {
          const categories = new Map(
            ((categoryResult.data ?? []) as ServiceCategory[]).map((c) => [c.id, c.name]),
          );

          setNearby(
            (requestResult.data ?? []).map((row) => {
              const categoryName = categories.get(row.category_id as string) ?? '';
              const lower = `${categoryName} ${row.title}`.toLowerCase();
              const budget =
                row.budget_min != null || row.budget_max != null
                  ? [row.budget_min, row.budget_max]
                      .filter((v) => v != null)
                      .map((v) => money(Number(v)))
                      .join(' – ')
                  : 'Not specified';

              return {
                id: String(row.id),
                kind: 'request' as const,
                title: String(row.title),
                place: [row.area, row.city].filter(Boolean).join(', ') || 'Location not listed',
                createdAt: String(row.created_at),
                icon: lower.includes('plumb')
                  ? 'plumb'
                  : lower.includes('electric')
                    ? 'electric'
                    : 'other',
                details: [
                  { label: 'Category', value: categoryName || '—' },
                  { label: 'Description', value: String(row.description ?? '—') },
                  { label: 'Address', value: String(row.address ?? '—') },
                  {
                    label: 'Preferred date & time',
                    value:
                      [row.preferred_date, row.preferred_time && String(row.preferred_time).slice(0, 5)]
                        .filter(Boolean)
                        .join(' at ') || '—',
                  },
                  { label: 'Budget', value: budget },
                  { label: 'Priority', value: String(row.urgency ?? 'normal') },
                ],
              };
            }),
          );
          return;
        }

        // The worker may not be allowed to read service requests: fall back to open jobs.
        console.error('Service requests unavailable, using jobs:', requestResult.error);

        let jobQuery = client
          .from('public_published_jobs')
          .select('id, title, city, description, wage_min, wage_max, employment_type, created_at')
          .order('created_at', { ascending: false })
          .limit(3);

        if (workerCity) jobQuery = jobQuery.ilike('city', workerCity);

        const jobResult = await jobQuery;
        if (cancelled) return;

        if (jobResult.error) throw jobResult.error;

        setNearby(
          (jobResult.data ?? []).map((row) => {
            const lower = String(row.title).toLowerCase();
            const wage =
              row.wage_min != null || row.wage_max != null
                ? [row.wage_min, row.wage_max]
                    .filter((v) => v != null)
                    .map((v) => money(Number(v)))
                    .join(' – ')
                : 'Not specified';

            return {
              id: String(row.id),
              kind: 'job' as const,
              title: String(row.title),
              place: String(row.city ?? 'Location not listed'),
              createdAt: String(row.created_at),
              icon: lower.includes('plumb')
                ? 'plumb'
                : lower.includes('electric')
                  ? 'electric'
                  : 'other',
              details: [
                { label: 'Description', value: String(row.description ?? '—') },
                { label: 'Wage', value: wage },
                {
                  label: 'Job type',
                  value: String(row.employment_type ?? '—').replace(/_/g, ' '),
                },
              ],
            };
          }),
        );
      } catch (err) {
        console.error('Nearby requests failed:', err);
        if (!cancelled) setNearbyError('Nearby requests could not be loaded.');
      } finally {
        if (!cancelled) setLoadingNearby(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, workerCity]);

  /* Derived numbers */
  const stats = useMemo(() => {
    const thisWeek = startOfWeek(new Date());
    const lastWeek = new Date(thisWeek);
    lastWeek.setDate(lastWeek.getDate() - 7);

    const completed = bookings.filter((b) => b.status === 'completed');

    const inWeek = (iso: string, start: Date) => {
      const time = new Date(iso).getTime();
      return time >= start.getTime() && time < start.getTime() + 7 * 86_400_000;
    };

    const completedDelta =
      completed.filter((b) => inWeek(b.created_at, thisWeek)).length -
      completed.filter((b) => inWeek(b.created_at, lastWeek)).length;

    const records = payments.map((p) => ({
      created_at: p.created_at,
      amount: Number(p.agreed_amount ?? 0),
    }));

    const thisValues = weekValues(records, thisWeek);
    const lastValues = weekValues(records, lastWeek);
    const thisTotal = thisValues.reduce((a, b) => a + b, 0);
    const lastTotal = lastValues.reduce((a, b) => a + b, 0);

    return {
      completedCount: completed.length,
      completedDelta,
      earnings: records.reduce((sum, r) => sum + r.amount, 0),
      earningsDeltaPct:
        lastTotal > 0 ? Math.round(((thisTotal - lastTotal) / lastTotal) * 100) : null,
      thisValues,
      lastValues,
      recentCompleted: completed
        .slice()
        .sort(
          (a, b) =>
            new Date(b.scheduled_start ?? b.created_at).getTime() -
            new Date(a.scheduled_start ?? a.created_at).getTime(),
        )
        .slice(0, 2),
    };
  }, [bookings, payments]);

  const chartValues = chartRange === 'this' ? stats.thisValues : stats.lastValues;

  return (
    <div className="space-y-4">
      {/* ------------------------- Hero + status ------------------------- */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <Card className="relative overflow-hidden bg-gradient-to-r from-[#E4ECF9] via-[#EDF3FC] to-[#E1EAF8]">
          <Skyline />

          <div className="relative grid min-h-[190px] items-center gap-2 p-6 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <div>
              <h1 className="font-display text-[34px] font-extrabold leading-10 text-[#0B1B3A] sm:text-[40px] sm:leading-[46px]">
                Work More. Earn More.
              </h1>
              <p className="mt-3 max-w-md text-[17px] leading-7 text-[#1E293B]">
                Be a part of RozgarSetu and get more job opportunities near you.
              </p>
            </div>

            <img
              src="/worker-hero.png"
              alt=""
              onError={(event) => {
                event.currentTarget.style.display = 'none';
              }}
              className="relative mx-auto hidden h-[180px] w-auto object-contain md:block"
            />
          </div>
        </Card>

        <Card className="flex flex-col justify-center p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold text-[#0B1B3A]">Your Status</h2>

              <div className="mt-3 flex items-center gap-3">
                <button
                  type="button"
                  role="switch"
                  aria-checked={status.isOnline}
                  aria-label="Toggle online status"
                  disabled={status.busy || status.loading}
                  onClick={status.toggle}
                  className={`relative h-8 w-[60px] shrink-0 rounded-full transition disabled:opacity-60 ${
                    status.isOnline ? 'bg-[#0B2A5B]' : 'bg-[#CBD5E1]'
                  }`}
                >
                  <span
                    className={`absolute top-1 grid h-6 w-6 place-items-center rounded-full bg-white shadow transition-all ${
                      status.isOnline ? 'left-[32px]' : 'left-1'
                    }`}
                  >
                    {status.busy && (
                      <Loader2 size={14} className="animate-spin text-[#0B2A5B]" />
                    )}
                  </span>
                </button>

                <span className="text-xl font-bold text-[#0B1B3A]">
                  {status.loading ? '…' : status.isOnline ? 'Online' : 'Offline'}
                </span>
              </div>
            </div>

            <Radio
              size={44}
              className={status.isOnline ? 'text-[#0B57D0]' : 'text-[#94A3B8]'}
              strokeWidth={1.8}
            />
          </div>

          <p className="mt-3 text-sm font-semibold leading-5 text-[#1E293B]">
            {status.isOnline
              ? 'You are receiving job requests in your area.'
              : 'Go online to receive job requests in your area.'}
          </p>

          {status.message && (
            <p role="status" className="mt-2 flex items-start gap-1.5 text-xs text-[#14663A]">
              <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
              {status.message}
            </p>
          )}

          {status.error && (
            <p role="alert" className="mt-2 flex items-start gap-1.5 text-xs text-[#9B1C1C]">
              <AlertCircle size={14} className="mt-0.5 shrink-0" />
              {status.error}
            </p>
          )}

          {status.lastUpdate && !status.error && (
            <p className="mt-2 text-[11px] text-[#64748B]">
              Location updated{' '}
              {new Date(status.lastUpdate).toLocaleTimeString('en-IN', {
                hour: 'numeric',
                minute: '2-digit',
              })}
            </p>
          )}
        </Card>
      </div>

      {statsError && (
        <p role="alert" className="rounded-xl bg-[#FDECEC] px-4 py-3 text-sm text-[#7F1D1D]">
          {statsError}
        </p>
      )}

      {/* ----------------------------- Stats ----------------------------- */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={<BriefcaseBusiness size={28} />}
          tint="bg-[#E4ECF9] text-[#0B2A5B]"
          value={loadingStats ? '—' : String(stats.completedCount)}
          label="Completed Jobs"
          delta={<Delta value={stats.completedDelta} />}
        />
        <StatCard
          icon={<Wallet size={28} />}
          tint="bg-[#E4ECF9] text-[#0B2A5B]"
          value={loadingStats ? '—' : money(stats.earnings)}
          label="Total Earnings"
          delta={<Delta value={stats.earningsDeltaPct} suffix="%" />}
        />
        <StatCard
          icon={<Star size={28} fill="currentColor" />}
          tint="bg-[#FFF3D6] text-[#F5A300]"
          value={loadingStats ? '—' : rating != null ? `${rating.toFixed(1)} / 5` : '—'}
          label={rating != null ? 'Worker Rating' : 'Worker Rating (no ratings yet)'}
        />
        <StatCard
          icon={<Clock3 size={28} />}
          tint="bg-[#E4ECF9] text-[#0B2A5B]"
          value={loadingStats ? '—' : `${weeklyHours} hrs`}
          label="Weekly Working Hours"
        />
      </div>

      {/* ------------------------ Nearby + activity ---------------------- */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2.5 text-lg font-extrabold text-[#0B1B3A]">
              <MapPin size={22} className="text-[#0B2A5B]" fill="currentColor" />
              Nearby Job Requests
            </h2>
            <button
              type="button"
              onClick={() => goTo('jobs')}
              className="flex items-center gap-1 text-sm font-bold text-[#0B57D0] hover:underline"
            >
              View All <ArrowRight size={15} />
            </button>
          </div>

          {loadingNearby ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-[#475569]">
              <Loader2 size={18} className="animate-spin text-[#0B57D0]" />
              Finding requests near you...
            </div>
          ) : nearbyError ? (
            <p role="alert" className="py-8 text-center text-sm text-[#9B1C1C]">
              {nearbyError}
            </p>
          ) : nearby.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm font-bold text-[#0B1B3A]">
                No nearby requests right now
              </p>
              <p className="mx-auto mt-1 max-w-[260px] text-xs leading-5 text-[#475569]">
                {workerCity
                  ? `New requests in ${workerCity} will appear here.`
                  : 'Add your city in your profile to see requests near you.'}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#E4EBF6]">
              {nearby.map((item) => (
                <li key={`${item.kind}-${item.id}`} className="flex items-center gap-3 py-3">
                  <NearbyIcon type={item.icon} />

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-base font-extrabold text-[#0B1B3A]">
                      {item.title}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-[#334155]">
                      <MapPin size={12} className="shrink-0 text-[#0B2A5B]" fill="currentColor" />
                      {item.place}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#64748B]">
                      <Clock3 size={12} className="shrink-0" />
                      Posted {timeAgo(item.createdAt)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelected(item)}
                    className="flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0B1B3A] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#0B57D0]"
                  >
                    View Details <ArrowRight size={15} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-4">
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2.5 text-lg font-extrabold text-[#0B1B3A]">
              <CalendarDays size={22} className="text-[#0B2A5B]" />
              Your Activity Overview
            </h2>

            <div className="relative">
              <select
                value={chartRange}
                onChange={(event) =>
                  setChartRange(event.target.value as 'this' | 'last')
                }
                aria-label="Chart period"
                className="appearance-none rounded-lg border border-[#DCE6F5] bg-white py-1.5 pl-3 pr-8 text-xs font-semibold text-[#263956] outline-none focus:border-[#0B57D0]"
              >
                <option value="this">This Week</option>
                <option value="last">Last Week</option>
              </select>
              <ChevronDown
                size={14}
                className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#475569]"
              />
            </div>
          </div>

          <ActivityChart values={chartValues} />
        </Card>
      </div>

      {/* ---------------- Recent jobs, quick actions, banner -------------- */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,1fr)]">
        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2.5 text-lg font-extrabold text-[#0B1B3A]">
              <CheckCircle2 size={24} className="text-[#0B2A5B]" />
              Recent Completed Jobs
            </h2>
            <button
              type="button"
              onClick={() => goTo('bookings')}
              className="flex items-center gap-1 text-sm font-bold text-[#0B57D0] hover:underline"
            >
              View All <ArrowRight size={15} />
            </button>
          </div>

          {loadingStats ? (
            <div className="flex items-center justify-center gap-2 py-8 text-sm text-[#475569]">
              <Loader2 size={18} className="animate-spin text-[#0B57D0]" />
              Loading...
            </div>
          ) : stats.recentCompleted.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#475569]">
              Completed jobs will appear here.
            </p>
          ) : (
            <ul className="space-y-3">
              {stats.recentCompleted.map((job) => (
                <li key={job.id} className="flex items-center gap-3">
                  <span className="grid h-[72px] w-[84px] shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#DCE9FB] to-[#F2F6FC] text-[#0B57D0]">
                    <Wrench size={30} />
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-base font-extrabold text-[#0B1B3A]">
                      {job.service_title || 'Service job'}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-[#334155]">
                      <CalendarDays size={12} className="shrink-0" />
                      {formatDateTime(job.scheduled_start ?? job.created_at)}
                    </p>
                  </div>

                  <div className="text-right">
                    <span className="inline-block rounded-full bg-[#DCE5F8] px-3 py-1 text-xs font-bold text-[#0B2A5B]">
                      Completed
                    </span>
                    {job.agreed_amount != null && (
                      <p className="mt-1.5 text-lg font-extrabold text-[#0B1B3A]">
                        {money(Number(job.agreed_amount))}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-4">
          <h2 className="mb-3 flex items-center gap-2.5 text-lg font-extrabold text-[#0B1B3A]">
            <Zap size={24} className="text-[#F5A300]" fill="currentColor" />
            Quick Actions
          </h2>

          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'Find Jobs', section: 'jobs', icon: <Search size={30} /> },
              { label: 'Update Profile', section: 'profile', icon: <UserRound size={30} /> },
              { label: 'Contact Support', section: 'complaints', icon: <Headphones size={30} /> },
            ].map((action) => (
              <button
                key={action.label}
                type="button"
                onClick={() => goTo(action.section)}
                className="flex h-[98px] flex-col items-center justify-center gap-2 rounded-2xl bg-[#E9EFFB] text-center text-xs font-semibold leading-4 text-[#263956] transition hover:-translate-y-0.5 hover:bg-[#DDE7FA] hover:shadow"
              >
                <span className="text-[#0B2A5B]">{action.icon}</span>
                {action.label}
              </button>
            ))}
          </div>
        </Card>

        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B1B3A] to-[#0B3C91] p-5 text-white shadow-[0_4px_18px_rgba(15,40,90,0.15)]">
          <div className="flex items-center gap-4">
            <Trophy size={64} className="shrink-0 text-[#F5C542]" fill="currentColor" />
            <div>
              <h2 className="text-2xl font-extrabold">Achieve More!</h2>
              <p className="mt-1 text-sm leading-5 text-[#DCE9FB]">
                Top Workers get more jobs and higher rewards.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled
            title="Leaderboard is coming soon"
            className="mt-4 flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-[#0B57D0]/70 px-5 py-3 text-sm font-bold text-white"
          >
            View Leaderboard <ArrowRight size={16} />
          </button>
          <p className="mt-1.5 text-center text-[11px] text-[#B6C8EC]">Coming soon</p>
        </section>
      </div>

      {selected && (
        <DetailsModal
          item={selected}
          onClose={() => setSelected(null)}
          onBrowse={() => {
            setSelected(null);
            goTo('jobs');
          }}
        />
      )}
    </div>
  );
}