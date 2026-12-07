import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Filter,
  Loader2,
  MapPin,
  MessageCircle,
  Pencil,
  RotateCw,
  Search,
  ShieldCheck,
  Star,
  Zap,
  X,
  AlertCircle,
  Send,
  Navigation,
  IndianRupee,
  ArrowUpDown,
  SlidersHorizontal,
} from 'lucide-react';

import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { Empty } from '../shared';

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

/**
 * Base columns exist today in `public_worker_profiles`.
 * The optional ones are read if your view exposes them (see the SQL note
 * in the chat). Anything missing is simply not shown / not filterable.
 */
type Worker = {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  city: string | null;
  area: string | null;
  bio: string | null;
  created_at: string | null;
  rating?: number | null;
  review_count?: number | null;
  experience_years?: number | null;
  hourly_rate?: number | null;
  eta_minutes?: number | null;
  skills?: string[] | string | null;
  is_verified?: boolean | null;
  is_available?: boolean | null;
  latitude?: number | null;
  longitude?: number | null;
};

type ServiceCategory = { id: string; name: string };

type SortKey = 'nearest' | 'top' | 'lowest' | 'fastest';
type AvailabilityFilter = 'now' | 'later' | 'any';

const BASE_COLUMNS =
  'id, display_name, avatar_url, city, area, bio, created_at';

const EXTENDED_COLUMNS = `${BASE_COLUMNS}, rating, review_count, experience_years, hourly_rate, eta_minutes, skills, is_verified, is_available, latitude, longitude`;

const inputClass =
  'w-full rounded-xl border border-[#DCE6F5] bg-white px-4 py-3 text-sm text-[#0F172A] outline-none transition placeholder:text-[#7A8CA8] focus:border-[#0B57D0] focus:ring-2 focus:ring-[#0B57D0]/15';

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function getSkills(worker: Worker): string[] {
  const raw = worker.skills;
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter(Boolean).map(String);
  return String(raw)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function haversineKm(
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number,
): number {
  const rad = (value: number) => (value * Math.PI) / 180;
  const dLat = rad(bLat - aLat);
  const dLng = rad(bLng - aLng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function formatCount(value: number): string {
  if (value >= 1000) return `${(value / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(value);
}

function getLocalDate() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/* ------------------------------------------------------------------ */
/* Small UI parts                                                      */
/* ------------------------------------------------------------------ */

function WorkerPhoto({ worker }: { worker: Worker }) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="relative h-[92px] w-[108px] shrink-0 sm:h-[104px] sm:w-[112px]">
      <div className="grid h-full w-full place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-[#DCE9FB] to-[#F2F6FC] text-3xl font-extrabold text-[#0B57D0]">
        {worker.avatar_url && !failed ? (
          <img
            src={worker.avatar_url}
            alt=""
            loading="lazy"
            onError={() => setFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          (worker.display_name || 'W').trim().slice(0, 1).toUpperCase()
        )}
      </div>

      {worker.is_verified && (
        <span className="absolute -left-2 -top-2 inline-flex items-center gap-1 rounded-full bg-[#0B3C91] px-2 py-0.5 text-[11px] font-bold text-white shadow">
          <CheckCircle2 size={12} /> Verified
        </span>
      )}

      {worker.is_available && (
        <span
          title="Available now"
          className="absolute bottom-1.5 right-1.5 h-3 w-3 rounded-full border-2 border-white bg-[#0B57D0]"
        />
      )}
    </div>
  );
}

function FilterGroup({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="border-t border-[#E4EBF6] pt-4">
      <p className="mb-2.5 flex items-center gap-2 text-sm font-bold text-[#0F172A]">
        {icon}
        {title}
      </p>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

function RadioRow({
  checked,
  disabled,
  onChange,
  children,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      disabled={disabled}
      onClick={onChange}
      className="flex w-full items-center gap-2.5 rounded-lg px-1 py-1 text-left text-[13px] text-[#334155] transition hover:text-[#0B57D0] disabled:cursor-not-allowed disabled:opacity-45"
    >
      <span
        className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border ${
          checked ? 'border-[#0B57D0]' : 'border-[#94A3B8]'
        }`}
      >
        {checked && <span className="h-2 w-2 rounded-full bg-[#0B57D0]" />}
      </span>
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Booking modal                                                       */
/* ------------------------------------------------------------------ */

function BookingModal({
  worker,
  categories,
  defaultCategoryId,
  defaultCity,
  searchTerm,
  onClose,
}: {
  worker: Worker;
  categories: ServiceCategory[];
  defaultCategoryId: string;
  defaultCity: string;
  searchTerm: string;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const navigate = useNavigate();

  const workerName = worker.display_name || 'Worker';

  const [categoryId, setCategoryId] = useState(defaultCategoryId);
  const [title, setTitle] = useState(
    `${searchTerm.trim() || 'Service'} needed - ${workerName}`,
  );
  const [description, setDescription] = useState('');
  const [city, setCity] = useState(worker.city || defaultCity);
  const [area, setArea] = useState(worker.area || '');
  const [address, setAddress] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');

    const client = supabase;

    if (!client || !user) {
      setError('Please log in again to book a worker.');
      return;
    }

    if (!categoryId) {
      setError('Please select a service category.');
      return;
    }

    if (!city.trim()) {
      setError('Please enter your city.');
      return;
    }

    setSubmitting(true);

    try {
      // Uses the same columns as the home-page request form.
      // The preferred worker is recorded in the description.
      const note = `Preferred worker: ${workerName} (ID: ${worker.id})`;

      const { error: insertError } = await client
        .from('service_requests')
        .insert({
          customer_id: user.id,
          category_id: categoryId,
          title: title.trim(),
          description: `${description.trim()}\n\n${note}`.trim(),
          city: city.trim(),
          area: area.trim() || null,
          address: address.trim() || null,
          preferred_date: date || null,
          preferred_time: time || null,
          budget_min: null,
          budget_max: null,
          urgency: 'normal',
        });

      if (insertError) {
        console.error('Booking request failed:', insertError);
        setError(insertError.message);
        return;
      }

      setDone(true);
    } catch (err) {
      console.error('Unexpected booking error:', err);
      setError('Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Book ${workerName}`}
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[#0B2A5B]/50 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 bg-gradient-to-r from-[#0B2A5B] to-[#0B57D0] p-5 text-white">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#CFE0FA]">
              Book a worker
            </p>
            <h2 className="mt-1 text-xl font-bold">{workerName}</h2>
            <p className="mt-1 text-sm text-[#DCE9FB]">
              Your request is sent to the local cooperative with this worker
              as your preference.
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

        {done ? (
          <div className="space-y-4 p-6 text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[#E6F6EC] text-[#14663A]">
              <CheckCircle2 size={28} />
            </div>
            <h3 className="text-lg font-bold text-[#0F172A]">
              Booking request sent
            </h3>
            <p className="text-sm text-[#385477]">
              You can track its status under My Service Requests on your home
              page.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={() => navigate('/customer')}
                className="rounded-xl bg-[#0B57D0] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0A49AE]"
              >
                View my requests
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#0B2A5B] px-5 py-3 text-sm font-semibold text-[#0B2A5B] hover:bg-[#EAF1FB]"
              >
                Keep browsing
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 p-5">
            {error && (
              <div
                role="alert"
                className="flex gap-2 rounded-xl border border-[#F8D0D0] bg-[#FDECEC] p-3 text-sm text-[#7F1D1D]"
              >
                <AlertCircle size={18} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-[#0F172A]">
                Service category
              </span>
              <select
                required
                value={categoryId}
                onChange={(event) => setCategoryId(event.target.value)}
                className={inputClass}
              >
                {categories.length === 0 && (
                  <option value="">No categories available</option>
                )}
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-[#0F172A]">
                Request title
              </span>
              <input
                required
                maxLength={120}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className={inputClass}
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-[#0F172A]">
                What do you need done?
              </span>
              <textarea
                required
                minLength={10}
                maxLength={2000}
                rows={3}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Explain the work or problem..."
                className={`${inputClass} resize-y`}
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-[#0F172A]">
                  City
                </span>
                <input
                  required
                  value={city}
                  onChange={(event) => setCity(event.target.value)}
                  className={inputClass}
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-[#0F172A]">
                  Area / Locality
                </span>
                <input
                  value={area}
                  onChange={(event) => setArea(event.target.value)}
                  className={inputClass}
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="mb-1.5 block text-sm font-semibold text-[#0F172A]">
                  Full address (optional)
                </span>
                <input
                  value={address}
                  onChange={(event) => setAddress(event.target.value)}
                  placeholder="House number, street or landmark"
                  className={inputClass}
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-[#0F172A]">
                  Preferred date
                </span>
                <div className="relative">
                  <CalendarDays
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#0B57D0]"
                  />
                  <input
                    type="date"
                    min={getLocalDate()}
                    value={date}
                    onChange={(event) => setDate(event.target.value)}
                    className={`${inputClass} pl-10`}
                  />
                </div>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-[#0F172A]">
                  Preferred time
                </span>
                <div className="relative">
                  <Clock3
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#0B57D0]"
                  />
                  <input
                    type="time"
                    value={time}
                    onChange={(event) => setTime(event.target.value)}
                    className={`${inputClass} pl-10`}
                  />
                </div>
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting || categories.length === 0}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0B57D0] px-5 py-3 font-semibold text-white shadow-md shadow-[#0B57D0]/20 transition hover:bg-[#0A49AE] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  Sending request...
                </>
              ) : (
                <>
                  <Send size={17} />
                  Confirm booking request
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Map panel                                                           */
/* ------------------------------------------------------------------ */

function MapPanel({
  workers,
  cityLabel,
  hoveredId,
  userPos,
  onPinClick,
}: {
  workers: Worker[];
  cityLabel: string;
  hoveredId: string | null;
  userPos: { lat: number; lng: number } | null;
  onPinClick: (id: string) => void;
}) {
  const pins = workers.slice(0, 8).map((worker) => {
    const hash = hashString(worker.id);
    const angle = ((hash % 360) * Math.PI) / 180;

    let distance: number | null = null;
    if (
      userPos &&
      worker.latitude != null &&
      worker.longitude != null
    ) {
      distance = haversineKm(
        userPos.lat,
        userPos.lng,
        worker.latitude,
        worker.longitude,
      );
    }

    const radius =
      distance != null ? Math.min(40, 12 + distance * 6) : 20 + (hash % 20);

    return {
      worker,
      distance,
      left: 50 + Math.cos(angle) * radius * 0.95,
      top: 52 + Math.sin(angle) * radius * 0.85,
    };
  });

  return (
    <div className="relative h-[380px] overflow-hidden rounded-2xl border border-[#DCE6F5] bg-[#E9EFF7] shadow-sm lg:h-[360px]">
      {/* Stylised map background */}
      <svg
        aria-hidden="true"
        viewBox="0 0 400 380"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
      >
        <rect width="400" height="380" fill="#EEF2F8" />
        <g fill="#DCE6F5">
          <rect x="20" y="30" width="90" height="70" rx="6" />
          <rect x="130" y="20" width="110" height="60" rx="6" />
          <rect x="270" y="40" width="100" height="80" rx="6" />
          <rect x="30" y="140" width="80" height="90" rx="6" />
          <rect x="300" y="170" width="80" height="70" rx="6" />
          <rect x="40" y="270" width="110" height="80" rx="6" />
          <rect x="190" y="290" width="90" height="70" rx="6" />
        </g>
        <path
          d="M-10 250 C 90 210, 150 300, 250 255 S 380 190, 420 220 L 420 290 C 360 262, 290 330, 200 322 S 40 280, -10 310 Z"
          fill="#B9D3F2"
        />
        <g stroke="#FFFFFF" strokeWidth="9" strokeLinecap="round" fill="none">
          <path d="M-10 120 L 410 150" />
          <path d="M120 -10 L 150 390" />
          <path d="M280 -10 L 250 390" />
          <path d="M-10 60 L 410 20" strokeWidth="6" />
        </g>
      </svg>

      {/* You are here */}
      <div
        className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
        style={{ left: '50%', top: '52%' }}
      >
        <div className="relative grid h-24 w-24 place-items-center rounded-full bg-[#0B57D0]/15 ring-1 ring-[#0B57D0]/25">
          <span className="grid h-11 w-11 place-items-center rounded-full border-[3px] border-white bg-[#0B2A5B] text-white shadow-lg">
            <Navigation size={18} fill="currentColor" />
          </span>
        </div>
      </div>

      <div className="absolute left-1/2 top-3 z-20 -translate-x-1/2 rounded-2xl bg-white px-3.5 py-2 text-center shadow-lg">
        <p className="flex items-center gap-1.5 text-sm font-bold text-[#0F172A]">
          <MapPin size={14} className="text-[#0B57D0]" /> You are here
        </p>
        <p className="max-w-[170px] truncate text-xs text-[#475569]">
          {cityLabel}
        </p>
      </div>

      {/* Worker pins */}
      {pins.map(({ worker, distance, left, top }) => {
        const active = hoveredId === worker.id;

        return (
          <button
            key={worker.id}
            type="button"
            onClick={() => onPinClick(worker.id)}
            aria-label={`Show ${worker.display_name || 'worker'}`}
            className="absolute z-20 -translate-x-1/2 -translate-y-full transition-transform focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0B57D0]"
            style={{
              left: `${left}%`,
              top: `${top}%`,
              transform: `translate(-50%, -100%) scale(${active ? 1.25 : 1})`,
            }}
          >
            <span
              className={`grid h-9 w-9 place-items-center rounded-full border-2 border-white text-xs font-extrabold text-white shadow-lg ${
                active ? 'bg-[#F5A300]' : 'bg-[#0B3C91]'
              }`}
            >
              {(worker.display_name || 'W').trim().slice(0, 1).toUpperCase()}
            </span>
            {active && distance != null && (
              <span className="absolute left-full top-1 ml-1 whitespace-nowrap rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-[#0F172A] shadow">
                {distance.toFixed(1)} km
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export function CustomerServices() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [workers, setWorkers] = useState<Worker[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Applied search (lives in the URL) and the draft shown in the inputs.
  const appliedQuery = searchParams.get('q') ?? '';
  const appliedCity =
    searchParams.get('city') ?? profile?.city ?? 'all';

  const [draftQuery, setDraftQuery] = useState(appliedQuery);
  const [draftCity, setDraftCity] = useState(appliedCity);

  const [sort, setSort] = useState<SortKey>('nearest');
  const [minRating, setMinRating] = useState<number | null>(null);
  const [minExperience, setMinExperience] = useState<number | null>(null);
  const [availability, setAvailability] = useState<AvailabilityFilter>('now');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [userPos, setUserPos] = useState<{ lat: number; lng: number } | null>(
    null,
  );
  const [geoMessage, setGeoMessage] = useState('');

  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [bookingWorker, setBookingWorker] = useState<Worker | null>(null);
  const [visibleCount, setVisibleCount] = useState(20);

  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setDraftQuery(appliedQuery);
  }, [appliedQuery]);

  useEffect(() => {
    setDraftCity(appliedCity);
  }, [appliedCity]);

  /* Load categories (for booking) */
  useEffect(() => {
    const client = supabase;
    if (!client) return;

    let cancelled = false;

    void (async () => {
      const { data, error } = await client
        .from('skill_categories')
        .select('id, name')
        .order('name');

      if (!cancelled && !error) {
        setCategories((data ?? []) as ServiceCategory[]);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  /* Load workers. Tries the extended columns first, falls back to base. */
  useEffect(() => {
    const client = supabase;

    if (!client) {
      setLoading(false);
      setLoadError('Supabase is not configured. Check your environment variables.');
      return;
    }

    let cancelled = false;

    const fetchAll = async (columns: string) => {
      const rows: Worker[] = [];
      const pageSize = 500;
      let offset = 0;

      // eslint-disable-next-line no-constant-condition
      while (true) {
        const { data, error } = await client
          .from('public_worker_profiles')
          .select(columns)
          .order('created_at', { ascending: false })
          .order('id', { ascending: true })
          .range(offset, offset + pageSize - 1);

        if (error) return { rows: [] as Worker[], error };

        const page = (data ?? []) as unknown as Worker[];
        rows.push(...page);

        if (page.length < pageSize) break;
        offset += pageSize;
      }

      return { rows, error: null };
    };

    void (async () => {
      setLoading(true);
      setLoadError('');

      try {
        let result = await fetchAll(EXTENDED_COLUMNS);

        if (result.error) {
          result = await fetchAll(BASE_COLUMNS);
        }

        if (cancelled) return;

        if (result.error) {
          console.error('Unable to load workers:', result.error);
          setWorkers([]);
          setLoadError(
            `${result.error.message}. Check that the public_worker_profiles view exists and is accessible.`,
          );
        } else {
          setWorkers(result.rows);
        }
      } catch (error) {
        console.error('Unable to load worker directory:', error);
        if (!cancelled) {
          setWorkers([]);
          setLoadError('Something went wrong while loading workers. Please try again.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  /* What data do we actually have? Controls without data are disabled. */
  const has = useMemo(
    () => ({
      rating: workers.some((w) => w.rating != null),
      experience: workers.some((w) => w.experience_years != null),
      price: workers.some((w) => w.hourly_rate != null),
      eta: workers.some((w) => w.eta_minutes != null),
      availability: workers.some((w) => w.is_available != null),
      location: workers.some((w) => w.latitude != null && w.longitude != null),
    }),
    [workers],
  );

  const cityOptions = useMemo(() => {
    const set = new Set<string>();
    workers.forEach((w) => {
      if (w.city?.trim()) set.add(w.city.trim());
    });
    if (profile?.city?.trim()) set.add(profile.city.trim());
    if (appliedCity !== 'all') set.add(appliedCity);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [workers, profile?.city, appliedCity]);

  /* Distance for each worker (needs worker lat/lng + user position) */
  const distanceOf = (worker: Worker): number | null => {
    if (!userPos || worker.latitude == null || worker.longitude == null) {
      return null;
    }
    return haversineKm(
      userPos.lat,
      userPos.lng,
      worker.latitude,
      worker.longitude,
    );
  };

  /* Filter + sort */
  const results = useMemo(() => {
    const term = appliedQuery.trim().toLocaleLowerCase();
    const cityTerm = appliedCity === 'all' ? '' : appliedCity.toLocaleLowerCase();

    let list = workers.filter((worker) => {
      if (cityTerm && (worker.city ?? '').toLocaleLowerCase() !== cityTerm) {
        return false;
      }

      if (term) {
        const haystack = [
          worker.display_name ?? '',
          worker.bio ?? '',
          worker.area ?? '',
          getSkills(worker).join(' '),
        ]
          .join(' ')
          .toLocaleLowerCase();

        if (!haystack.includes(term)) return false;
      }

      if (has.rating && minRating != null) {
        if ((worker.rating ?? 0) < minRating) return false;
      }

      if (has.experience && minExperience != null) {
        if ((worker.experience_years ?? 0) < minExperience) return false;
      }

      if (has.availability && availability !== 'any') {
        if (availability === 'now' && worker.is_available !== true) return false;
        if (availability === 'later' && worker.is_available !== false) return false;
      }

      return true;
    });

    const num = (value: number | null | undefined, fallback: number) =>
      value == null ? fallback : value;

    list = [...list].sort((a, b) => {
      switch (sort) {
        case 'nearest': {
          const da = distanceOf(a);
          const db = distanceOf(b);
          if (da != null || db != null) {
            return num(da, Infinity) - num(db, Infinity);
          }
          return (b.created_at ?? '').localeCompare(a.created_at ?? '');
        }
        case 'top':
          return (
            num(b.rating, -1) - num(a.rating, -1) ||
            num(b.review_count, 0) - num(a.review_count, 0)
          );
        case 'lowest':
          return num(a.hourly_rate, Infinity) - num(b.hourly_rate, Infinity);
        case 'fastest':
          return num(a.eta_minutes, Infinity) - num(b.eta_minutes, Infinity);
        default:
          return 0;
      }
    });

    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    workers,
    appliedQuery,
    appliedCity,
    minRating,
    minExperience,
    availability,
    sort,
    userPos,
    has,
  ]);

  useEffect(() => {
    setVisibleCount(20);
  }, [appliedQuery, appliedCity, minRating, minExperience, availability, sort]);

  /* Actions */
  const applySearch = (event?: FormEvent) => {
    event?.preventDefault();

    // Always keep `q` in the URL (even if empty) so the dashboard keeps
    // showing this search page instead of the services catalogue.
    const next = new URLSearchParams();
    next.set('q', draftQuery.trim());
    next.set('city', draftCity);
    setSearchParams(next);
  };

  const clearQuery = () => {
    setDraftQuery('');
    const next = new URLSearchParams(searchParams);
    next.set('q', '');
    setSearchParams(next);
  };

  const clearFilters = () => {
    setMinRating(null);
    setMinExperience(null);
    setAvailability('any');
    setSort('nearest');
  };

  const chooseSort = (key: SortKey) => {
    setSort(key);

    if (key === 'nearest' && has.location && !userPos) {
      if (!('geolocation' in navigator)) {
        setGeoMessage('Location is not supported in this browser.');
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserPos({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
          setGeoMessage('');
        },
        () => {
          setGeoMessage('Allow location access to sort by distance.');
        },
        { enableHighAccuracy: false, timeout: 8000 },
      );
    }
  };

  const scrollToCard = (id: string) => {
    setHoveredId(id);
    document
      .getElementById(`worker-${id}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const openPostJob = () => {
    navigate('/customer');
    window.setTimeout(() => {
      document
        .getElementById('request-service')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 250);
  };

  const defaultCategoryId = useMemo(() => {
    const term = appliedQuery.trim().toLocaleLowerCase();
    if (term) {
      const match = categories.find((category) => {
        const name = category.name.toLocaleLowerCase();
        return name.includes(term) || term.includes(name);
      });
      if (match) return match.id;
    }
    return categories[0]?.id ?? '';
  }, [categories, appliedQuery]);

  const cityLabel =
    appliedCity === 'all' ? 'All locations' : appliedCity;

  const sortOptions: {
    key: SortKey;
    label: string;
    icon: React.ReactNode;
    enabled: boolean;
  }[] = [
    { key: 'nearest', label: 'Nearest', icon: <MapPin size={15} />, enabled: true },
    { key: 'top', label: 'Top Rated', icon: <Star size={15} />, enabled: has.rating },
    { key: 'lowest', label: 'Lowest Price', icon: <IndianRupee size={15} />, enabled: has.price },
    { key: 'fastest', label: 'Fastest Arrival', icon: <Zap size={15} />, enabled: has.eta },
  ];

  const filterPanel = (
    <div className="overflow-hidden rounded-2xl border border-[#DCE6F5] bg-white shadow-sm">
      <div className="flex items-center gap-2 bg-[#0B2A5B] px-4 py-3 text-sm font-bold text-white">
        <Filter size={16} fill="currentColor" /> Filters
      </div>

      <div className="space-y-4 p-4">
        <div>
          <p className="mb-2.5 flex items-center justify-between text-sm font-bold text-[#0F172A]">
            Sort By <ArrowUpDown size={15} className="text-[#475569]" />
          </p>

          <div className="space-y-1">
            {sortOptions.map((option) => {
              const active = sort === option.key;

              return (
                <button
                  key={option.key}
                  type="button"
                  disabled={!option.enabled}
                  title={option.enabled ? undefined : 'Not available yet'}
                  onClick={() => chooseSort(option.key)}
                  className={`flex w-full items-center gap-3 rounded-full px-2 py-1.5 text-left text-[13px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-45 ${
                    active
                      ? 'bg-[#D6E4FA] text-[#0F172A]'
                      : 'text-[#334155] hover:bg-[#F1F5FC]'
                  }`}
                >
                  <span
                    className={`grid h-7 w-7 place-items-center rounded-full ${
                      active
                        ? 'bg-[#0B2A5B] text-white'
                        : 'bg-[#EAF1FB] text-[#0B2A5B]'
                    }`}
                  >
                    {option.icon}
                  </span>
                  {option.label}
                </button>
              );
            })}
          </div>

          {geoMessage && (
            <p className="mt-2 text-xs text-[#9B1C1C]">{geoMessage}</p>
          )}
        </div>

        <FilterGroup icon={<Star size={15} />} title="Rating">
          {[4.5, 4.0, 3.5].map((value) => (
            <RadioRow
              key={value}
              checked={minRating === value}
              disabled={!has.rating}
              onChange={() => setMinRating(minRating === value ? null : value)}
            >
              {value.toFixed(1)} &amp; above
            </RadioRow>
          ))}
        </FilterGroup>

        <FilterGroup icon={<Briefcase size={15} />} title="Experience">
          {[1, 3, 5].map((value) => (
            <RadioRow
              key={value}
              checked={minExperience === value}
              disabled={!has.experience}
              onChange={() =>
                setMinExperience(minExperience === value ? null : value)
              }
            >
              {value}+ Years
            </RadioRow>
          ))}
        </FilterGroup>

        <FilterGroup
          icon={<span className="h-2.5 w-2.5 rounded-full bg-[#0B57D0]" />}
          title="Availability"
        >
          <RadioRow
            checked={availability === 'now'}
            disabled={!has.availability}
            onChange={() => setAvailability(availability === 'now' ? 'any' : 'now')}
          >
            Available Now
          </RadioRow>
          <RadioRow
            checked={availability === 'later'}
            disabled={!has.availability}
            onChange={() =>
              setAvailability(availability === 'later' ? 'any' : 'later')
            }
          >
            Available Later
          </RadioRow>
        </FilterGroup>

        <button
          type="button"
          onClick={clearFilters}
          className="flex w-full items-center justify-center gap-2 rounded-full border border-[#0B2A5B] px-4 py-2 text-sm font-semibold text-[#0B2A5B] transition hover:bg-[#EAF1FB]"
        >
          Clear Filters <RotateCw size={14} />
        </button>
      </div>
    </div>
  );

  return (
    <div className="bg-[#F4F7FC]">
      {/* Search band */}
      <section className="bg-gradient-to-r from-[#E4ECF9] to-[#EDF3FC] shadow-[0_6px_16px_rgba(15,40,90,0.08)]">
        <form
          onSubmit={applySearch}
          className="mx-auto grid w-full max-w-[1500px] items-center gap-4 px-4 py-5 sm:px-8 lg:grid-cols-[minmax(260px,1fr)_minmax(260px,1.1fr)_minmax(240px,1fr)_auto]"
        >
          <div className="flex items-center gap-4">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full border-4 border-[#0B2A5B] text-[#0B2A5B]">
              <Search size={26} strokeWidth={3} />
            </span>
            <div>
              <h1 className="font-display text-[28px] font-extrabold leading-8 text-[#0B57D0]">
                Search Results
              </h1>
              <p className="text-sm font-medium text-[#1E293B]">
                Trusted workers near you, ready to help!
              </p>
            </div>
          </div>

          <div className="flex h-14 items-center gap-3 rounded-full bg-white px-5 shadow-sm ring-1 ring-[#DCE6F5] focus-within:ring-2 focus-within:ring-[#0B57D0]">
            <Search size={20} className="shrink-0 text-[#475569]" />
            <input
              value={draftQuery}
              onChange={(event) => setDraftQuery(event.target.value)}
              placeholder="Search electrician, plumber, name..."
              aria-label="Search workers or services"
              className="min-w-0 flex-1 bg-transparent text-[17px] font-medium text-[#0F172A] outline-none placeholder:text-[#7A8CA8]"
            />
            {draftQuery && (
              <button
                type="button"
                onClick={clearQuery}
                aria-label="Clear search"
                className="text-[#475569] hover:text-[#0F172A]"
              >
                <X size={20} />
              </button>
            )}
          </div>

          <div className="relative flex h-14 items-center gap-3 rounded-full bg-white px-5 shadow-sm ring-1 ring-[#DCE6F5] focus-within:ring-2 focus-within:ring-[#0B57D0]">
            <MapPin size={20} className="shrink-0 text-[#0B2A5B]" fill="currentColor" />
            <select
              value={draftCity}
              onChange={(event) => setDraftCity(event.target.value)}
              aria-label="Location"
              className="min-w-0 flex-1 appearance-none bg-transparent pr-6 text-[17px] font-medium text-[#0F172A] outline-none"
            >
              <option value="all">All locations</option>
              {cityOptions.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
            <ChevronDown
              size={18}
              className="pointer-events-none absolute right-5 text-[#0F172A]"
            />
          </div>

          <button
            type="submit"
            className="flex h-14 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#0B3C91] to-[#0B57D0] px-9 text-lg font-bold text-white shadow-md shadow-[#0B57D0]/30 transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B2A5B]"
          >
            <Search size={20} /> Search
          </button>
        </form>
      </section>

      {/* Body */}
      <div className="mx-auto grid w-full max-w-[1500px] items-start gap-5 px-4 py-6 sm:px-8 lg:grid-cols-[220px_minmax(0,1fr)_320px] xl:grid-cols-[230px_minmax(0,1fr)_340px]">
        {/* Filters */}
        <aside className="lg:sticky lg:top-[96px]">
          <button
            type="button"
            onClick={() => setFiltersOpen((open) => !open)}
            className="mb-3 flex w-full items-center justify-between rounded-xl border border-[#DCE6F5] bg-white px-4 py-3 text-sm font-bold text-[#0B2A5B] lg:hidden"
            aria-expanded={filtersOpen}
          >
            <span className="flex items-center gap-2">
              <SlidersHorizontal size={16} /> Filters &amp; sorting
            </span>
            <ChevronDown
              size={16}
              className={`transition ${filtersOpen ? 'rotate-180' : ''}`}
            />
          </button>

          <div className={`${filtersOpen ? 'block' : 'hidden'} lg:block`}>
            {filterPanel}
          </div>
        </aside>

        {/* Results */}
        <section ref={listRef} className="min-w-0">
          <p className="mb-3 inline-block rounded-full bg-white/80 px-4 py-1.5 text-[15px] font-bold text-[#0F172A]">
            Showing{' '}
            <span className="text-[#0B57D0]">
              {loading ? '…' : results.length}
            </span>{' '}
            {appliedQuery.trim() || 'workers'} near{' '}
            <span className="font-extrabold">{cityLabel}</span>
          </p>

          {loadError && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-[#F8D0D0] bg-[#FDECEC] p-4 text-sm text-[#7F1D1D]"
            >
              {loadError}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#EAF1FB] bg-white p-10 text-sm text-[#385477]">
              <Loader2 size={18} className="animate-spin text-[#0B57D0]" />
              Loading workers...
            </div>
          ) : results.length === 0 && !loadError ? (
            <div className="rounded-2xl border border-[#EAF1FB] bg-white p-6">
              <Empty
                title="No workers match your search"
                text="Try a different keyword or location, or clear your filters. You can also post a job and let the local cooperative find someone."
              />
              <div className="mt-4 flex justify-center">
                <button
                  type="button"
                  onClick={openPostJob}
                  className="rounded-xl bg-[#0B57D0] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0A49AE]"
                >
                  Post a Job
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {results.slice(0, visibleCount).map((worker) => {
                const skills = getSkills(worker).slice(0, 2);
                const distance = distanceOf(worker);
                const location = [worker.area, worker.city]
                  .filter(Boolean)
                  .join(', ');

                return (
                  <article
                    key={worker.id}
                    id={`worker-${worker.id}`}
                    onMouseEnter={() => setHoveredId(worker.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    className={`flex flex-col gap-4 rounded-2xl border bg-white p-4 shadow-sm transition sm:flex-row sm:items-center ${
                      hoveredId === worker.id
                        ? 'border-[#0B57D0] shadow-md'
                        : 'border-[#E4EBF6]'
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 gap-4">
                      <WorkerPhoto worker={worker} />

                      <div className="min-w-0">
                        <h2 className="flex items-center gap-1.5 text-lg font-extrabold text-[#0B2A5B]">
                          <span className="truncate">
                            {worker.display_name || 'Worker'}
                          </span>
                          {worker.is_verified && (
                            <BadgeCheck
                              size={19}
                              className="shrink-0 text-[#0B57D0]"
                              fill="currentColor"
                              stroke="white"
                            />
                          )}
                        </h2>

                        {worker.rating != null && (
                          <p className="mt-1 flex items-center gap-1.5 text-sm">
                            <Star
                              size={15}
                              className="text-[#F5A300]"
                              fill="currentColor"
                            />
                            <span className="font-bold text-[#0F172A]">
                              {worker.rating.toFixed(1)}
                            </span>
                            {worker.review_count != null && (
                              <span className="text-[#475569]">
                                ({formatCount(worker.review_count)} reviews)
                              </span>
                            )}
                          </p>
                        )}

                        <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#334155]">
                          {worker.experience_years != null && (
                            <span className="flex items-center gap-1.5">
                              <Briefcase size={14} className="text-[#0B2A5B]" />
                              {worker.experience_years}+ Years Exp.
                            </span>
                          )}
                          {distance != null ? (
                            <span className="flex items-center gap-1.5">
                              <MapPin size={14} className="text-[#0B2A5B]" fill="currentColor" />
                              {distance.toFixed(1)} km
                            </span>
                          ) : (
                            location && (
                              <span className="flex items-center gap-1.5">
                                <MapPin size={14} className="text-[#0B2A5B]" fill="currentColor" />
                                {location}
                              </span>
                            )
                          )}
                        </p>

                        <div className="mt-2 flex flex-wrap gap-2">
                          {skills.length > 0 ? (
                            skills.map((skill) => (
                              <span
                                key={skill}
                                className="rounded-md bg-[#EAF1FB] px-2.5 py-1 text-xs font-medium text-[#173E78]"
                              >
                                {skill}
                              </span>
                            ))
                          ) : (
                            <span className="line-clamp-1 text-xs text-[#475569]">
                              {worker.bio ||
                                'Worker profile available for service requests.'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* ETA + price */}
                    {(worker.eta_minutes != null ||
                      worker.hourly_rate != null) && (
                      <div className="flex items-center gap-3 border-t border-[#E4EBF6] pt-3 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
                        <Zap
                          size={22}
                          className="shrink-0 text-[#F5A300]"
                          fill="currentColor"
                        />
                        <div className="min-w-[72px]">
                          {worker.eta_minutes != null && (
                            <>
                              <p className="text-xs font-semibold text-[#334155]">
                                ETA
                              </p>
                              <p className="text-xl font-extrabold leading-6 text-[#0B2A5B]">
                                {worker.eta_minutes} min
                              </p>
                            </>
                          )}
                          {worker.hourly_rate != null && (
                            <p className="mt-2 text-xl font-extrabold leading-6 text-[#0B2A5B]">
                              ₹{worker.hourly_rate}
                              <span className="block text-xs font-semibold text-[#334155]">
                                /hr
                              </span>
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Actions */}
                    <div className="grid grid-cols-2 gap-2 sm:w-[168px] sm:grid-cols-1">
                      <button
                        type="button"
                        onClick={() => setBookingWorker(worker)}
                        className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0B3C91] to-[#0B57D0] px-4 py-2.5 text-[15px] font-bold text-white shadow-sm transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B2A5B]"
                      >
                        Book Now <ArrowRight size={16} />
                      </button>

                      <Link
                        to={`/workers/${worker.id}`}
                        className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border-2 border-[#0B2A5B] bg-white px-4 py-2 text-[15px] font-bold text-[#0B2A5B] transition hover:bg-[#EAF1FB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B57D0]"
                      >
                        <MessageCircle size={16} fill="currentColor" /> Chat
                      </Link>
                    </div>
                  </article>
                );
              })}

              {results.length > visibleCount && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((count) => count + 20)}
                  className="w-full rounded-xl border border-[#0B2A5B] bg-white px-4 py-3 text-sm font-semibold text-[#0B2A5B] hover:bg-[#EAF1FB]"
                >
                  Show more workers ({results.length - visibleCount} remaining)
                </button>
              )}
            </div>
          )}
        </section>

        {/* Map + info */}
        <aside className="space-y-4 lg:sticky lg:top-[96px]">
          <MapPanel
            workers={results}
            cityLabel={cityLabel}
            hoveredId={hoveredId}
            userPos={userPos}
            onPinClick={scrollToCard}
          />

          <div className="overflow-hidden rounded-2xl border border-[#DCE6F5] bg-white shadow-sm">
            <div className="grid gap-3 p-4 sm:grid-cols-[1fr_auto] sm:items-center">
              <div>
                <p className="flex items-center gap-2 text-sm font-bold text-[#0B2A5B]">
                  <ShieldCheck size={18} fill="currentColor" stroke="white" />
                  Local &amp; Verified Workers
                </p>

                <ul className="mt-3 space-y-2 text-[13px] text-[#334155]">
                  {[
                    'Background Verified',
                    'Rated by Customers',
                    'Instant Booking',
                  ].map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <CheckCircle2
                        size={15}
                        className="text-[#0B57D0]"
                        fill="currentColor"
                        stroke="white"
                      />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl bg-[#E4ECF9] p-3.5">
                <p className="text-sm font-bold text-[#0F172A]">
                  Need a Custom Job?
                </p>
                <p className="mt-0.5 text-xs text-[#334155]">
                  Tell us your requirement
                </p>
                <button
                  type="button"
                  onClick={openPostJob}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-full border-2 border-[#0B2A5B] bg-white px-4 py-1.5 text-sm font-bold text-[#0B2A5B] transition hover:bg-[#EAF1FB]"
                >
                  <Pencil size={14} /> Post a Job <ArrowRight size={14} />
                </button>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {bookingWorker && (
        <BookingModal
          worker={bookingWorker}
          categories={categories}
          defaultCategoryId={defaultCategoryId}
          defaultCity={appliedCity === 'all' ? profile?.city || '' : appliedCity}
          searchTerm={appliedQuery}
          onClose={() => setBookingWorker(null)}
        />
      )}
    </div>
  );
}