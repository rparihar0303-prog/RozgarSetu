import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Home,
  LayoutGrid,
  Loader2,
  MapPin,
  MessageCircle,
  Navigation,
  RefreshCw,
  Settings,
  ShieldCheck,
  Star,
  Wallet,
  Wrench,
} from 'lucide-react';

import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { Empty } from '../shared';
import {
  BASE_COLUMNS,
  EXTENDED_COLUMNS,
  getSkills,
  type Worker,
} from './CustomerServices';
import { services as serviceCatalog } from './ServicesPage';

/* ------------------------------------------------------------------ */
/* Static copy / helpers                                               */
/* ------------------------------------------------------------------ */

type ServiceInfo = { headline: string; summary: string };

const GENERIC_INFO: ServiceInfo = {
  headline: 'Local Cooperative Service',
  summary:
    'Reliable help from a verified local worker, coordinated through your local cooperative.',
};

const SERVICE_INFO: Record<string, ServiceInfo> = {
  electrician: {
    headline: 'Switch Board Repair',
    summary:
      'Professional electrician for switch board repair, wiring, and electrical fixes.',
  },
  plumber: {
    headline: 'Leak Repair & Fittings',
    summary:
      'Professional plumber for leak repair, pipe fittings, and bathroom or kitchen plumbing.',
  },
  cleaning: {
    headline: 'Home Deep Cleaning',
    summary:
      'Trained cleaning workers for home, kitchen, and bathroom deep cleaning.',
  },
  carpenter: {
    headline: 'Furniture Repair',
    summary:
      'Skilled carpenter for furniture repair, fittings, and custom woodwork.',
  },
  'ac repair': {
    headline: 'Service & Repair',
    summary:
      'Experienced technician for AC servicing, repair, and gas filling.',
  },
  painting: {
    headline: 'Interior & Exterior',
    summary:
      'Careful, professional painters for a fresh look with a clean finish.',
  },
  'appliance repair': {
    headline: 'Home Appliance Fix',
    summary: 'Repair for everyday home appliances by experienced technicians.',
  },
  driver: {
    headline: 'Personal Driver',
    summary: 'Reliable and polite drivers for your daily or one-time needs.',
  },
  delivery: {
    headline: 'Local Delivery',
    summary: 'Quick and careful delivery of parcels and goods around town.',
  },
};

function getServiceInfo(name: string): ServiceInfo {
  return SERVICE_INFO[name.trim().toLocaleLowerCase()] ?? GENERIC_INFO;
}

/** Used to match a service to worker skills and to skill categories. */
const SERVICE_HINTS: Record<string, RegExp> = {
  electrician: /electric/i,
  plumber: /plumb/i,
  cleaning: /clean/i,
  carpenter: /carpent|wood/i,
  'ac repair': /\bac\b|air.?cond|cooling/i,
  painting: /paint/i,
  'appliance repair': /appliance/i,
  driver: /driv/i,
  delivery: /deliver/i,
};

type TimeSlot = {
  id: string;
  day: string;
  range: string;
  offset: number; // 0 = today, 1 = tomorrow
  start: string; // saved as preferred_time
  endHour: number; // today's slot is hidden after this hour
};

const TIME_SLOTS: TimeSlot[] = [
  { id: 'today-1', day: 'Today', range: '2-4 PM', offset: 0, start: '14:00', endHour: 16 },
  { id: 'today-2', day: 'Today', range: '4-6 PM', offset: 0, start: '16:00', endHour: 18 },
  { id: 'tomorrow-1', day: 'Tomorrow', range: '9-11 AM', offset: 1, start: '09:00', endHour: 11 },
  { id: 'tomorrow-2', day: 'Tomorrow', range: '11 AM-1 PM', offset: 1, start: '11:00', endHour: 13 },
];

const SERVICE_TYPES = [
  { value: 'normal', label: 'Home Service' },
  { value: 'urgent', label: 'Urgent Service' },
  { value: 'emergency', label: 'Emergency Service' },
];

function localDate(offsetDays: number) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function slotAvailable(slot: TimeSlot) {
  return slot.offset > 0 || new Date().getHours() < slot.endHour;
}

const inputClass =
  'w-full rounded-xl border border-[#DCE6F5] bg-white px-4 py-3 text-sm text-[#0F172A] outline-none transition placeholder:text-[#7A8CA8] focus:border-[#0B57D0] focus:ring-2 focus:ring-[#0B57D0]/15';

type ServiceCategory = { id: string; name: string };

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
      className={`rounded-2xl border border-[#E4EBF6] bg-white p-4 shadow-sm sm:p-5 ${className}`}
    >
      {children}
    </section>
  );
}

function HeroImage({ src, alt }: { src?: string; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="grid h-full w-full place-items-center bg-gradient-to-br from-[#DCE9FB] to-[#F2F6FC] text-[#0B57D0]">
        <LayoutGrid size={52} />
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

function MapPreview({ onChange }: { onChange: () => void }) {
  return (
    <div className="relative mt-3 h-[104px] overflow-hidden rounded-xl bg-[#EEF2F8]">
      <svg
        aria-hidden="true"
        viewBox="0 0 360 104"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
      >
        <rect width="360" height="104" fill="#EEF2F8" />
        <g fill="#DCE6F5">
          <rect x="10" y="8" width="70" height="40" rx="5" />
          <rect x="100" y="6" width="80" height="30" rx="5" />
          <rect x="250" y="10" width="90" height="38" rx="5" />
          <rect x="20" y="62" width="60" height="34" rx="5" />
        </g>
        <path
          d="M180 0 C 210 30, 260 40, 280 70 S 330 100, 360 96 L 360 104 L 270 104 C 250 70, 210 50, 170 20 Z"
          fill="#B9D3F2"
        />
        <g stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" fill="none">
          <path d="M-5 54 L 365 40" />
          <path d="M120 -5 L 140 110" />
        </g>
      </svg>

      <span className="absolute left-1/2 top-[34%] -translate-x-1/2 -translate-y-1/2 text-[#0B3C91]">
        <MapPin size={30} fill="currentColor" stroke="white" />
      </span>

      <button
        type="button"
        onClick={onChange}
        className="absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-bold text-[#0B2A5B] shadow transition hover:bg-[#EAF1FB]"
      >
        <RefreshCw size={13} /> Change Location
      </button>
    </div>
  );
}

function Stepper({ step }: { step: 1 | 2 }) {
  const firstDone = step === 2;

  return (
    <div className="flex items-center justify-center gap-3 rounded-xl bg-[#0B57D0] px-3 py-3 text-white sm:gap-5 sm:px-6">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-lg font-bold text-[#0B2A5B]">
          {firstDone ? <Check size={20} strokeWidth={3} /> : 1}
        </span>
        <p className="hidden text-center text-[13px] font-bold leading-4 sm:block">
          Booking Details
          <br />
          (Service &amp; Location)
        </p>
      </div>

      <span className="h-0.5 w-10 bg-white sm:w-36" />

      <div className="flex items-center gap-3">
        <span
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-white text-lg font-bold ${
            step === 2 ? 'bg-white text-[#0B2A5B]' : 'text-white'
          }`}
        >
          2
        </span>
        <p className="text-base font-bold">Confirm Booking</p>
      </div>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 border-b border-[#E4EBF6] py-3 last:border-b-0 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
      <dt className="text-sm text-[#475569]">{label}</dt>
      <dd className="text-sm font-bold text-[#0F172A] sm:max-w-[65%] sm:text-right">
        {value}
      </dd>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export function CustomerBooking() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const workerId = searchParams.get('worker') ?? '';
  const serviceParam = (searchParams.get('service') ?? '').trim();

  // Worker passed through navigation state (instant render). We always
  // refetch by id, so a page refresh or a direct link still works.
  const stateWorker = (location.state as { worker?: Worker } | null)?.worker;

  const [worker, setWorker] = useState<Worker | null>(
    stateWorker && stateWorker.id === workerId ? stateWorker : null,
  );
  const [loadingWorker, setLoadingWorker] = useState(!worker);
  const [workerError, setWorkerError] = useState('');

  const [categories, setCategories] = useState<ServiceCategory[]>([]);

  // Flow
  const [step, setStep] = useState<1 | 2>(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Booking details (null = not edited yet, so defaults can follow the data)
  const [selectedService, setSelectedService] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState('');
  const [cityInput, setCityInput] = useState<string | null>(null);
  const [areaInput, setAreaInput] = useState<string | null>(null);
  const [address, setAddress] = useState('');
  const [showLocationDetails, setShowLocationDetails] = useState(false);
  const [description, setDescription] = useState('');
  const [slotId, setSlotId] = useState<string | null>(null);
  const [urgency, setUrgency] = useState('normal');

  /* Load the worker by id (extended columns first, base as fallback) */
  useEffect(() => {
    const client = supabase;

    if (!workerId) {
      setLoadingWorker(false);
      return;
    }

    if (!client) {
      setLoadingWorker(false);
      setWorkerError('Supabase is not configured. Check your environment variables.');
      return;
    }

    let cancelled = false;

    const query = async (columns: string) => {
      const { data, error: queryError } = await client
        .from('public_worker_profiles')
        .select(columns)
        .eq('id', workerId)
        .maybeSingle();

      return { data: data as unknown as Worker | null, error: queryError };
    };

    void (async () => {
      setWorkerError('');

      try {
        let result = await query(EXTENDED_COLUMNS);
        if (result.error) result = await query(BASE_COLUMNS);

        if (cancelled) return;

        if (result.error) {
          console.error('Unable to load worker:', result.error);
          setWorkerError(result.error.message);
        } else {
          setWorker(result.data);
        }
      } catch (err) {
        console.error('Unexpected worker load error:', err);
        if (!cancelled) setWorkerError('Something went wrong. Please try again.');
      } finally {
        if (!cancelled) setLoadingWorker(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [workerId]);

  /* Load categories (needed for service_requests.category_id) */
  useEffect(() => {
    const client = supabase;
    if (!client) return;

    let cancelled = false;

    void (async () => {
      const { data, error: queryError } = await client
        .from('skill_categories')
        .select('id, name')
        .order('name');

      if (!cancelled && !queryError) {
        setCategories((data ?? []) as ServiceCategory[]);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const skills = useMemo(() => (worker ? getSkills(worker) : []), [worker]);

  /* Service shown on the page. Priority: picked here > URL > worker's skill */
  const skillService = useMemo(() => {
    if (skills.length === 0) return '';

    const hit = serviceCatalog.find((item) => {
      const hint = SERVICE_HINTS[item.name.toLocaleLowerCase()];
      return hint ? skills.some((skill) => hint.test(skill)) : false;
    });

    return hit?.name ?? '';
  }, [skills]);

  const activeService = selectedService ?? (serviceParam || skillService);

  const catalogEntry = useMemo(() => {
    const term = activeService.toLocaleLowerCase();
    if (!term) return null;

    return (
      serviceCatalog.find((item) => item.name.toLocaleLowerCase() === term) ??
      serviceCatalog.find((item) => {
        const name = item.name.toLocaleLowerCase();
        return name.includes(term) || term.includes(name);
      }) ??
      null
    );
  }, [activeService]);

  const serviceName = catalogEntry?.name || activeService;
  const info = getServiceInfo(serviceName);

  // Match the service to a skill category; empty = ask the customer.
  const defaultCategoryId = useMemo(() => {
    const term = serviceName.toLocaleLowerCase();
    if (!term) return '';

    const hint = SERVICE_HINTS[term];

    const match = categories.find((category) => {
      const name = category.name.toLocaleLowerCase();
      return (
        (hint ? hint.test(category.name) : false) ||
        name.includes(term) ||
        term.includes(name)
      );
    });

    return match?.id ?? '';
  }, [categories, serviceName]);

  const selectedCategoryId = categoryId || defaultCategoryId;

  const workerName = worker?.display_name || 'Worker';
  const city = cityInput ?? worker?.city ?? profile?.city ?? '';
  const area = areaInput ?? worker?.area ?? '';

  /* Time slot: the chosen one if still available, else the first free one */
  const slot =
    TIME_SLOTS.find((item) => item.id === slotId && slotAvailable(item)) ??
    TIME_SLOTS.find(slotAvailable) ??
    null;

  /* Price */
  const basePrice = worker?.hourly_rate ?? catalogEntry?.price ?? null;
  const priceSuffix = worker?.hourly_rate != null ? '/ hr' : '/ onwards';
  const upperPrice = basePrice != null ? Math.round(basePrice * 1.5) : null;

  const locationLabel =
    [worker?.area, worker?.city].filter(Boolean).join(', ') ||
    profile?.city ||
    'Location not listed';

  const serviceTypeLabel =
    SERVICE_TYPES.find((type) => type.value === urgency)?.label ?? 'Home Service';

  /* Step 1 -> step 2 */
  const goToConfirm = () => {
    setError('');

    if (!serviceName) {
      setError('Please select the service you need.');
      return;
    }

    if (!selectedCategoryId) {
      setError('Please choose a service category.');
      return;
    }

    if (!city.trim()) {
      setError('Please enter your service location.');
      return;
    }

    if (!slot) {
      setError('No time slot is available right now. Please try again later.');
      return;
    }

    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /* Same service_requests insert as the old booking modal */
  const handleConfirm = async (event: FormEvent) => {
    event.preventDefault();
    setError('');

    const client = supabase;

    if (!client || !user) {
      setError('Please log in again to book a worker.');
      return;
    }

    if (!worker || !slot || !selectedCategoryId || !city.trim()) {
      setError('Some booking details are missing. Please go back and check.');
      return;
    }

    setSubmitting(true);

    try {
      const details = [
        description.trim(),
        `Preferred slot: ${slot.day} (${slot.range})`,
        `Service type: ${serviceTypeLabel}`,
        `Preferred worker: ${workerName} (ID: ${worker.id})`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const { data: created, error: insertError } = await client
        .from('service_requests')
        .insert({
          customer_id: user.id,
          category_id: selectedCategoryId,
          title: `${serviceName || 'Service'} needed - ${workerName}`.slice(0, 120),
          description: details,
          city: city.trim(),
          area: area.trim() || null,
          address: address.trim() || null,
          preferred_date: localDate(slot.offset),
          preferred_time: slot.start,
          budget_min: null,
          budget_max: null,
          urgency,
        })
        .select('id')
        .maybeSingle();

      if (insertError) {
        console.error('Booking request failed:', insertError);
        setError(insertError.message);
        return;
      }

      // Open the confirmation page for the saved request. If the id could not
      // be read back, the request is still saved: show it in My Requests.
      if (created?.id) {
        navigate(`/customer/booking-confirmed?id=${created.id}`, {
          replace: true,
          state: { worker },
        });
      } else {
        navigate('/customer');
      }
    } catch (err) {
      console.error('Unexpected booking error:', err);
      setError('Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  /* ---------------- States before the page can render ---------------- */

  const backToSearch = `/customer/services?q=${encodeURIComponent(activeService)}`;

  if (!workerId) {
    return (
      <div className="mx-auto max-w-[900px] px-4 py-10 sm:px-8">
        <Panel>
          <Empty
            title="No worker selected"
            text="Pick a worker from the search results to continue your booking."
          />
          <div className="mt-4 flex justify-center">
            <Link
              to="/customer/services"
              className="rounded-xl bg-[#0B57D0] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0A49AE]"
            >
              Browse services
            </Link>
          </div>
        </Panel>
      </div>
    );
  }

  if (loadingWorker) {
    return (
      <div className="mx-auto flex max-w-[900px] items-center justify-center gap-2 px-4 py-20 text-sm text-[#385477]">
        <Loader2 size={18} className="animate-spin text-[#0B57D0]" />
        Loading worker details...
      </div>
    );
  }

  if (!worker) {
    return (
      <div className="mx-auto max-w-[900px] px-4 py-10 sm:px-8">
        <Panel>
          <Empty
            title={workerError ? 'Unable to load this worker' : 'Worker not found'}
            text={
              workerError ||
              'This worker profile is not available any more. Please choose another worker.'
            }
          />
          <div className="mt-4 flex justify-center">
            <Link
              to={backToSearch}
              className="rounded-xl bg-[#0B57D0] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0A49AE]"
            >
              Back to search results
            </Link>
          </div>
        </Panel>
      </div>
    );
  }

  /* ----------------------------- Page ------------------------------ */

  const ratingText =
    worker.rating != null ? worker.rating.toFixed(1) : catalogEntry?.rating;
  const reviewsText =
    worker.review_count != null
      ? String(worker.review_count)
      : catalogEntry?.reviews;

  return (
    <div className="bg-[#EEF2FA]">
      <div className="mx-auto w-full max-w-[1366px] px-4 py-5 sm:px-8">
        <div className="grid items-start gap-5 lg:grid-cols-[330px_minmax(0,1fr)]">
          {/* ------------------------ Left: service ---------------------- */}
          <aside className="space-y-3 lg:sticky lg:top-[98px]">
            <Link
              to={backToSearch}
              className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-[#0F172A] shadow-sm transition hover:text-[#0B57D0]"
            >
              <ArrowLeft size={16} /> Back to Services
            </Link>

            <div className="rounded-2xl border border-[#E4EBF6] bg-white p-4 shadow-sm">
              <h1 className="font-display text-[26px] font-extrabold leading-8 text-[#0B1B3A]">
                Book Your Service
              </h1>

              {serviceName ? (
                <p className="mt-1 text-[15px] font-bold text-[#0F172A]">
                  {serviceName} – {info.headline}
                </p>
              ) : (
                <p className="mt-1 text-sm text-[#475569]">
                  Choose the service you need.
                </p>
              )}

              <label className="mt-3 block">
                <span className="sr-only">Select service</span>
                <div className="relative">
                  <select
                    value={catalogEntry?.name ?? ''}
                    onChange={(event) => {
                      setSelectedService(event.target.value);
                      setCategoryId('');
                    }}
                    className={`${inputClass} appearance-none pr-10`}
                  >
                    <option value="">Select a service</option>
                    {serviceCatalog.map((item) => (
                      <option key={item.name} value={item.name}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={16}
                    className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[#475569]"
                  />
                </div>
              </label>

              <div className="relative mt-3 h-[190px] overflow-hidden rounded-xl bg-[#EAF1FB]">
                <HeroImage src={catalogEntry?.image} alt={serviceName || 'Service'} />
                <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-[#0B57D0] px-3 py-1 text-xs font-bold text-white shadow">
                  <CheckCircle2 size={13} />
                  {worker.is_verified ? 'Verified' : 'Local Service'}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-[#334155]">
                {ratingText && (
                  <span className="flex items-center gap-1">
                    <Star size={15} className="text-[#F5A300]" fill="currentColor" />
                    <span className="font-bold text-[#0F172A]">{ratingText}</span>
                    {reviewsText && (
                      <span className="text-[11px]">({reviewsText} reviews)</span>
                    )}
                  </span>
                )}

                {worker.experience_years != null && (
                  <span className="flex items-center gap-1">
                    <Briefcase size={14} className="text-[#0B2A5B]" />
                    {worker.experience_years}+ Years Exp.
                  </span>
                )}

                <span className="flex items-center gap-1">
                  <MapPin size={14} className="text-[#0B2A5B]" fill="currentColor" />
                  {locationLabel}
                </span>
              </div>

              <p className="mt-3 text-sm leading-5 text-[#334155]">
                {info.summary}
              </p>

              <ul className="mt-3 space-y-2.5 rounded-xl bg-[#EEF0FD] p-3.5 text-sm font-medium text-[#1E293B]">
                {[
                  'Skilled & Verified Worker',
                  'Affordable Pricing',
                  'Quick Service',
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2.5">
                    <span className="grid h-5 w-5 place-items-center rounded-full bg-[#5B4FD1] text-white">
                      <Check size={12} strokeWidth={3.5} />
                    </span>
                    {item}
                  </li>
                ))}
              </ul>

              <div className="mt-3 flex items-center gap-3 rounded-xl border border-[#E4EBF6] px-3 py-2.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#EAF1FB] text-sm font-extrabold text-[#0B57D0]">
                  {workerName.trim().slice(0, 1).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] text-[#64748B]">Booking with</p>
                  <p className="truncate text-sm font-bold text-[#0F172A]">
                    {workerName}
                  </p>
                </div>
              </div>

              {basePrice != null && (
                <div className="mt-3">
                  <span className="inline-block rounded-lg bg-[#EEF0FD] px-3 py-1 text-xs font-bold text-[#1E293B]">
                    Starting Price
                  </span>
                  <p className="mt-1 text-[28px] font-extrabold leading-8 text-[#0B57D0]">
                    ₹{basePrice}{' '}
                    <span className="text-lg font-bold">{priceSuffix}</span>
                  </p>
                </div>
              )}
            </div>
          </aside>

          {/* ------------------------ Right: steps ----------------------- */}
          <div className="min-w-0 space-y-4">
            <Stepper step={step} />

            {error && (
              <div
                role="alert"
                className="flex gap-2 rounded-xl border border-[#F8D0D0] bg-[#FDECEC] p-3 text-sm text-[#7F1D1D]"
              >
                <AlertCircle size={18} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {step === 1 ? (
              /* --------------------- Step 1: details ------------------- */
              <>
                <div className="rounded-2xl border-2 border-[#8B5CF6]/60 bg-[#F6F8FD] p-3 sm:p-4">
                  <h2 className="flex items-center gap-3 px-1 pb-3 text-xl font-extrabold text-[#0B1B3A]">
                    <CalendarDays size={26} className="text-[#0B2A5B]" />
                    Tell us more about your booking
                  </h2>

                  <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                    {/* Service location */}
                    <div className="rounded-xl border border-[#E4EBF6] bg-white p-3.5">
                      <h3 className="flex items-center gap-2 text-sm font-bold text-[#0B1B3A]">
                        <MapPin size={18} fill="currentColor" /> Service Location
                      </h3>

                      <div className="relative mt-2.5">
                        <input
                          value={city}
                          onChange={(event) => setCityInput(event.target.value)}
                          placeholder="e.g. Indore"
                          aria-label="Service location (city)"
                          className={`${inputClass} pr-11 font-medium`}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setCityInput(profile?.city || worker.city || '');
                            setAreaInput(null);
                          }}
                          aria-label="Use my saved city"
                          title="Use my saved city"
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#0B2A5B] hover:text-[#0B57D0]"
                        >
                          <Navigation size={18} fill="currentColor" />
                        </button>
                      </div>

                      <MapPreview
                        onChange={() => setShowLocationDetails((open) => !open)}
                      />

                      {showLocationDetails && (
                        <div className="mt-3 grid gap-2.5">
                          <input
                            value={area}
                            onChange={(event) => setAreaInput(event.target.value)}
                            placeholder="Area / Locality"
                            aria-label="Area or locality"
                            className={inputClass}
                          />
                          <input
                            value={address}
                            onChange={(event) => setAddress(event.target.value)}
                            placeholder="House number, street or landmark"
                            aria-label="Full address"
                            className={inputClass}
                          />
                        </div>
                      )}
                    </div>

                    {/* Work description */}
                    <div className="flex flex-col rounded-xl border border-[#E4EBF6] bg-white p-3.5">
                      <h3 className="flex items-center gap-2 text-sm font-bold text-[#0B1B3A]">
                        <Wrench size={18} /> Work Description{' '}
                        <span className="font-medium text-[#475569]">
                          (Optional)
                        </span>
                      </h3>

                      <textarea
                        value={description}
                        onChange={(event) => setDescription(event.target.value)}
                        maxLength={200}
                        placeholder="Tell the worker what needs to be done..."
                        aria-label="Work description"
                        className={`${inputClass} mt-2.5 min-h-[150px] flex-1 resize-none`}
                      />
                      <p className="mt-1.5 text-right text-xs text-[#64748B]">
                        {description.length}/200
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 grid gap-3 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
                    {/* Preferred time */}
                    <div className="rounded-xl border border-[#E4EBF6] bg-white p-3.5">
                      <h3 className="flex items-center gap-2 text-sm font-bold text-[#0B1B3A]">
                        <Clock3 size={18} /> Preferred Time
                      </h3>

                      <div
                        role="radiogroup"
                        aria-label="Preferred time"
                        className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4"
                      >
                        {TIME_SLOTS.map((item) => {
                          const available = slotAvailable(item);
                          const active = slot?.id === item.id;

                          return (
                            <button
                              key={item.id}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              disabled={!available}
                              onClick={() => setSlotId(item.id)}
                              className={`rounded-xl border px-2 py-2 text-center text-xs font-semibold leading-4 transition disabled:cursor-not-allowed disabled:opacity-45 ${
                                active
                                  ? 'border-[#0B57D0] bg-gradient-to-b from-[#0B57D0] to-[#0B3C91] text-white shadow'
                                  : 'border-[#CFDBF0] bg-white text-[#263956] hover:border-[#0B57D0]'
                              }`}
                            >
                              {active && <Check size={11} className="mr-1 inline" />}
                              {item.day}
                              <br />({item.range})
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Service type */}
                    <div className="rounded-xl border border-[#E4EBF6] bg-white p-3.5">
                      <h3 className="flex items-center gap-2 text-sm font-bold text-[#0B1B3A]">
                        <Settings size={18} /> Service Type
                      </h3>

                      <div className="relative mt-3">
                        <Home
                          size={17}
                          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#0B2A5B]"
                          fill="currentColor"
                        />
                        <select
                          value={urgency}
                          onChange={(event) => setUrgency(event.target.value)}
                          aria-label="Service type"
                          className={`${inputClass} appearance-none pl-10 pr-10 font-medium`}
                        >
                          {SERVICE_TYPES.map((type) => (
                            <option key={type.value} value={type.value}>
                              {type.label}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          size={16}
                          className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[#0F172A]"
                        />
                      </div>

                      {/* Only needed when the service can't be matched to a category */}
                      {serviceName && !defaultCategoryId && (
                        <label className="mt-3 block">
                          <span className="mb-1 block text-xs font-semibold text-[#475569]">
                            Closest service category
                          </span>
                          <select
                            value={selectedCategoryId}
                            onChange={(event) => setCategoryId(event.target.value)}
                            className={inputClass}
                          >
                            <option value="">Select a category</option>
                            {categories.map((category) => (
                              <option key={category.id} value={category.id}>
                                {category.name}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                    </div>
                  </div>

                  {/* Estimated price + secure */}
                  <div className="mt-3 grid gap-4 rounded-xl bg-[#E3ECFB] p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-center">
                    <div className="flex items-center gap-4">
                      <Wallet size={32} className="shrink-0 text-[#0B2A5B]" />
                      <div>
                        <p className="text-base font-bold text-[#0B1B3A]">
                          Estimated Price
                        </p>
                        {basePrice != null && upperPrice != null ? (
                          <>
                            <p className="text-[30px] font-extrabold leading-9 text-[#0B57D0]">
                              ₹{basePrice} – ₹{upperPrice}
                            </p>
                            <p className="text-xs text-[#475569]">
                              (Final price may vary based on work)
                            </p>
                          </>
                        ) : (
                          <p className="mt-1 text-sm text-[#475569]">
                            Select a service to see the estimate.
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-4 md:border-l md:border-[#9FB3D6] md:pl-6">
                      <ShieldCheck
                        size={44}
                        className="shrink-0 text-[#0B3C91]"
                        fill="currentColor"
                        stroke="white"
                      />
                      <div>
                        <p className="text-base font-bold text-[#0B1B3A]">
                          100% Secure &amp; Safe
                        </p>
                        <p className="text-xs leading-4 text-[#475569]">
                          Your payment and data
                          <br />
                          are fully protected
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
                  <Link
                    to={`/workers/${worker.id}`}
                    className="flex min-h-12 items-center justify-center gap-2 rounded-full border-2 border-[#0B2A5B] bg-white px-5 py-3 text-lg font-medium text-[#0B1B3A] transition hover:bg-[#EAF1FB]"
                  >
                    <MessageCircle size={22} /> Chat with Worker
                  </Link>

                  <button
                    type="button"
                    onClick={goToConfirm}
                    className="flex min-h-12 items-center justify-center gap-3 rounded-full bg-gradient-to-r from-[#0B3C91] to-[#0B57D0] px-5 py-3 text-lg font-bold text-white shadow-md shadow-[#0B57D0]/25 transition hover:brightness-110"
                  >
                    Confirm Booking <ArrowRight size={22} />
                  </button>
                </div>
              </>
            ) : (
              /* --------------------- Step 2: confirm ------------------- */
              <form onSubmit={handleConfirm} className="space-y-4">
                <Panel>
                  <h2 className="flex items-center gap-3 text-xl font-extrabold text-[#0B1B3A]">
                    <CheckCircle2 size={26} className="text-[#0B57D0]" />
                    Review and confirm your booking
                  </h2>

                  <dl className="mt-3">
                    <SummaryRow label="Worker" value={workerName} />
                    <SummaryRow
                      label="Service"
                      value={`${serviceName} – ${info.headline}`}
                    />
                    <SummaryRow
                      label="Service location"
                      value={
                        [address.trim(), area.trim(), city.trim()]
                          .filter(Boolean)
                          .join(', ') || '—'
                      }
                    />
                    <SummaryRow
                      label="Preferred time"
                      value={slot ? `${slot.day} (${slot.range})` : '—'}
                    />
                    <SummaryRow label="Service type" value={serviceTypeLabel} />
                    <SummaryRow
                      label="Work description"
                      value={description.trim() || 'Not provided'}
                    />
                    <SummaryRow
                      label="Estimated price"
                      value={
                        basePrice != null && upperPrice != null
                          ? `₹${basePrice} – ₹${upperPrice} (final price may vary)`
                          : 'To be confirmed'
                      }
                    />
                  </dl>

                  <p className="mt-3 rounded-xl bg-[#EEF3FD] p-3 text-xs leading-5 text-[#334155]">
                    Your request is sent to the local cooperative with{' '}
                    {workerName} as your preferred worker. You will be able to
                    track it under My Service Requests.
                  </p>
                </Panel>

                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setStep(1);
                    }}
                    disabled={submitting}
                    className="flex min-h-12 items-center justify-center gap-2 rounded-full border-2 border-[#0B2A5B] bg-white px-5 py-3 text-lg font-medium text-[#0B1B3A] transition hover:bg-[#EAF1FB] disabled:opacity-60"
                  >
                    <ArrowLeft size={22} /> Edit details
                  </button>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex min-h-12 items-center justify-center gap-3 rounded-full bg-gradient-to-r from-[#0B3C91] to-[#0B57D0] px-5 py-3 text-lg font-bold text-white shadow-md shadow-[#0B57D0]/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 size={22} className="animate-spin" />
                        Sending request...
                      </>
                    ) : (
                      <>
                        Confirm Booking <ArrowRight size={22} />
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}