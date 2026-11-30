
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';

type Worker = {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  city: string | null;
  area: string | null;
  bio: string | null;
  created_at: string | null;
};

type WorkerDetailsData = {
  experience_years: number | null;
  expected_wage: number | null;
  wage_basis: string | null;
  verification_status: 'pending' | 'verified' | 'rejected' | null;
};

type WorkerSkill = {
  skill_name: string;
};

type WorkerAvailabilityRecord = {
  weekday: number;
  start_time: string;
  end_time: string;
  available: boolean;
};

const publicWorkerFields =
  'id, display_name, avatar_url, city, area, bio, created_at';

const availabilityWeek = [
  { weekday: 1, name: 'Monday' },
  { weekday: 2, name: 'Tuesday' },
  { weekday: 3, name: 'Wednesday' },
  { weekday: 4, name: 'Thursday' },
  { weekday: 5, name: 'Friday' },
  { weekday: 6, name: 'Saturday' },
  { weekday: 0, name: 'Sunday' },
];

const formatAvailabilityTime = (time: string) => {
  const [hoursText, minutesText] = time.split(':');
  const hours = Number(hoursText);
  const minutes = Number(minutesText);

  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) {
    return time;
  }

  const period = hours >= 12 ? 'PM' : 'AM';
  const displayHour = hours % 12 || 12;

  return `${displayHour}:${String(minutes).padStart(2, '0')} ${period}`;
};

export default function WorkerDetails() {
  const routerLocation = useLocation();
  const navigate = useNavigate();

  const { session, user, profile, profileLoading } = useAuth();

  const id = routerLocation.pathname.split('/').pop();

  const [worker, setWorker] = useState<Worker | null>(null);
  const [workerDetails, setWorkerDetails] =
    useState<WorkerDetailsData | null>(null);

  const [skills, setSkills] = useState<WorkerSkill[]>([]);
  const [availability, setAvailability] =
    useState<WorkerAvailabilityRecord[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [detailsLoading, setDetailsLoading] = useState(true);
  const [detailsError, setDetailsError] = useState('');

  const [skillsLoading, setSkillsLoading] = useState(true);
  const [skillsError, setSkillsError] = useState('');

  const [availabilityLoading, setAvailabilityLoading] = useState(true);
  const [availabilityError, setAvailabilityError] = useState('');

  const [avatarFailed, setAvatarFailed] = useState(false);

  const [bookingFormOpen, setBookingFormOpen] = useState(() => {
    const state = routerLocation.state as {
      bookingRequested?: unknown;
    } | null;

    return state?.bookingRequested === true;
  });

  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [bookingSuccess, setBookingSuccess] = useState('');

  const bookingSubmissionLock = useRef(false);

  useEffect(() => {
    const client = supabase;

    setWorker(null);
    setWorkerDetails(null);
    setSkills([]);
    setAvailability([]);

    setLoading(true);
    setLoadError('');

    setDetailsLoading(true);
    setDetailsError('');

    setSkillsLoading(true);
    setSkillsError('');

    setAvailabilityLoading(true);
    setAvailabilityError('');

    if (!client || !id) {
      setLoading(false);
      setDetailsLoading(false);
      setSkillsLoading(false);
      setAvailabilityLoading(false);

      if (!client) {
        setLoadError(
          'Supabase is not configured. Check your environment variables.',
        );
      }

      return;
    }

    let cancelled = false;

    const loadWorker = async () => {
      let baseProfileLoaded = false;

      try {
        setAvatarFailed(false);

        const { data, error } = await client
          .from('public_worker_profiles')
          .select(publicWorkerFields)
          .eq('id', id)
          .maybeSingle();

        if (cancelled) return;

        if (error) {
          console.error(
            'Unable to load public worker profile:',
            error,
          );

          setLoadError(
            'Unable to load this worker profile. Please try again later.',
          );

          return;
        }

        if (!data) return;

        baseProfileLoaded = true;

        setWorker(data as Worker);
        setLoading(false);

        const [
          detailsResult,
          skillsResult,
          availabilityResult,
        ] = await Promise.all([
          client
            .from('worker_profiles')
            .select(
              'experience_years, expected_wage, wage_basis, verification_status',
            )
            .eq('user_id', id)
            .maybeSingle(),

          client
            .from('worker_skills')
            .select(`
              id,
              experience_years,
              skills (
                name
              )
            `)
            .eq('worker_id', id),

          client
            .from('public_worker_availability')
            .select('weekday, start_time, end_time, available')
            .eq('worker_id', id),
        ]);

        if (cancelled) return;

        if (detailsResult.error) {
          console.error(
            'Unable to load public worker experience and wages:',
            detailsResult.error,
          );

          setDetailsError(
            'Experience and wage details could not be loaded.',
          );
        } else {
          setWorkerDetails(
            detailsResult.data as WorkerDetailsData | null,
          );
        }

        if (skillsResult.error) {
          console.error(
            'Unable to load public worker skills:',
            skillsResult.error,
          );

          setSkillsError('Skills could not be loaded.');
        } else {
          const loadedSkills: WorkerSkill[] = [];

          for (const item of skillsResult.data ?? []) {
            const skillData = item.skills as unknown as
              | { name: string }
              | { name: string }[]
              | null;

            let skillName: string | undefined;

            if (Array.isArray(skillData)) {
              skillName = skillData[0]?.name;
            } else {
              skillName = skillData?.name;
            }

            if (typeof skillName === 'string') {
              loadedSkills.push({
                skill_name: skillName,
              });
            }
          }

          setSkills(loadedSkills);
        }

        if (availabilityResult.error) {
          console.error(
            'Unable to load public worker availability:',
            availabilityResult.error,
          );

          setAvailabilityError(
            'Weekly availability could not be loaded.',
          );
        } else {
          setAvailability(
            (availabilityResult.data ?? []) as WorkerAvailabilityRecord[],
          );
        }
      } catch (error) {
        console.error(
          'Unable to load worker profile data:',
          error,
        );

        if (cancelled) return;

        if (baseProfileLoaded) {
          setDetailsError(
            'Experience and wage details could not be loaded.',
          );

          setSkillsError('Skills could not be loaded.');

          setAvailabilityError(
            'Weekly availability could not be loaded.',
          );
        } else {
          setLoadError(
            'Unable to load this worker profile. Please try again later.',
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
          setDetailsLoading(false);
          setSkillsLoading(false);
          setAvailabilityLoading(false);
        }
      }
    };

    void loadWorker().catch((error: unknown) => {
      console.error(
        'Unable to load public worker profile:',
        error,
      );

      if (!cancelled) {
        setLoadError(
          'Unable to load this worker profile. Please try again later.',
        );

        setLoading(false);
        setAvailabilityLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [id]);

  const location = worker
    ? [worker.city, worker.area].filter(Boolean).join(', ')
    : '';

  const wageBasisLabels: Record<string, string> = {
    hourly: 'per hour',
    daily: 'per day',
    monthly: 'per month',
    per_job: 'per job',
  };

  const expectedWage = workerDetails?.expected_wage;
  const wageBasis = workerDetails?.wage_basis;

  const wageDisplay =
    expectedWage == null
      ? 'Wages not specified'
      : `${new Intl.NumberFormat('en-IN', {
          style: 'currency',
          currency: 'INR',
          maximumFractionDigits: 0,
        }).format(expectedWage)}${
          wageBasis
            ? ` ${wageBasisLabels[wageBasis] ?? wageBasis}`
            : ''
        }`;

  const todayLocal = new Date();

  const minimumBookingDate = `${todayLocal.getFullYear()}-${String(
    todayLocal.getMonth() + 1,
  ).padStart(2, '0')}-${String(todayLocal.getDate()).padStart(2, '0')}`;

  const openBookingForm = () => {
    setBookingError('');
    setBookingSuccess('');

    if (!session || !user) {
      navigate('/login', {
        state: {
          from: `${routerLocation.pathname}${routerLocation.search}`,
          bookingRequested: true,
        },
      });

      return;
    }

    if (profileLoading) {
      setBookingError(
        'Checking your account permissions. Please try again shortly.',
      );

      return;
    }

    if (!profile || profile.id !== user.id) {
      setBookingError(
        'Your customer profile could not be verified. Please sign in again.',
      );

      return;
    }

    if (profile.role !== 'customer') {
      setBookingError(
        'Only customer accounts can request a worker booking.',
      );

      return;
    }

    if (profile.account_status !== 'active') {
      setBookingError(
        'Your account must be active to request a booking.',
      );

      return;
    }

    setBookingFormOpen(true);
  };

  const submitBooking = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    if (bookingSubmissionLock.current || bookingBusy) return;

    const client = supabase;

    if (
      !client ||
      !user ||
      !profile ||
      profile.id !== user.id ||
      profile.role !== 'customer' ||
      profile.account_status !== 'active' ||
      !worker
    ) {
      setBookingError(
        'Only a signed-in customer can submit this booking request.',
      );

      return;
    }

    const formData = new FormData(event.currentTarget);

    const serviceTitle = String(
      formData.get('service_title') ?? '',
    ).trim();

    const serviceLocation = String(
      formData.get('location') ?? '',
    ).trim();

    const bookingDate = String(
      formData.get('booking_date') ?? '',
    );

    const startTime = String(
      formData.get('start_time') ?? '',
    );

    const endTime = String(
      formData.get('end_time') ?? '',
    );

    const description = String(
      formData.get('description') ?? '',
    ).trim();

    const amountText = String(
      formData.get('agreed_amount') ?? '',
    ).trim();

    if (
      !serviceTitle ||
      !serviceLocation ||
      !bookingDate ||
      !startTime
    ) {
      setBookingError(
        'Complete the required service, location, date, and start-time fields.',
      );

      return;
    }

    const scheduledStart = new Date(
      `${bookingDate}T${startTime}`,
    );

    const scheduledEnd = endTime
      ? new Date(`${bookingDate}T${endTime}`)
      : null;

    if (
      Number.isNaN(scheduledStart.getTime()) ||
      scheduledStart <= new Date()
    ) {
      setBookingError(
        'Choose a valid date and start time in the future.',
      );

      return;
    }

    if (
      scheduledEnd &&
      (
        Number.isNaN(scheduledEnd.getTime()) ||
        scheduledEnd <= scheduledStart
      )
    ) {
      setBookingError(
        'The end time must be later than the start time on the selected date.',
      );

      return;
    }

    let agreedAmount: number | undefined;

    if (amountText) {
      agreedAmount = Number(amountText);

      if (
        !Number.isFinite(agreedAmount) ||
        agreedAmount <= 0
      ) {
        setBookingError(
          'Enter an amount greater than zero, or leave it blank.',
        );

        return;
      }
    }

    bookingSubmissionLock.current = true;

    setBookingBusy(true);
    setBookingError('');
    setBookingSuccess('');

    try {
      const { error } = await client.from('bookings').insert({
        customer_id: user.id,
        worker_id: worker.id,
        service_title: serviceTitle,
        location: serviceLocation,
        scheduled_start: scheduledStart.toISOString(),
        ...(scheduledEnd
          ? { scheduled_end: scheduledEnd.toISOString() }
          : {}),
        ...(description ? { description } : {}),
        ...(agreedAmount !== undefined
          ? { agreed_amount: agreedAmount }
          : {}),
      });

      if (error) {
        console.error(
          'Unable to create booking request:',
          error,
        );

        setBookingError(
          `Booking request failed: ${error.message}`,
        );

        return;
      }

      setBookingSuccess(
        'Booking request sent. It is pending worker confirmation.',
      );

      setBookingFormOpen(false);
    } catch (error) {
      console.error(
        'Unable to create booking request:',
        error,
      );

      setBookingError(
        'An unexpected error occurred while sending the booking request.',
      );
    } finally {
      bookingSubmissionLock.current = false;
      setBookingBusy(false);
    }
  };

  return (
    <>
      <Header />

      <main className="container-shell py-10 sm:py-16">
        {loading ? (
          <p className="py-20 text-center text-muted">
            Loading worker profile…
          </p>
        ) : loadError ? (
          <p
            role="alert"
            className="py-20 text-center text-red-700"
          >
            {loadError}
          </p>
        ) : worker ? (
          <div className="mx-auto max-w-4xl min-w-0">
            <Link
              to="/workers"
              className="text-sm font-bold text-teal"
            >
              ← Back to workers
            </Link>

            <div className="card mt-6 min-w-0 p-5 sm:p-10">
              {/* Worker Profile */}
              <div className="flex min-w-0 flex-col gap-6 sm:flex-row sm:items-start">
                <div className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-3xl bg-teal/10 font-display text-4xl font-extrabold text-teal">
                  {worker.avatar_url && !avatarFailed ? (
                    <img
                      src={worker.avatar_url}
                      alt=""
                      onError={() => setAvatarFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    (worker.display_name || 'W')
                      .trim()
                      .slice(0, 1)
                      .toUpperCase() || 'W'
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <h1 className="break-words font-display text-3xl font-extrabold text-navy sm:text-4xl">
                      {worker.display_name || 'Worker'}
                    </h1>
                  </div>

                  <p className="mt-2 text-muted">
                    {location || 'Location not listed'}
                  </p>

                  <p className="mt-5 max-w-2xl whitespace-pre-line break-words leading-7 text-muted">
                    {worker.bio ||
                      'This worker has not added a public introduction yet.'}
                  </p>
                </div>
              </div>

              {/* Basic Information */}
              <div className="mt-9 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl bg-mist p-4">
                  <p className="text-xs font-bold uppercase text-muted">
                    City
                  </p>

                  <p className="mt-1 font-bold text-navy">
                    {worker.city || 'Location not listed'}
                  </p>
                </div>

                <div className="rounded-xl bg-mist p-4">
                  <p className="text-xs font-bold uppercase text-muted">
                    Public profile
                  </p>

                  <p className="mt-1 font-bold text-navy">
                    {worker.created_at
                      ? new Date(
                          worker.created_at,
                        ).toLocaleDateString('en-IN')
                      : 'Active profile'}
                  </p>
                </div>
              </div>

              {/* Skills and Experience */}
              <div className="mt-9 grid gap-8 md:grid-cols-2">
                <div className="min-w-0">
                  <h2 className="font-display text-xl font-bold text-navy">
                    Skills
                  </h2>

                  {skillsLoading ? (
                    <p className="mt-3 text-sm text-muted">
                      Loading skills…
                    </p>
                  ) : skillsError ? (
                    <p
                      role="alert"
                      className="mt-3 text-sm text-red-700"
                    >
                      {skillsError}
                    </p>
                  ) : skills.length ? (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {skills.map((skill, index) => (
                        <span
                          key={`${skill.skill_name}-${index}`}
                          className="rounded-full bg-teal/10 px-3 py-2 text-sm font-semibold text-teal"
                        >
                          {skill.skill_name}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-3 text-sm text-muted">
                      No skills added yet.
                    </p>
                  )}
                </div>

                <div className="min-w-0">
                  <h2 className="font-display text-xl font-bold text-navy">
                    Experience and wages
                  </h2>

                  <dl className="mt-3 space-y-2 text-sm">
                    {detailsLoading ? (
                      <div className="text-muted">
                        Loading worker details…
                      </div>
                    ) : detailsError ? (
                      <div
                        role="alert"
                        className="text-red-700"
                      >
                        {detailsError}
                      </div>
                    ) : (
                      <>
                        <div className="flex flex-wrap justify-between gap-3">
                          <dt className="text-muted">
                            Experience
                          </dt>

                          <dd className="text-right font-medium text-navy">
                            {workerDetails?.experience_years == null
                              ? 'Experience not specified'
                              : `${workerDetails.experience_years} years`}
                          </dd>
                        </div>

                        <div className="flex flex-wrap justify-between gap-3">
                          <dt className="text-muted">
                            Expected wages
                          </dt>

                          <dd className="text-right font-medium text-navy">
                            {wageDisplay}
                          </dd>
                        </div>
                      </>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <dt className="text-muted">
                        Verification status
                      </dt>

                      <dd>
                        <span
                          className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${
                            workerDetails?.verification_status ===
                            'verified'
                              ? 'bg-green-100 text-green-700'
                              : workerDetails?.verification_status ===
                                  'rejected'
                                ? 'bg-red-100 text-red-700'
                                : workerDetails?.verification_status ===
                                    'pending'
                                  ? 'bg-amber-100 text-amber-700'
                                  : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {workerDetails?.verification_status ===
                          'verified'
                            ? 'Verified'
                            : workerDetails?.verification_status ===
                                'rejected'
                              ? 'Rejected'
                              : workerDetails?.verification_status ===
                                  'pending'
                                ? 'Pending verification'
                                : 'Unavailable'}
                        </span>
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>

              {/* Booking Section */}
              <section
                className="mt-9 border-t border-slate-100 pt-7"
                aria-labelledby="book-worker-heading"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2
                      id="book-worker-heading"
                      className="font-display text-xl font-bold text-navy"
                    >
                      Request this worker
                    </h2>

                    <p className="mt-1 text-sm text-muted">
                      Send a booking request for the worker to review.
                    </p>
                  </div>

                  {(!bookingFormOpen ||
                    Boolean(session && profile?.role !== 'customer')) && (
                    <button
                      type="button"
                      onClick={openBookingForm}
                      disabled={Boolean(
                        session &&
                          (
                            profileLoading ||
                            !profile ||
                            profile.role !== 'customer' ||
                            profile.account_status !== 'active'
                          ),
                      )}
                      className="btn-primary w-full justify-center disabled:cursor-wait disabled:opacity-60 sm:w-auto"
                    >
                      {session
                        ? profileLoading || !profile
                          ? 'Checking account…'
                          : profile.role !== 'customer'
                            ? 'Customer account required'
                            : profile.account_status !== 'active'
                              ? 'Account not active'
                              : 'Book Worker'
                        : 'Sign in to book'}
                    </button>
                  )}
                </div>

                {session &&
                  profile &&
                  (
                    profile.role !== 'customer' ||
                    profile.account_status !== 'active'
                  ) && (
                    <p className="mt-4 text-sm text-muted">
                      Booking requests can only be submitted from an
                      active customer account.
                    </p>
                  )}

                {bookingError && (
                  <p
                    role="alert"
                    className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                  >
                    {bookingError}
                  </p>
                )}

                {bookingSuccess && (
                  <p
                    role="status"
                    className="mt-4 rounded-xl bg-teal/10 p-3 text-sm text-teal"
                  >
                    {bookingSuccess}
                  </p>
                )}

                {bookingFormOpen &&
                  profile?.role === 'customer' &&
                  profile.account_status === 'active' &&
                  profile.id === user?.id && (
                    <form
                      onSubmit={submitBooking}
                      className="mt-6 grid min-w-0 gap-4 sm:grid-cols-2"
                    >
                      <label className="block text-sm font-semibold text-navy sm:col-span-2">
                        Service title <span aria-hidden="true">*</span>

                        <input
                          name="service_title"
                          required
                          maxLength={200}
                          className="mt-2 w-full min-w-0 rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-teal"
                          placeholder="e.g. Repair a kitchen tap"
                        />
                      </label>

                      <label className="block text-sm font-semibold text-navy sm:col-span-2">
                        Service location/address{' '}
                        <span aria-hidden="true">*</span>

                        <input
                          name="location"
                          required
                          maxLength={500}
                          className="mt-2 w-full min-w-0 rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-teal"
                          placeholder="Enter the work address"
                        />
                      </label>

                      <label className="block text-sm font-semibold text-navy">
                        Booking date <span aria-hidden="true">*</span>

                        <input
                          name="booking_date"
                          type="date"
                          required
                          min={minimumBookingDate}
                          className="mt-2 w-full min-w-0 rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-teal"
                        />
                      </label>

                      <label className="block text-sm font-semibold text-navy">
                        Start time <span aria-hidden="true">*</span>

                        <input
                          name="start_time"
                          type="time"
                          required
                          className="mt-2 w-full min-w-0 rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-teal"
                        />
                      </label>

                      <label className="block text-sm font-semibold text-navy">
                        End time{' '}
                        <span className="font-normal text-muted">
                          (optional)
                        </span>

                        <input
                          name="end_time"
                          type="time"
                          className="mt-2 w-full min-w-0 rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-teal"
                        />
                      </label>

                      <label className="block text-sm font-semibold text-navy">
                        Estimated amount{' '}
                        <span className="font-normal text-muted">
                          (optional)
                        </span>

                        <input
                          name="agreed_amount"
                          type="number"
                          min="0.01"
                          step="0.01"
                          inputMode="decimal"
                          className="mt-2 w-full min-w-0 rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-teal"
                          placeholder="₹"
                        />
                      </label>

                      <label className="block text-sm font-semibold text-navy sm:col-span-2">
                        Description{' '}
                        <span className="font-normal text-muted">
                          (optional)
                        </span>

                        <textarea
                          name="description"
                          rows={4}
                          maxLength={5000}
                          className="mt-2 w-full min-w-0 rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-teal"
                          placeholder="Share details that will help the worker understand the request."
                        />
                      </label>

                      <div className="flex flex-wrap gap-3 sm:col-span-2">
                        <button
                          type="submit"
                          disabled={bookingBusy}
                          className="btn-primary w-full justify-center disabled:cursor-wait disabled:opacity-60 sm:w-auto"
                        >
                          {bookingBusy
                            ? 'Sending request…'
                            : 'Send booking request'}
                        </button>

                        <button
                          type="button"
                          disabled={bookingBusy}
                          onClick={() => setBookingFormOpen(false)}
                          className="btn-secondary w-full justify-center disabled:opacity-60 sm:w-auto"
                        >
                          Cancel
                        </button>
                      </div>

                      <p className="text-xs text-muted sm:col-span-2">
                        Your request is created as pending and does not
                        confirm the booking or payment.
                      </p>
                    </form>
                  )}
              </section>

              {/* Weekly Availability */}
              <section
                className="mt-9 border-t border-slate-100 pt-7"
                aria-labelledby="weekly-availability-heading"
              >
                <h2
                  id="weekly-availability-heading"
                  className="font-display text-xl font-bold text-navy"
                >
                  Weekly Availability
                </h2>

                {availabilityLoading ? (
                  <p
                    role="status"
                    className="mt-3 text-sm text-muted"
                  >
                    Loading availability…
                  </p>
                ) : availabilityError ? (
                  <p
                    role="alert"
                    className="mt-3 text-sm text-red-700"
                  >
                    {availabilityError}
                  </p>
                ) : availability.length === 0 ? (
                  <p className="mt-3 text-sm text-muted">
                    Availability not provided yet
                  </p>
                ) : (
                  <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                    {availabilityWeek.map(({ weekday, name }) => {
                      const dayAvailability = availability.find(
                        (item) => item.weekday === weekday,
                      );

                      const timeRange = dayAvailability?.available
                        ? `${formatAvailabilityTime(
                            dayAvailability.start_time,
                          )} – ${formatAvailabilityTime(
                            dayAvailability.end_time,
                          )}`
                        : 'Unavailable';

                      return (
                        <div
                          key={weekday}
                          className="flex items-center justify-between gap-3 rounded-xl bg-mist p-4"
                        >
                          <dt className="font-semibold text-navy">
                            {name}
                          </dt>

                          <dd className="text-right text-sm text-muted">
                            {timeRange}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                )}
              </section>

              {/* Public Introduction */}
              <div className="mt-8 border-t border-slate-100 pt-6">
                <h2 className="font-display text-xl font-bold text-navy">
                  Public introduction
                </h2>

                <p className="mt-3 whitespace-pre-line break-words text-sm leading-7 text-muted">
                  {worker.bio ||
                    'No public introduction has been added.'}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="py-20 text-center text-muted">
            This worker profile is unavailable or private.
          </div>
        )}
      </main>

      <Footer />
    </>
  );
}
