
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronRight,
  Search,
  ClipboardList,
  MapPin,
  Clock3,
  Plus,
  AlertCircle,
  Loader2,
  Send,
  BriefcaseBusiness,
  CalendarDays,
} from 'lucide-react';

import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { Empty, ArrowIcon } from '../shared';

type WorkerProfile = {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  city: string | null;
  area: string | null;
  bio: string | null;
  created_at: string | null;
};

type ServiceCategory = {
  id: string;
  name: string;
};

type ServiceRequest = {
  id: string;
  title: string;
  city: string;
  area: string | null;
  status: string;
  routing_status: string;
  urgency: string;
  created_at: string;
};

const inputClass =
  'w-full rounded-xl border border-[#EAF1FB] bg-white px-4 py-3 text-sm text-[#102C59] outline-none transition placeholder:text-[#385477] focus:border-[#FF6B00] focus:ring-2 focus:ring-[#FF6B00]/10 disabled:bg-[#F4F7FC]';

const labelClass =
  'mb-2 block text-sm font-semibold text-[#102C59]';

function CustomerPageIntro({
  eyebrow,
  title,
  text,
}: {
  eyebrow: string;
  title: string;
  text: string;
}) {
  return (
    <header className="rounded-2xl border border-[#EAF1FB] bg-white p-5 shadow-sm sm:p-7">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#FF6B00]">
        {eyebrow}
      </p>
      <h1 className="mt-2 font-display text-2xl font-extrabold text-[#102C59] sm:text-3xl">
        {title}
      </h1>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-[#385477] sm:text-base">
        {text}
      </p>
    </header>
  );
}

function WorkerAvatar({
  worker,
  size = 'h-12 w-12',
}: {
  worker: WorkerProfile;
  size?: string;
}) {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <div
      className={`grid ${size} shrink-0 place-items-center overflow-hidden rounded-xl bg-[#FFF1E8] font-bold text-[#FF6B00]`}
    >
      {worker.avatar_url && !imageFailed ? (
        <img
          src={worker.avatar_url}
          alt=""
          loading="lazy"
          onError={() => setImageFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        (worker.display_name || 'W').trim().slice(0, 1).toUpperCase() || 'W'
      )}
    </div>
  );
}

function getLocalDate() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function requestStatusLabel(status: string) {
  const labels: Record<string, string> = {
    awaiting_cooperative: 'Finding cooperative',
    coordinating: 'Cooperative coordinating',
    assigned: 'Worker assigned',
    in_progress: 'Service in progress',
    completed: 'Completed',
    cancelled: 'Cancelled',
  };

  return labels[status] || status.replace(/_/g, ' ');
}

function routingLabel(status: string) {
  if (status === 'matched') return 'Cooperative matched';
  if (status === 'unmatched') return 'Looking for a cooperative';
  return 'Routing pending';
}

function StatusBadge({ status }: { status: string }) {
  const isCompleted = status === 'completed';
  const isCancelled = status === 'cancelled';
  const isAssigned = status === 'assigned';

  const colorClass = isCompleted
    ? 'bg-[#EAF1FB] text-[#173E78]'
    : isCancelled
      ? 'bg-[#FFF1E8] text-[#102C59]'
      : isAssigned
        ? 'bg-[#EAF1FB] text-[#173E78]'
        : 'bg-[#FFF1E8] text-[#102C59]';

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${colorClass}`}
    >
      {requestStatusLabel(status)}
    </span>
  );
}

function StatCard({
  label,
  value,
  icon,
  description,
}: {
  label: string;
  value: string | number;
  icon: ReactNode;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-[#EAF1FB] bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#385477] sm:text-sm">
            {label}
          </p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-[#102C59] sm:text-3xl">
            {value}
          </p>
          <p className="mt-1 text-xs text-[#385477]">{description}</p>
        </div>

        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#FFF1E8] text-[#FF6B00] sm:h-11 sm:w-11">
          {icon}
        </div>
      </div>
    </div>
  );
}

/**
 * Customer overview and service request management.
 */
export function CustomerOverview() {
  const { user, profile } = useAuth();

  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [requests, setRequests] = useState<ServiceRequest[]>([]);

  const [loadingCategories, setLoadingCategories] = useState(true);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [loadError, setLoadError] = useState('');
  const [message, setMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const [categoryId, setCategoryId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [city, setCity] = useState(profile?.city || '');
  const [area, setArea] = useState(profile?.area || '');
  const [address, setAddress] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [preferredTime, setPreferredTime] = useState('');
  const [budgetMin, setBudgetMin] = useState('');
  const [budgetMax, setBudgetMax] = useState('');
  const [urgency, setUrgency] = useState('normal');

  useEffect(() => {
    if (profile?.city) setCity(profile.city);
    if (profile?.area) setArea(profile.area);
  }, [profile?.city, profile?.area]);

  useEffect(() => {
    let cancelled = false;

    const loadCategories = async () => {
      const client = supabase;

      if (!client) {
        setLoadingCategories(false);
        setErrorMessage('Supabase is not configured.');
        return;
      }

      setLoadingCategories(true);

      const { data, error } = await client
        .from('skill_categories')
        .select('id, name')
        .order('name');

      if (cancelled) return;

      if (error) {
        console.error('Unable to load service categories:', error);
        setErrorMessage('Unable to load service categories. Please refresh the page.');
        setCategories([]);
      } else {
        const rows = (data ?? []) as ServiceCategory[];
        setCategories(rows);

        if (rows.length > 0) {
          setCategoryId((current) => current || rows[0].id);
        }
      }

      setLoadingCategories(false);
    };

    void loadCategories();

    return () => {
      cancelled = true;
    };
  }, []);

  const loadRequests = async () => {
    const client = supabase;

    if (!client || !user) {
      setRequests([]);
      setLoadingRequests(false);
      return;
    }

    setLoadingRequests(true);
    setLoadError('');

    const { data, error } = await client
      .from('service_requests')
      .select(
        'id, title, city, area, status, routing_status, urgency, created_at',
      )
      .eq('customer_id', user.id)
      .order('created_at', { ascending: false })
      .limit(5);

    if (error) {
      console.error('Unable to load customer service requests:', error);
      setRequests([]);
      setLoadError(error.message);
    } else {
      setRequests((data ?? []) as ServiceRequest[]);
    }

    setLoadingRequests(false);
  };

  useEffect(() => {
    void loadRequests();
  }, [user]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const client = supabase;

    setMessage('');
    setErrorMessage('');

    if (!client || !user) {
      setErrorMessage('Please log in again to create a service request.');
      return;
    }

    if (!categoryId) {
      setErrorMessage('Please select a service category.');
      return;
    }

    if (!city.trim()) {
      setErrorMessage('Please enter your city.');
      return;
    }

    if (budgetMin && Number(budgetMin) <= 0) {
      setErrorMessage('Minimum budget must be greater than zero.');
      return;
    }

    if (budgetMax && Number(budgetMax) <= 0) {
      setErrorMessage('Maximum budget must be greater than zero.');
      return;
    }

    if (budgetMin && budgetMax && Number(budgetMax) < Number(budgetMin)) {
      setErrorMessage('Maximum budget cannot be lower than minimum budget.');
      return;
    }

    setSubmitting(true);

    try {
      const { error } = await client.from('service_requests').insert({
        customer_id: user.id,
        category_id: categoryId,
        title: title.trim(),
        description: description.trim(),
        city: city.trim(),
        area: area.trim() || null,
        address: address.trim() || null,
        preferred_date: preferredDate || null,
        preferred_time: preferredTime || null,
        budget_min: budgetMin ? Number(budgetMin) : null,
        budget_max: budgetMax ? Number(budgetMax) : null,
        urgency,
      });

      if (error) {
        console.error('Service request creation failed:', error);
        setErrorMessage(error.message);
        return;
      }

      setMessage(
        'Your service request has been submitted successfully. You can track its status below.',
      );

      setTitle('');
      setDescription('');
      setAddress('');
      setPreferredDate('');
      setPreferredTime('');
      setBudgetMin('');
      setBudgetMax('');
      setUrgency('normal');

      await loadRequests();
    } catch (error) {
      console.error('Unexpected service request error:', error);
      setErrorMessage('Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const completedCount = requests.filter(
    (request) => request.status === 'completed',
  ).length;

  const activeCount = requests.filter(
    (request) => !['completed', 'cancelled'].includes(request.status),
  ).length;

  return (
    <div className="space-y-6 bg-[#F4F7FC] sm:space-y-8">

      <CustomerPageIntro
        eyebrow="Customer workspace"
        title={`Welcome, ${profile?.display_name || 'customer'}.`}
        text="Request trusted local services and track your service coordination in one place."
      />

      {/* Statistics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <StatCard
          label="Recent requests"
          value={loadingRequests ? '—' : requests.length}
          icon={<ClipboardList size={21} />}
          description="Your latest requests"
        />

        <StatCard
          label="Completed"
          value={loadingRequests ? '—' : completedCount}
          icon={<CheckCircle2 size={21} />}
          description="Successfully completed"
        />

        <div className="col-span-2 sm:col-span-1">
          <StatCard
            label="Active requests"
            value={loadingRequests ? '—' : activeCount}
            icon={<BriefcaseBusiness size={21} />}
            description="Currently in progress"
          />
        </div>
      </div>

      {/* Request form and information */}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(270px,0.6fr)]">

        <section className="overflow-hidden rounded-2xl border border-[#EAF1FB] bg-white shadow-sm">

          {/* Form heading */}
          <div className="bg-gradient-to-r from-[#102C59] to-[#173E78] p-5 text-white sm:p-7">
            <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-[#FF6B00] text-white shadow-lg shadow-[#102C59]/20">
              <Plus size={22} />
            </div>

            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#FFF1E8]">
              New service request
            </p>

            <h2 className="mt-2 text-xl font-bold sm:text-2xl">
              What service do you need?
            </h2>

            <p className="mt-2 max-w-xl text-sm leading-6 text-[#EAF1FB]">
              Tell us what you need. Your selected service category and location
              will be included with your request.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 p-4 sm:p-7">

            {errorMessage && (
              <div
                role="alert"
                className="flex gap-2 rounded-xl border border-[#FFF1E8] bg-[#FFF1E8] p-3 text-sm text-[#102C59]"
              >
                <AlertCircle size={18} className="mt-0.5 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {message && (
              <div
                role="status"
                className="flex gap-2 rounded-xl border border-[#EAF1FB] bg-[#EAF1FB] p-3 text-sm text-[#173E78]"
              >
                <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
                <span>{message}</span>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">

              <label className="block sm:col-span-2">
                <span className={labelClass}>
                  Service category <span className="text-[#FF6B00]">*</span>
                </span>

                <select
                  required
                  value={categoryId}
                  onChange={(event) => setCategoryId(event.target.value)}
                  disabled={loadingCategories || categories.length === 0}
                  className={inputClass}
                >
                  {loadingCategories && (
                    <option value="">Loading categories...</option>
                  )}

                  {!loadingCategories && categories.length === 0 && (
                    <option value="">No service categories available</option>
                  )}

                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block sm:col-span-2">
                <span className={labelClass}>
                  Request title <span className="text-[#FF6B00]">*</span>
                </span>

                <input
                  required
                  maxLength={120}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Example: Need an electrician for home wiring"
                  className={inputClass}
                />
              </label>

              <label className="block sm:col-span-2">
                <span className={labelClass}>
                  Describe your requirement <span className="text-[#FF6B00]">*</span>
                </span>

                <textarea
                  required
                  minLength={10}
                  maxLength={2000}
                  rows={4}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Explain the work, problem or service you need..."
                  className={`${inputClass} resize-y`}
                />
              </label>

              <label className="block">
                <span className={labelClass}>
                  City <span className="text-[#FF6B00]">*</span>
                </span>

                <div className="relative">
                  <MapPin
                    size={17}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#FF6B00]"
                  />

                  <input
                    required
                    value={city}
                    onChange={(event) => setCity(event.target.value)}
                    placeholder="e.g. Indore"
                    className={`${inputClass} pl-10`}
                  />
                </div>
              </label>

              <label className="block">
                <span className={labelClass}>Area / Locality</span>

                <input
                  value={area}
                  onChange={(event) => setArea(event.target.value)}
                  placeholder="e.g. Vijay Nagar"
                  className={inputClass}
                />
              </label>

              <label className="block sm:col-span-2">
                <span className={labelClass}>Full address (optional)</span>

                <input
                  value={address}
                  onChange={(event) => setAddress(event.target.value)}
                  placeholder="House number, street or landmark"
                  className={inputClass}
                />
              </label>

              <label className="block">
                <span className={labelClass}>Preferred date</span>

                <div className="relative">
                  <CalendarDays
                    size={17}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#FF6B00]"
                  />

                  <input
                    type="date"
                    min={getLocalDate()}
                    value={preferredDate}
                    onChange={(event) => setPreferredDate(event.target.value)}
                    className={`${inputClass} pl-10`}
                  />
                </div>
              </label>

              <label className="block">
                <span className={labelClass}>Preferred time</span>

                <div className="relative">
                  <Clock3
                    size={17}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#FF6B00]"
                  />

                  <input
                    type="time"
                    value={preferredTime}
                    onChange={(event) => setPreferredTime(event.target.value)}
                    className={`${inputClass} pl-10`}
                  />
                </div>
              </label>

              <label className="block">
                <span className={labelClass}>Minimum budget (₹)</span>

                <input
                  type="number"
                  min="1"
                  step="1"
                  value={budgetMin}
                  onChange={(event) => setBudgetMin(event.target.value)}
                  placeholder="Optional"
                  className={inputClass}
                />
              </label>

              <label className="block">
                <span className={labelClass}>Maximum budget (₹)</span>

                <input
                  type="number"
                  min="1"
                  step="1"
                  value={budgetMax}
                  onChange={(event) => setBudgetMax(event.target.value)}
                  placeholder="Optional"
                  className={inputClass}
                />
              </label>

              <label className="block sm:col-span-2">
                <span className={labelClass}>Priority</span>

                <select
                  value={urgency}
                  onChange={(event) => setUrgency(event.target.value)}
                  className={inputClass}
                >
                  <option value="normal">Normal</option>
                  <option value="urgent">Urgent</option>
                  <option value="emergency">Emergency</option>
                </select>
              </label>
            </div>

            <div className="flex gap-3 rounded-xl border border-[#EAF1FB] bg-[#EAF1FB] p-3.5">
              <MapPin
                size={18}
                className="mt-0.5 shrink-0 text-[#173E78]"
              />

              <p className="text-xs leading-5 text-[#385477]">
                Your selected category and location are included with the
                request. Track any status updates in My Service Requests.
              </p>
            </div>

            <button
              type="submit"
              disabled={
                submitting ||
                loadingCategories ||
                categories.length === 0
              }
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#FF6B00] px-5 py-3.5 font-semibold text-white shadow-md shadow-[#102C59]/10 transition hover:bg-[#E85F00] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#102C59]"
            >
              {submitting ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  Submitting request...
                </>
              ) : (
                <>
                  <Send size={17} />
                  Submit Service Request
                </>
              )}
            </button>
          </form>
        </section>

        {/* Information cards */}
        <div className="space-y-5">

          <section className="rounded-2xl border border-[#EAF1FB] bg-white p-5 shadow-sm sm:p-6">
            <h2 className="font-bold text-[#102C59]">Find local workers</h2>

            <p className="mt-2 text-sm leading-6 text-[#385477]">
              Explore public worker profiles and learn about available skills.
            </p>

            <Link
              to="/customer/workers"
              className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#102C59] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#173E78] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF6B00]"
            >
              Find workers <ArrowIcon />
            </Link>
          </section>

          <section className="rounded-2xl border border-[#EAF1FB] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-3">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-[#FFF1E8] text-[#FF6B00]">
                <MapPin size={21} />
              </div>

              <div>
                <h2 className="font-bold text-[#102C59]">
                  Local cooperative network
                </h2>
                <p className="mt-1 text-xs text-[#385477]">
                  Location-based service coordination
                </p>
              </div>
            </div>

            <p className="mt-4 text-sm leading-6 text-[#385477]">
              The selected service category and area are included with your
              request to support service coordination.
            </p>
          </section>

          <section className="rounded-2xl border border-[#EAF1FB] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-3">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-[#EAF1FB] text-[#173E78]">
                <Clock3 size={21} />
              </div>

              <div>
                <h2 className="font-bold text-[#102C59]">
                  Request tracking
                </h2>
                <p className="mt-1 text-xs text-[#385477]">
                  Stay updated on your requests
                </p>
              </div>
            </div>

            <p className="mt-4 text-sm leading-6 text-[#385477]">
              Check whether your request is awaiting a cooperative, being
              coordinated or has a worker assigned.
            </p>
          </section>
        </div>
      </div>

      {/* My Service Requests */}
      <section className="space-y-4">

        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#FF6B00]">
              Your activity
            </p>

            <h2 className="mt-1 text-xl font-bold text-[#102C59] sm:text-2xl">
              My Service Requests
            </h2>

            <p className="mt-1 text-sm text-[#385477]">
              Track the latest service requests submitted from your account.
            </p>
          </div>

          <span                     className="rounded-full bg-[#FFF1E8] px-3 py-1.5 text-xs font-semibold text-[#102C59]">
            {requests.length} recent
          </span>
        </div>

        {loadError && (
          <div
            role="alert"
            className="rounded-xl border border-[#FFF1E8] bg-[#FFF1E8] p-4 text-sm text-[#102C59]"
          >
            Unable to load your requests: {loadError}
          </div>
        )}

        {loadingRequests ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#EAF1FB] bg-white p-8 text-sm text-[#385477]">
            <Loader2 size={18} className="animate-spin text-[#FF6B00]" />
            Loading your requests...
          </div>
        ) : requests.length === 0 ? (
          <div className="rounded-2xl border border-[#EAF1FB] bg-white p-5 sm:p-7">
            <Empty
              title="No service requests yet"
              text="Your submitted service requests will appear here with their cooperative routing status."
            />
          </div>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {requests.map((request) => (
              <article
                key={request.id}
                className="flex flex-col gap-4 rounded-2xl border border-[#EAF1FB] bg-white p-4 shadow-sm transition hover:border-[#FFF1E8] hover:shadow-md sm:flex-row sm:items-center sm:justify-between sm:p-5"
              >
                <div className="flex min-w-0 gap-3">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#FFF1E8] text-[#FF6B00]">
                    <ClipboardList size={20} />
                  </div>

                  <div className="min-w-0">
                    <h3 className="truncate font-bold text-[#102C59]">
                      {request.title}
                    </h3>

                    <p className="mt-1 flex items-center gap-1 text-xs text-[#385477]">
                      <MapPin size={13} />
                      {[request.area, request.city]
                        .filter(Boolean)
                        .join(', ')}
                    </p>

                    <p className="mt-2 text-xs font-semibold text-[#173E78]">
                      {routingLabel(request.routing_status)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  <StatusBadge status={request.status} />

                  {request.urgency !== 'normal' && (
                    <span className="rounded-full bg-[#FFF1E8] px-3 py-1.5 text-xs font-semibold capitalize text-[#102C59]">
                      {request.urgency}
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/**
 * Customer worker directory.
 */
export function CustomerWorkers() {
  const [workers, setWorkers] = useState<WorkerProfile[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    const client = supabase;

    if (!client) {
      setWorkers([]);
      setLoading(false);
      setLoadError(
        'Supabase is not configured. Check your environment variables.',
      );
      return;
    }

    let cancelled = false;

    const loadWorkers = async () => {
      setLoading(true);
      setLoadError('');

      const loadedWorkers: WorkerProfile[] = [];
      const pageSize = 500;
      let offset = 0;

      while (true) {
        const { data, error } = await client
          .from('public_worker_profiles')
          .select(
            'id, display_name, avatar_url, city, area, bio, created_at',
          )
          .order('created_at', { ascending: false })
          .order('id', { ascending: true })
          .range(offset, offset + pageSize - 1);

        if (cancelled) return;

        if (error) {
          console.error('Unable to load public worker profiles:', error);
          setWorkers([]);
          setLoadError(
            `${error.message}. Check that the public_worker_profiles view exists and is accessible.`,
          );
          setLoading(false);
          return;
        }

        const page = (data ?? []) as WorkerProfile[];
        loadedWorkers.push(...page);

        if (page.length < pageSize) break;
        offset += pageSize;
      }

      setWorkers(loadedWorkers);
      setLoading(false);
    };

    void loadWorkers().catch((error: unknown) => {
      console.error('Unable to load public worker directory:', error);

      if (!cancelled) {
        setWorkers([]);
        setLoadError(
          'Something went wrong while loading workers. Please try again.',
        );
        setLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const term = search.trim().toLocaleLowerCase();

  const filteredWorkers = term
    ? workers.filter((worker) =>
        [
          worker.display_name ?? '',
          worker.city ?? '',
          worker.area ?? '',
          worker.bio ?? '',
        ]
          .join(' ')
          .toLocaleLowerCase()
          .includes(term),
      )
    : workers;

  return (
    <div className="space-y-6 bg-[#F4F7FC]">

      <CustomerPageIntro
        eyebrow="Find workers"
        title="Search public worker profiles."
        text="Public profiles show only information workers have chosen to share."
      />

      <div className="flex items-center gap-3 rounded-2xl border border-[#EAF1FB] bg-white p-3 shadow-sm">
        <Search className="ml-2 shrink-0 text-[#FF6B00]" />

        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by name, city, area or bio"
          className="min-w-0 flex-1 bg-transparent px-2 py-3 text-sm text-[#102C59] outline-none placeholder:text-[#385477] focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
          aria-label="Search workers by name, city, area or bio"
        />
      </div>

      {loadError && (
        <div
          role="alert"
          className="rounded-xl border border-[#FFF1E8] bg-[#FFF1E8] p-4 text-sm text-[#102C59]"
        >
          {loadError}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">

        {filteredWorkers.map((worker) => (
          <article
            className="flex h-full flex-col rounded-2xl border border-[#EAF1FB] bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-1 hover:border-[#FFF1E8] hover:shadow-lg sm:p-6"
            key={worker.id}
          >
            <div className="flex items-center gap-3">
              <WorkerAvatar worker={worker} />

              <div className="min-w-0">
                <h2 className="truncate font-bold text-[#102C59]">
                  {worker.display_name || 'Worker'}
                </h2>

                <p className="text-sm text-[#385477]">
                  {[worker.city, worker.area]
                    .filter(Boolean)
                    .join(', ') || 'Location not listed'}
                </p>
              </div>
            </div>

            <p className="mt-4 line-clamp-3 text-sm leading-6 text-[#385477]">
              {worker.bio ||
                'Worker profile available for service requests.'}
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              <span className="rounded-full bg-[#EAF1FB] px-3 py-1 text-xs font-medium text-[#173E78]">
                Skills not listed publicly
              </span>
            </div>

            <dl className="mt-4 grid gap-2 border-t border-[#EAF1FB] pt-4 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-[#385477]">Experience</dt>
                <dd className="text-right font-medium text-[#102C59]">
                  Not specified
                </dd>
              </div>

              <div className="flex justify-between gap-3">
                <dt className="text-[#385477]">Expected wages</dt>
                <dd className="text-right font-medium text-[#102C59]">
                  Not specified
                </dd>
              </div>
            </dl>

            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#385477]">
              <span>Verification status not provided</span>

              {worker.created_at && (
                <span>
                  Joined{' '}
                  {new Date(worker.created_at).toLocaleDateString('en-IN')}
                </span>
              )}
            </div>

            <div className="mt-auto grid grid-cols-1 gap-2 pt-5 sm:grid-cols-2">
              <Link
                to={`/workers/${worker.id}`}
                className="inline-flex min-h-11 items-center justify-center gap-1 rounded-xl border border-[#102C59] px-4 py-2 text-sm font-semibold text-[#102C59] transition hover:bg-[#EAF1FB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF6B00]"
              >
                View Profile <ChevronRight size={15} />
              </Link>

              <Link
                to="/customer"
                className="inline-flex min-h-11 items-center justify-center gap-1 rounded-xl bg-[#FF6B00] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#E85F00] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#102C59]"
              >
                Request Service <ArrowIcon />
              </Link>
            </div>
          </article>
        ))}

        {!loading && !loadError && filteredWorkers.length === 0 && (
          <div className="sm:col-span-2 xl:col-span-3">
            <Empty
              title={
                term
                  ? 'No matching workers found'
                  : 'No public worker profiles yet'
              }
              text={
                term
                  ? 'Try another name, city, area or bio keyword.'
                  : 'Workers will appear here when their profiles are eligible for public discovery.'
              }
            />
          </div>
        )}

        {loading && (
          <div className="py-8 text-center text-sm text-[#385477] sm:col-span-2 xl:col-span-3">
            <Loader2
              size={20}
              className="mx-auto mb-2 animate-spin text-[#FF6B00]"
            />
            Loading worker profiles...
          </div>
        )}
      </div>
    </div>
  );
}
