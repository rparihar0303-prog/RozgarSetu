import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Plus,
  Search,
  UserRound,
  ShieldCheck,
  BriefcaseBusiness,
  MapPin,
  Navigation,
  Loader2,
  AlertCircle,
} from 'lucide-react';

import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { Badge, Empty, PageIntro, Section, money } from '../shared';

// -----------------------------------------------------------------------------
// Worker overview
// -----------------------------------------------------------------------------


export function WorkerOverview() {
  const { user, profile } = useAuth();
  const [isOnline, setIsOnline] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationMessage, setLocationMessage] = useState('');
  const [locationError, setLocationError] = useState('');
  const [lastLocationUpdate, setLastLocationUpdate] = useState<string | null>(null);
  const [availabilityLoading, setAvailabilityLoading] = useState(true);

  const [stats, setStats] = useState({
    applications: 0,
    bookings: 0,
    completed: 0,
    earnings: 0,
    received: 0,
  });

  const workerId = user?.id;

  useEffect(() => {
    let cancelled = false;
    const client = supabase;
    setAvailabilityLoading(true);

    const loadWorkerAvailability = async () => {
      if (!client || !workerId) {
        setAvailabilityLoading(false);
        return;
      }

      try {
        const { data, error } = await client
          .from('worker_profiles')
          .select('is_online, current_location_updated_at')
          .eq('user_id', workerId)
          .maybeSingle();

        if (cancelled) return;

        if (error) {
          console.error('Availability loading failed:', error);
          setLocationError('Unable to load your availability status.');
        } else if (data) {
          setIsOnline(data.is_online);
          setLastLocationUpdate(data.current_location_updated_at);
        }
      } catch (error) {
        if (cancelled) return;

        console.error('Availability loading failed:', error);
        setLocationError('Unable to load your availability status.');
      } finally {
        if (!cancelled) setAvailabilityLoading(false);
      }
    };

    void loadWorkerAvailability();

    return () => {
      cancelled = true;
    };
  }, [workerId]);

  useEffect(() => {
    if (!supabase || !user) return;

    const client = supabase;

    const loadStats = async () => {
      const [applicationsResult, bookingsResult, paymentsResult] =
        await Promise.all([
          client
            .from('job_applications')
            .select('id', { count: 'exact', head: true })
            .eq('worker_id', user.id)
            .in('status', ['pending', 'reviewed', 'shortlisted']),

          client
            .from('bookings')
            .select('id, status', { count: 'exact' })
            .eq('worker_id', user.id),

          client
            .from('payment_records')
            .select('agreed_amount, amount_received')
            .eq('worker_id', user.id),
        ]);

      const paymentRows = paymentsResult.data ?? [];
      const bookingRows = bookingsResult.data ?? [];

      setStats({
        applications: applicationsResult.count ?? 0,
        bookings: bookingsResult.count ?? 0,
        completed: bookingRows.filter(
          (item) => item.status === 'completed',
        ).length,

        earnings: paymentRows.reduce(
          (sum, item) => sum + Number(item.agreed_amount ?? 0),
          0,
        ),

        received: paymentRows.reduce(
          (sum, item) => sum + Number(item.amount_received ?? 0),
          0,
        ),
      });
    };

    void loadStats();
  }, [user]);

  const updateWorkerLocation = async (online: boolean) => {
    const client = supabase;
    if (!client || !user || locationLoading) return;

    if (!navigator.geolocation) {
      setLocationError('GPS is not supported by this browser.');
      return;
    }

    setLocationLoading(true);
    setLocationError('');
    setLocationMessage('');

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;

          const { error } = await client.rpc('update_worker_location', {
            p_latitude: latitude,
            p_longitude: longitude,
            p_is_online: online,
          });

          if (!online) {
            setLocationLoading(true);
            setLocationError('');
            setLocationMessage('');

            try {
              const { error } = await client.rpc('update_worker_location', {
                p_latitude: null,
                p_longitude: null,
                p_is_online: false,
              });

              if (error) throw error;

              setIsOnline(false);
              setLocationMessage('You are now offline.');
            } catch (error) {
              console.error('Offline update failed:', error);
              setLocationError(
                error instanceof Error ? error.message : 'Unable to go offline.'
              );
            } finally {
              setLocationLoading(false);
            }

            return;
          }

          if (error) throw error;

          setIsOnline(online);
          setLastLocationUpdate(new Date().toISOString());
          setLocationMessage(
            online
              ? 'You are now online and available for service requests.'
              : 'You are now offline.'
          );
        } catch (error) {
          console.error('Location update failed:', error);
          setLocationError(
            error instanceof Error
              ? error.message
              : 'Unable to update your location.'
          );
        } finally {
          setLocationLoading(false);
        }
      },
      (error) => {
        setLocationLoading(false);

        const messages: Record<number, string> = {
          1: 'Please allow location permission in your browser.',
          2: 'Your current location is unavailable. Please try again.',
          3: 'Location request timed out. Please try again.',
        };

        setLocationError(
          messages[error.code] || 'Unable to access your location.'
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  };

  const cards = [
    {
      label: 'Active applications',
      value: stats.applications,
      icon: <ClipboardList size={23} />,
      color: 'bg-blue-50 text-blue-500',
    },
    {
      label: 'Upcoming bookings',
      value: stats.bookings,
      icon: <CalendarDays size={23} />,
      color: 'bg-purple-50 text-purple-500',
    },
    {
      label: 'Completed jobs',
      value: stats.completed,
      icon: <CheckCircle2 size={23} />,
      color: 'bg-emerald-50 text-emerald-500',
    },
    {
      label: 'Total earnings',
      value: money(stats.earnings),
      icon: <BarChart3 size={23} />,
      color: 'bg-orange-50 text-orange-500',
    },
  ];

  return (
    <div className="space-y-7">
      {/* Welcome section */}
      <div>
        <span className="inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-600">
          Worker workspace
        </span>

        <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-[#062348] sm:text-4xl">
          Good to see you, {profile?.display_name?.split(' ')[0] || 'there'}.
        </h1>

        <p className="mt-2 text-sm leading-6 text-slate-500 sm:text-base">
          Keep your profile updated, find suitable work and manage your commitments.
        </p>
      </div>

      {/* Worker GPS and availability */}
      <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-orange-50 text-[#FF6B00]">
              <MapPin size={24} />
            </div>

            <div>
              <h2 className="font-bold text-[#102C59]">
                Worker availability
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Share your location to receive nearby service requests.
              </p>
            </div>
          </div>

          <span
            role="status"
            aria-live="polite"
            className={`inline-flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold ${isOnline
              ? 'bg-green-50 text-green-700'
              : 'bg-[#FFF1E8] text-[#C45100]'
              }`}
          >
            {availabilityLoading ? (
              <Loader2 size={14} className="shrink-0 animate-spin" />
            ) : (
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${isOnline
                  ? 'bg-green-500 animate-ping'
                  : 'bg-[#FF6B00]'
                  }`}
              />
            )}
            {availabilityLoading
              ? 'Checking status...'
              : isOnline
                ? 'Online'
                : 'Offline'}
          </span>
        </div>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            disabled={locationLoading || availabilityLoading}
            onClick={() => void updateWorkerLocation(!isOnline)}
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#FF6B00] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#E85F00] disabled:opacity-60"
          >
            {availabilityLoading || locationLoading ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <Navigation size={18} />
            )}

            {availabilityLoading
              ? 'Checking status...'
              : locationLoading
                ? 'Updating location...'
                : isOnline
                  ? 'Go Offline'
                  : 'Share Location & Go Online'}
          </button>
        </div>

        {lastLocationUpdate && (
          <p className="mt-3 text-xs text-slate-500">
            Last location update: {new Date(lastLocationUpdate).toLocaleTimeString('en-IN')}
          </p>
        )}

        {locationMessage && (
          <p role="status" className="mt-3 flex items-center gap-2 text-sm text-[#173E78]">
            <CheckCircle2 size={17} />
            {locationMessage}
          </p>
        )}

        {locationError && (
          <p role="alert" className="mt-3 flex items-center gap-2 text-sm text-[#A43D00]">
            <AlertCircle size={17} />
            {locationError}
          </p>
        )}
      </section>

      {/* Statistics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-slate-100 bg-white p-5 shadow-[0_5px_20px_rgba(15,35,70,0.04)] transition hover:-translate-y-1 hover:shadow-lg"
          >
            <div
              className={`grid h-12 w-12 place-items-center rounded-xl ${card.color}`}
            >
              {card.icon}
            </div>

            <p className="mt-4 font-display text-2xl font-extrabold text-[#062348] sm:text-3xl">
              {card.value}
            </p>

            <p className="mt-1 text-sm text-slate-500">
              {card.label}
            </p>
          </div>
        ))}
      </div>

      {/* Bottom panels */}
      <div className="grid gap-5 lg:grid-cols-[1.45fr_1fr]">
        {/* Complete profile */}
        <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_5px_20px_rgba(15,35,70,0.04)] sm:p-7">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-orange-50 text-[#ff6800]">
              <UserRound size={32} />
            </div>

            <div className="flex-1">
              <h2 className="font-display text-xl font-extrabold text-[#062348]">
                Complete your profile
              </h2>

              <p className="mt-1 text-sm leading-6 text-slate-500">
                Add your work details, skills and availability to get more opportunities.
              </p>

              <a
                href="/worker/profile"
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#062348] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#ff6800]"
              >
                Update profile
                <ChevronRight size={17} />
              </a>
            </div>
          </div>
        </section>

        {/* Payment clarity */}
        <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_5px_20px_rgba(15,35,70,0.04)] sm:p-7">
          <div className="flex items-center gap-4">
            <div className="grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
              <BarChart3 size={28} />
            </div>

            <div>
              <h2 className="font-display text-xl font-extrabold text-[#062348]">
                Payment clarity
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Pending from recorded jobs
              </p>
            </div>
          </div>

          <p className="mt-5 font-display text-3xl font-extrabold text-[#062348]">
            {money(stats.earnings - stats.received)}
          </p>
        </section>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Worker profile
// -----------------------------------------------------------------------------


export function WorkerProfileSection() {
  const { user, profile, refreshProfile } = useAuth();

  const [form, setForm] = useState({
    display_name: profile?.display_name ?? '',
    phone: profile?.phone ?? '',
    city: profile?.city ?? '',
    area: profile?.area ?? '',
    bio: profile?.bio ?? '',
    experience_years: '0',
    expected_wage: '',
    wage_basis: 'daily',
  });

  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!profile) return;

    setForm((current) => ({
      ...current,
      display_name: profile.display_name ?? '',
      phone: profile.phone ?? '',
      city: profile.city ?? '',
      area: profile.area ?? '',
      bio: profile.bio ?? '',
    }));
  }, [profile]);

  useEffect(() => {
    const client = supabase;
    if (!client || !user) return;

    const loadWorkerDetails = async () => {
      const { data, error } = await client
        .from('worker_profiles')
        .select('experience_years, expected_wage, wage_basis')
        .eq('user_id', user.id)
        .maybeSingle();

      if (error) {
        console.error('Could not load worker details:', error.message);
        return;
      }

      if (data) {
        setForm((current) => ({
          ...current,
          experience_years: String(data.experience_years ?? 0),
          expected_wage:
            data.expected_wage == null ? '' : String(data.expected_wage),
          wage_basis: data.wage_basis ?? 'daily',
        }));
      }
    };

    void loadWorkerDetails();
  }, [user]);

  const saveProfile = async (event: FormEvent) => {
    event.preventDefault();

    if (!supabase || !user) return;

    setBusy(true);
    setMessage('');

    try {
      const profileResult = await supabase
        .from('profiles')
        .update({
          display_name: form.display_name,
          phone: form.phone || null,
          city: form.city || null,
          area: form.area || null,
          bio: form.bio || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id);

      if (profileResult.error) {
        setMessage(profileResult.error.message);
        return;
      }

      const workerResult = await supabase.from('worker_profiles').upsert(
        {
          user_id: user.id,
          experience_years: Math.max(
            0,
            Number(form.experience_years) || 0,
          ),
          expected_wage: form.expected_wage.trim()
            ? Number(form.expected_wage)
            : null,
          wage_basis: form.wage_basis,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' },
      );

      if (workerResult.error) {
        setMessage(
          `Basic profile was saved, but worker details were not saved: ${workerResult.error.message}`,
        );
        return;
      }

      await refreshProfile();
      setMessage('Profile saved successfully.');
    } catch {
      setMessage('Something went wrong while saving your profile.');
    } finally {
      setBusy(false);
    }
  };

  const inputClass =
    'mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#062348] outline-none transition placeholder:text-slate-400 focus:border-[#ff6800] focus:ring-2 focus:ring-orange-100';

  const labelClass = 'block text-sm font-semibold text-[#062348]';

  return (
    <div className="space-y-7">
      {/* Page heading */}
      <div>
        <span className="inline-flex rounded-full bg-orange-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#ff6800]">
          My profile
        </span>

        <h1 className="mt-4 font-display text-3xl font-extrabold text-[#062348] sm:text-4xl">
          Build your professional profile.
        </h1>

        <p className="mt-2 text-sm leading-6 text-slate-500 sm:text-base">
          Share your experience and skills to help customers find the right worker.
        </p>
      </div>

      <form onSubmit={saveProfile} className="space-y-6">
        {/* Personal information */}
        <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-[0_5px_20px_rgba(15,35,70,0.04)] sm:p-7">
          <div className="mb-6 border-b border-slate-100 pb-4">
            <h2 className="font-display text-xl font-extrabold text-[#062348]">
              Personal information
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Your basic contact and location details.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <label className={labelClass}>
              Full name <span className="text-[#ff6800]">*</span>
              <input
                required
                value={form.display_name}
                onChange={(e) =>
                  setForm({ ...form, display_name: e.target.value })
                }
                placeholder="Enter your full name"
                className={inputClass}
              />
            </label>

            <label className={labelClass}>
              Phone number
              <input
                type="tel"
                value={form.phone}
                onChange={(e) =>
                  setForm({ ...form, phone: e.target.value })
                }
                placeholder="Enter mobile number"
                className={inputClass}
              />
            </label>

            <label className={labelClass}>
              City
              <input
                value={form.city}
                onChange={(e) =>
                  setForm({ ...form, city: e.target.value })
                }
                placeholder="Enter your city"
                className={inputClass}
              />
            </label>

            <label className={labelClass}>
              Area or service location
              <input
                value={form.area}
                onChange={(e) =>
                  setForm({ ...form, area: e.target.value })
                }
                placeholder="Enter your area"
                className={inputClass}
              />
            </label>
          </div>
        </section>

        {/* Work information */}
        <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-[0_5px_20px_rgba(15,35,70,0.04)] sm:p-7">
          <div className="mb-6 border-b border-slate-100 pb-4">
            <h2 className="font-display text-xl font-extrabold text-[#062348]">
              Work information
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Tell customers about your experience and expected charges.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <label className={labelClass}>
              Years of experience
              <input
                type="number"
                min="0"
                value={form.experience_years}
                onChange={(e) =>
                  setForm({ ...form, experience_years: e.target.value })
                }
                placeholder="e.g. 2"
                className={inputClass}
              />
            </label>

            <label className={labelClass}>
              Expected wage
              <input
                type="number"
                min="0"
                value={form.expected_wage}
                onChange={(e) =>
                  setForm({ ...form, expected_wage: e.target.value })
                }
                placeholder="e.g. 1200"
                className={inputClass}
              />
            </label>

            <label className={labelClass}>
              Wage basis
              <select
                value={form.wage_basis}
                onChange={(e) =>
                  setForm({ ...form, wage_basis: e.target.value })
                }
                className={inputClass}
              >
                <option value="hourly">Per hour</option>
                <option value="daily">Per day</option>
                <option value="monthly">Per month</option>
                <option value="per_job">Per job</option>
              </select>
            </label>
          </div>

          <label className={`${labelClass} mt-5`}>
            About your work
            <textarea
              rows={4}
              value={form.bio}
              onChange={(e) =>
                setForm({ ...form, bio: e.target.value })
              }
              placeholder="Describe your skills, experience and the services you provide..."
              className={`${inputClass} resize-y`}
            />
          </label>
        </section>

        {/* Save section */}
        <section className="flex flex-col gap-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-[0_5px_20px_rgba(15,35,70,0.04)] sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <p className="font-bold text-[#062348]">
              Ready to update your profile?
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Your changes will be saved to your account.
            </p>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center rounded-xl bg-[#062348] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#ff6800] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? 'Saving...' : 'Save changes'}
          </button>
        </section>

        {message && (
          <p
            role="status"
            className={`rounded-xl p-4 text-sm font-medium ${message === 'Profile saved successfully.'
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-red-50 text-red-600'
              }`}
          >
            {message}
          </p>
        )}
      </form>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Worker skills
// -----------------------------------------------------------------------------


type WorkerSkill = {
  id: string;
  name: string;
  experience_years: number;
  qualification_description: string | null;
};

type SkillOption = {
  id: string;
  name: string;
};

export function WorkerSkills() {
  const { user } = useAuth();

  const [skills, setSkills] = useState<WorkerSkill[]>([]);
  const [catalogue, setCatalogue] = useState<SkillOption[]>([]);
  const [skillId, setSkillId] = useState('');
  const [years, setYears] = useState('0');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const loadSkills = async () => {
    if (!supabase || !user) return;

    const client = supabase;

    const [mineResult, catalogueResult] = await Promise.all([
      client
        .from('worker_skills')
        .select(
          'id, experience_years, qualification_description, skills(name)',
        )
        .eq('worker_id', user.id),

      client
        .from('skills')
        .select('id, name')
        .eq('active', true)
        .order('name'),
    ]);

    if (catalogueResult.error) {
      console.error('Skills error:', catalogueResult.error);
      setMessage(`Could not load skills: ${catalogueResult.error.message}`);
      return;
    }

    if (mineResult.error) {
      console.error('Worker skills error:', mineResult.error);
      setMessage(`Could not load your skills: ${mineResult.error.message}`);
      return;
    }

    setCatalogue((catalogueResult.data ?? []) as SkillOption[]);

    setSkills(
      (mineResult.data ?? []).map((item) => ({
        id: item.id,
        name:
          (item.skills as unknown as { name: string } | null)?.name ??
          'Skill',
        experience_years: item.experience_years,
        qualification_description: item.qualification_description,
      })),
    );

    setMessage(
      catalogueResult.data?.length
        ? ''
        : 'No active skills found. Please check the skills table.',
    );
  };

  useEffect(() => {
    void loadSkills();
  }, [user]);

  const addSkill = async (event: FormEvent) => {
    event.preventDefault();

    if (!supabase || !user || !skillId || busy) return;

    setBusy(true);
    setMessage('');

    try {
      const result = await supabase.from('worker_skills').insert({
        worker_id: user.id,
        skill_id: skillId,
        experience_years: Math.max(0, Number(years) || 0),
      });

      if (result.error) {
        setMessage(result.error.message);
        return;
      }

      setMessage('Skill added successfully.');
      setSkillId('');
      setYears('0');
      await loadSkills();
    } finally {
      setBusy(false);
    }
  };

  const removeSkill = async (id: string) => {
    if (!supabase) return;

    const confirmed = window.confirm(
      'Are you sure you want to remove this skill?',
    );

    if (!confirmed) return;

    const result = await supabase
      .from('worker_skills')
      .delete()
      .eq('id', id);

    if (result.error) {
      setMessage(result.error.message);
      return;
    }

    setMessage('Skill removed successfully.');
    await loadSkills();
  };

  const inputClass =
    'mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#062348] outline-none transition focus:border-[#ff6800] focus:ring-2 focus:ring-orange-100';

  return (
    <div className="space-y-7">
      {/* Heading */}
      <div>
        <span className="inline-flex rounded-full bg-orange-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#ff6800]">
          My skills
        </span>

        <h1 className="mt-4 font-display text-3xl font-extrabold text-[#062348] sm:text-4xl">
          Showcase your skills.
        </h1>

        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
          Add the services you provide and your experience to help customers
          find the right professional.
        </p>
      </div>

      {/* Add skill form */}
      <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-[0_5px_20px_rgba(15,35,70,0.04)] sm:p-7">
        <div className="mb-6 border-b border-slate-100 pb-4">
          <h2 className="font-display text-xl font-extrabold text-[#062348]">
            Add a new skill
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Select a service and mention your experience.
          </p>
        </div>

        <form onSubmit={addSkill} className="grid gap-5 md:grid-cols-2">
          <label className="block text-sm font-semibold text-[#062348]">
            Select skill <span className="text-[#ff6800]">*</span>

            <select
              required
              value={skillId}
              onChange={(event) => setSkillId(event.target.value)}
              className={inputClass}
            >
              <option value="">Choose a skill</option>

              {catalogue.map((skill) => (
                <option key={skill.id} value={skill.id}>
                  {skill.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm font-semibold text-[#062348]">
            Years of experience

            <input
              type="number"
              min="0"
              value={years}
              onChange={(event) => setYears(event.target.value)}
              placeholder="e.g. 2"
              className={inputClass}
            />
          </label>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={busy || !catalogue.length}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#062348] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#ff6800] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              <Plus size={17} />
              {busy ? 'Adding skill...' : 'Add skill'}
            </button>
          </div>
        </form>
      </section>

      {/* Skill list */}
      <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-[0_5px_20px_rgba(15,35,70,0.04)] sm:p-7">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#062348]">
              Your skill set
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Manage the services you offer to customers.
            </p>
          </div>

          <span className="rounded-full bg-orange-50 px-3 py-1.5 text-xs font-bold text-[#ff6800]">
            {skills.length} {skills.length === 1 ? 'Skill' : 'Skills'}
          </span>
        </div>

        {skills.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {skills.map((skill) => (
              <div
                key={skill.id}
                className="group rounded-xl border border-slate-100 bg-[#f8faff] p-5 transition hover:border-orange-200 hover:bg-white hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50 text-[#ff6800]">
                    <ShieldCheck size={22} />
                  </div>

                  <button
                    type="button"
                    onClick={() => void removeSkill(skill.id)}
                    className="rounded-lg px-3 py-2 text-xs font-bold text-red-500 transition hover:bg-red-50"
                  >
                    Remove
                  </button>
                </div>

                <h3 className="mt-4 font-display text-lg font-bold text-[#062348]">
                  {skill.name}
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  {skill.experience_years}{' '}
                  {skill.experience_years === 1 ? 'year' : 'years'} of experience
                </p>

                <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-slate-200">
                  <div className="h-full w-full rounded-full bg-[#ff6800]" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-200 bg-[#f8faff] px-5 py-12 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-50 text-[#ff6800]">
              <ShieldCheck size={28} />
            </div>

            <h3 className="mt-4 font-display text-lg font-bold text-[#062348]">
              No skills added yet
            </h3>

            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">
              Add your first skill to showcase your services and make your
              profile more useful to customers.
            </p>
          </div>
        )}
      </section>

      {message && (
        <p
          role="status"
          className={`rounded-xl p-4 text-sm font-medium ${message.includes('successfully')
            ? 'bg-emerald-50 text-emerald-700'
            : 'bg-orange-50 text-[#a94b00]'
            }`}
        >
          {message}
        </p>
      )}
    </div>
  );
}


// -----------------------------------------------------------------------------
// Worker availability
// -----------------------------------------------------------------------------

type AvailabilityRow = {
  id?: string;
  weekday: number;
  start_time: string;
  end_time: string;
  available: boolean;
};

const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export function WorkerAvailability() {
  const { user } = useAuth();

  const [rows, setRows] = useState<AvailabilityRow[]>(
    WEEKDAYS.map((_day, weekday) => ({
      weekday,
      start_time: '',
      end_time: '',
      available: false,
    })),
  );

  const [savedRows, setSavedRows] = useState<AvailabilityRow[]>([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const client = supabase;

    setLoading(true);
    setError('');

    if (!client || !user) {
      setLoading(false);
      if (!client) setError('Supabase is not configured.');

      return () => {
        cancelled = true;
      };
    }

    const loadAvailability = async () => {
      const result = await client
        .from('worker_availability')
        .select('id, weekday, start_time, end_time, available')
        .eq('worker_id', user.id);

      if (cancelled) return;

      if (result.error) {
        console.error('Could not load worker availability:', result.error);
        setError('Could not load your saved availability. Please try again.');
        setLoading(false);
        return;
      }

      const loadedRows = WEEKDAYS.map((_day, weekday) => {
        const record = result.data?.find(
          (item) => item.weekday === weekday,
        );

        return record
          ? {
            id: record.id,
            weekday: record.weekday,
            start_time: record.start_time.slice(0, 5),
            end_time: record.end_time.slice(0, 5),
            available: record.available,
          }
          : {
            weekday,
            start_time: '',
            end_time: '',
            available: false,
          };
      });

      setRows(loadedRows);
      setSavedRows(loadedRows);
      setLoading(false);
    };

    void loadAvailability().catch((loadError: unknown) => {
      console.error('Could not load worker availability:', loadError);

      if (!cancelled) {
        setError('Could not load your saved availability. Please try again.');
        setLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [user]);

  const saveAvailability = async () => {
    if (!supabase || !user || saving || loading || error) return;

    setError('');
    setMessage('');

    const changedRows = rows.filter((row) => {
      const saved = savedRows.find(
        (item) => item.weekday === row.weekday,
      );

      return (
        !saved ||
        saved.start_time !== row.start_time ||
        saved.end_time !== row.end_time ||
        saved.available !== row.available
      );
    });

    if (changedRows.length === 0) {
      setMessage('Your availability is already up to date.');
      return;
    }

    const invalidRow = changedRows.find(
      (row) =>
        row.available &&
        (!row.start_time ||
          !row.end_time ||
          row.end_time <= row.start_time),
    );

    if (invalidRow) {
      setError(
        `${WEEKDAYS[invalidRow.weekday]}: end time must be later than start time.`,
      );
      return;
    }

    setSaving(true);

    try {
      const result = await supabase
        .from('worker_availability')
        .upsert(
          changedRows.map((row) => ({
            worker_id: user.id,
            weekday: row.weekday,
            start_time: row.start_time || '09:00',
            end_time: row.end_time || '17:00',
            available: row.available,
          })),
          { onConflict: 'worker_id,weekday' },
        );

      if (result.error) {
        console.error('Could not save worker availability:', result.error);
        setError('Could not save your availability. Please try again.');
        return;
      }

      const saved = rows.map((row) =>
        changedRows.some(
          (changed) => changed.weekday === row.weekday,
        )
          ? {
            ...row,
            start_time: row.start_time || '09:00',
            end_time: row.end_time || '17:00',
          }
          : row,
      );

      setRows(saved);
      setSavedRows(saved);
      setMessage('Availability saved successfully.');
    } catch (saveError) {
      console.error('Could not save worker availability:', saveError);
      setError('Could not save your availability. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-7">
      {/* Page heading */}
      <div>
        <span className="inline-flex rounded-full bg-orange-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#ff6800]">
          Availability
        </span>

        <h1 className="mt-4 font-display text-3xl font-extrabold text-[#062348] sm:text-4xl">
          Set your working hours.
        </h1>

        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
          Choose the days and times when you are available to accept work
          opportunities.
        </p>
      </div>

      {/* Schedule card */}
      <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-[0_5px_20px_rgba(15,35,70,0.04)] sm:p-7">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-5">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#062348]">
              Weekly schedule
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Manage your regular availability.
            </p>
          </div>

          <span className="rounded-full bg-orange-50 px-3 py-1.5 text-xs font-bold text-[#ff6800]">
            {rows.filter((row) => row.available).length} days active
          </span>
        </div>

        {loading ? (
          <div className="rounded-xl bg-[#f8faff] p-8 text-center text-sm text-slate-500">
            Loading your schedule...
          </div>
        ) : (
          <div className="space-y-3">
            {rows.map((row) => (
              <div
                key={row.weekday}
                className={`rounded-xl border p-4 transition sm:p-5 ${row.available
                  ? 'border-orange-100 bg-orange-50/30'
                  : 'border-slate-100 bg-[#f8faff]'
                  }`}
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  {/* Day and availability */}
                  <label className="flex cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      checked={row.available}
                      onChange={(event) => {
                        setRows((current) =>
                          current.map((item) =>
                            item.weekday === row.weekday
                              ? {
                                ...item,
                                available: event.target.checked,
                              }
                              : item,
                          ),
                        );
                        setMessage('');
                        setError('');
                      }}
                      className="h-5 w-5 cursor-pointer accent-[#ff6800]"
                    />

                    <span className="font-bold text-[#062348]">
                      {WEEKDAYS[row.weekday]}
                    </span>

                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${row.available
                        ? 'bg-orange-100 text-[#d95700]'
                        : 'bg-slate-200/70 text-slate-500'
                        }`}
                    >
                      {row.available ? 'Available' : 'Unavailable'}
                    </span>
                  </label>

                  {/* Time fields */}
                  <div className="grid grid-cols-2 gap-3 sm:w-[340px]">
                    <label className="text-xs font-semibold text-slate-500">
                      Start time
                      <input
                        type="time"
                        aria-label={`${WEEKDAYS[row.weekday]} start time`}
                        disabled={!row.available}
                        value={row.start_time}
                        onChange={(event) => {
                          setRows((current) =>
                            current.map((item) =>
                              item.weekday === row.weekday
                                ? {
                                  ...item,
                                  start_time: event.target.value,
                                }
                                : item,
                            ),
                          );
                          setMessage('');
                          setError('');
                        }}
                        className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-2 py-2.5 text-sm text-[#062348] outline-none transition focus:border-[#ff6800] disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                      />
                    </label>

                    <label className="text-xs font-semibold text-slate-500">
                      End time
                      <input
                        type="time"
                        aria-label={`${WEEKDAYS[row.weekday]} end time`}
                        disabled={!row.available}
                        value={row.end_time}
                        onChange={(event) => {
                          setRows((current) =>
                            current.map((item) =>
                              item.weekday === row.weekday
                                ? {
                                  ...item,
                                  end_time: event.target.value,
                                }
                                : item,
                            ),
                          );
                          setMessage('');
                          setError('');
                        }}
                        className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-2 py-2.5 text-sm text-[#062348] outline-none transition focus:border-[#ff6800] disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                      />
                    </label>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Error and success messages */}
        {error && (
          <p
            role="alert"
            className="mt-5 rounded-xl bg-red-50 p-3 text-sm font-medium text-red-600"
          >
            {error}
          </p>
        )}

        {message && (
          <p
            role="status"
            className="mt-5 rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-700"
          >
            {message}
          </p>
        )}

        {/* Save button */}
        <div className="mt-6 flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-5 text-slate-500">
            Your saved schedule helps customers understand when you can work.
          </p>

          <button
            type="button"
            onClick={() => void saveAvailability()}
            disabled={loading || saving || Boolean(error)}
            className="inline-flex items-center justify-center rounded-xl bg-[#062348] px-7 py-3 text-sm font-bold text-white transition hover:bg-[#ff6800] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? 'Saving schedule...' : 'Save schedule'}
          </button>
        </div>
      </section>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Browse jobs / applications
// -----------------------------------------------------------------------------


type Job = {
  id: string;
  title: string;
  city: string;
  description: string;
  wage_min: number | null;
  wage_max: number | null;
  employment_type: string;
  urgent: boolean;
};

export function WorkerJobs({ section }: { section: string }) {
  const { user } = useAuth();

  const [jobs, setJobs] = useState<Job[]>([]);
  const [search, setSearch] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [appliedIds, setAppliedIds] = useState<string[]>([]);

  const loadJobs = async () => {
    if (!supabase) {
      setError('Supabase is not configured.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');

    try {
      let query = supabase
        .from('public_published_jobs')
        .select(
          'id, title, city, description, wage_min, wage_max, employment_type, urgent'
        )
        .order('created_at', { ascending: false });

      if (activeSearch.trim()) {
        const term = activeSearch.trim();

        query = query.or(
          `title.ilike.%${term}%,city.ilike.%${term}%,description.ilike.%${term}%`
        );
      }

      const { data, error: queryError } = await query.limit(30);

      if (queryError) throw queryError;

      setJobs((data ?? []) as Job[]);
    } catch (err) {
      console.error('Could not load jobs:', err);
      setError('Unable to load jobs. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const loadApplications = async () => {
    if (!supabase || !user) return;

    const { data, error } = await supabase
      .from('job_applications')
      .select('job_id')
      .eq('worker_id', user.id);

    if (error) {
      console.error('Could not load applications:', error);
      return;
    }

    setAppliedIds((data ?? []).map((item) => item.job_id));
  };

  useEffect(() => {
    void loadJobs();
  }, [activeSearch]);

  useEffect(() => {
    void loadApplications();
  }, [user]);

  const applyForJob = async (jobId: string) => {
    if (!supabase || !user || applyingId) return;

    if (appliedIds.includes(jobId)) {
      setMessage('You have already applied for this job.');
      return;
    }

    setApplyingId(jobId);
    setMessage('');

    try {
      const { error } = await supabase
        .from('job_applications')
        .insert({
          job_id: jobId,
          worker_id: user.id,
        });

      if (error) {
        if (error.code === '23505') {
          setAppliedIds((current) => [...current, jobId]);
          setMessage('You have already applied for this job.');
        } else {
          setMessage(error.message);
        }
        return;
      }

      setAppliedIds((current) => [...current, jobId]);
      setMessage('Your application has been submitted successfully.');
    } catch (err) {
      console.error('Application failed:', err);
      setMessage('Something went wrong. Please try again.');
    } finally {
      setApplyingId(null);
    }
  };

  if (section === 'applications') {
    return <Applications />;
  }

  const formatJobType = (value: string) =>
    value.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());

  return (
    <div className="space-y-7">

      {/* Heading */}
      <div>
        <span className="inline-flex rounded-full bg-orange-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#ff6800]">
          Find opportunities
        </span>

        <h1 className="mt-4 font-display text-3xl font-extrabold text-[#062348] sm:text-4xl">
          Find work that fits your skills.
        </h1>

        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
          Discover jobs posted by verified employers and apply for
          opportunities that match your experience.
        </p>
      </div>

      {/* Search */}
      <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm sm:p-5">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setActiveSearch(search);
          }}
          className="flex flex-col gap-3 sm:flex-row"
        >
          <div className="flex flex-1 items-center gap-3 rounded-xl border border-slate-200 px-4 focus-within:border-[#ff6800]">
            <Search size={20} className="shrink-0 text-slate-400" />

            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search job title, city or skills..."
              className="min-w-0 flex-1 py-3 text-sm text-[#062348] outline-none"
            />
          </div>

          <button
            type="submit"
            className="rounded-xl bg-[#ff6800] px-7 py-3 text-sm font-bold text-white transition hover:bg-[#e85d00]"
          >
            Search jobs
          </button>
        </form>
      </section>

      {/* Feedback */}
      {message && (
        <div
          role="status"
          className="rounded-xl bg-orange-50 p-4 text-sm font-medium text-[#b84a00]"
        >
          {message}
        </div>
      )}

      {/* Job list heading */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-extrabold text-[#062348]">
            Available opportunities
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {loading ? 'Finding jobs...' : `${jobs.length} jobs found`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setSearch('');
            setActiveSearch('');
          }}
          className="text-sm font-bold text-[#ff6800] hover:underline"
        >
          Clear search
        </button>
      </div>

      {/* Loading */}
      {loading && (
        <div className="rounded-2xl border border-slate-100 bg-white p-12 text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-[#ff6800]" />
          <p className="mt-4 text-sm text-slate-500">
            Loading available opportunities...
          </p>
        </div>
      )}

      {/* Error */}
      {!loading && error && (
        <div className="rounded-2xl border border-red-100 bg-white p-8 text-center">
          <p className="font-semibold text-red-600">{error}</p>
          <button
            onClick={() => void loadJobs()}
            className="mt-4 rounded-xl bg-[#062348] px-5 py-2.5 text-sm font-bold text-white"
          >
            Try again
          </button>
        </div>
      )}

      {/* Jobs */}
      {!loading && !error && jobs.length > 0 && (
        <div className="grid gap-5 lg:grid-cols-2">
          {jobs.map((job) => {
            const alreadyApplied = appliedIds.includes(job.id);

            return (
              <article
                key={job.id}
                className="group rounded-2xl border border-slate-100 bg-white p-5 shadow-[0_4px_18px_rgba(15,35,70,0.04)] transition hover:-translate-y-1 hover:border-orange-200 hover:shadow-lg sm:p-6"
              >
                {/* Job title */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-orange-50 text-xl font-extrabold text-[#ff6800]">
                      {job.title.charAt(0).toUpperCase()}
                    </div>

                    <div className="min-w-0">
                      <h3 className="font-display text-lg font-extrabold text-[#062348]">
                        {job.title}
                      </h3>
                      <p className="mt-1 text-sm text-slate-500">
                        {job.city || 'Location not specified'}
                      </p>
                    </div>
                  </div>

                  {job.urgent && (
                    <span className="shrink-0 rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-red-600">
                      Urgent
                    </span>
                  )}
                </div>

                {/* Job details */}
                <div className="mt-5 flex flex-wrap gap-2">
                  <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
                    {formatJobType(job.employment_type)}
                  </span>

                  <span className="rounded-lg bg-orange-50 px-3 py-1.5 text-xs font-semibold text-[#d95700]">
                    {job.wage_min != null || job.wage_max != null
                      ? `${job.wage_min != null ? money(job.wage_min) : ''}${job.wage_min != null && job.wage_max != null
                        ? ' - '
                        : ''
                      }${job.wage_max != null ? money(job.wage_max) : ''}`
                      : 'Salary not specified'}
                  </span>
                </div>

                {/* Description */}
                <p className="mt-5 line-clamp-3 min-h-[66px] text-sm leading-6 text-slate-500">
                  {job.description || 'No job description provided.'}
                </p>

                {/* Apply */}
                <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-5">
                  <span className="text-xs font-medium text-slate-400">
                    RozgarSetu opportunity
                  </span>

                  <button
                    type="button"
                    disabled={alreadyApplied || applyingId === job.id}
                    onClick={() => void applyForJob(job.id)}
                    className={`rounded-xl px-5 py-2.5 text-sm font-bold transition ${alreadyApplied
                      ? 'cursor-not-allowed bg-emerald-50 text-emerald-700'
                      : 'bg-[#062348] text-white hover:bg-[#ff6800]'
                      }`}
                  >
                    {applyingId === job.id
                      ? 'Applying...'
                      : alreadyApplied
                        ? 'Applied'
                        : 'Apply Now'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Empty state */}
      {!loading && !error && jobs.length === 0 && (
        <div className="rounded-2xl border border-slate-100 bg-white px-6 py-14 text-center shadow-sm">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-orange-50 text-2xl text-[#ff6800]">
            <BriefcaseBusiness size={30} />
          </div>

          <h3 className="mt-5 font-display text-xl font-extrabold text-[#062348]">
            No jobs available right now
          </h3>

          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
            {activeSearch
              ? 'We could not find jobs matching your search. Try another job title or location.'
              : 'There are no published job opportunities at the moment. Please check again later.'}
          </p>

          {activeSearch && (
            <button
              onClick={() => {
                setSearch('');
                setActiveSearch('');
              }}
              className="mt-5 rounded-xl bg-[#ff6800] px-6 py-3 text-sm font-bold text-white hover:bg-[#e85d00]"
            >
              View all jobs
            </button>
          )}
        </div>
      )}
    </div>
  );
}


// -----------------------------------------------------------------------------
// Application history
// -----------------------------------------------------------------------------

type ApplicationItem = {
  id: string;
  status: string;
  created_at: string;
  jobs: {
    title: string;
    city: string;
  } | null;
};

export function Applications() {
  const { user } = useAuth();
  const [items, setItems] = useState<ApplicationItem[]>([]);

  useEffect(() => {
    if (!supabase || !user) return;

    const client = supabase;

    const loadApplications = async () => {
      const result = await client
        .from('job_applications')
        .select('id, status, created_at, jobs(title, city)')
        .eq('worker_id', user.id)
        .order('created_at', { ascending: false });

      setItems((result.data ?? []) as unknown as ApplicationItem[]);
    };

    void loadApplications();
  }, [user]);

  return (
    <>
      <PageIntro
        eyebrow="Applications"
        title="See what is happening with your applications."
        text="Keep track of every opportunity from first response to selection."
      />

      <Section title="Application history">
        {items.length ? (
          <div className="space-y-3">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-4"
              >
                <div>
                  <p className="font-bold text-navy">
                    {item.jobs?.title ?? 'Job application'}
                  </p>
                  <p className="mt-1 text-sm text-muted">
                    {item.jobs?.city ?? 'Location not listed'} ·{' '}
                    {new Date(item.created_at).toLocaleDateString('en-IN')}
                  </p>
                </div>

                <Badge
                  tone={
                    item.status === 'accepted'
                      ? 'teal'
                      : item.status === 'rejected'
                        ? 'red'
                        : 'amber'
                  }
                >
                  {item.status}
                </Badge>
              </div>
            ))}
          </div>
        ) : (
          <Empty
            title="No applications yet"
            text="Browse jobs and apply to opportunities that match your skills."
          />
        )}
      </Section>
    </>
  );
}

// -----------------------------------------------------------------------------
// Worker bookings, complaints, certificates, notifications, earnings
// -----------------------------------------------------------------------------

type UserListKind =
  | 'bookings'
  | 'complaints'
  | 'certificates'
  | 'notifications'
  | 'earnings';

type UserListItem = Record<string, unknown>;

const USER_LIST_CONFIG: Record<
  UserListKind,
  { table: string; columns: string; ownerColumn: string; title: string; description: string }
> = {
  bookings: {
    table: 'bookings',
    columns: 'id, service_title, status, scheduled_start, agreed_amount, created_at',
    ownerColumn: 'worker_id',
    title: 'Your bookings',
    description: 'Review scheduled work and its latest status.',
  },
  complaints: {
    table: 'complaints',
    columns: 'id, complaint_category, status, description, created_at',
    ownerColumn: 'submitted_by',
    title: 'Complaint history',
    description: 'Follow issues you have raised with the platform.',
  },
  certificates: {
    table: 'certificates',
    columns: 'id, title, issuing_organisation, verification_status, created_at',
    ownerColumn: 'worker_id',
    title: 'Training & certificates',
    description: 'Submitted documents remain pending until reviewed.',
  },
  notifications: {
    table: 'notifications',
    columns: 'id, title, message, read_at, created_at',
    ownerColumn: 'recipient_id',
    title: 'Your notifications',
    description: 'Updates intended for your account appear here.',
  },
  earnings: {
    table: 'payment_records',
    columns: 'id, agreed_amount, amount_received, created_at',
    ownerColumn: 'worker_id',
    title: 'Your earnings',
    description:
      'Review agreed earnings and payments received for your recorded jobs.',
  },
};

export function SimpleUserList({ kind }: { kind: UserListKind }) {
  const { user } = useAuth();
  const [items, setItems] = useState<UserListItem[]>([]);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!supabase || !user) return;

    const client = supabase;
    const config = USER_LIST_CONFIG[kind];

    const loadItems = async () => {
      const result = await client
        .from(config.table)
        .select(config.columns)
        .eq(config.ownerColumn, user.id)
        .order('created_at', { ascending: false });

      setItems((result.data ?? []) as unknown as UserListItem[]);
    };

    void loadItems();
  }, [user, kind]);

  const markAsRead = async (id: unknown) => {
    if (!supabase) return;

    const result = await supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', id);

    setMessage(
      result.error ? result.error.message : 'Notification marked as read.',
    );
  };

  return (
    <>
      <PageIntro
        eyebrow={USER_LIST_CONFIG[kind].title}
        title={USER_LIST_CONFIG[kind].title}
        text={USER_LIST_CONFIG[kind].description}
      />

      <Section title={USER_LIST_CONFIG[kind].title}>
        {items.length ? (
          <div className="space-y-3">
            {items.map((item) => {
              const status = String(
                item.status ?? item.verification_status ?? 'unread',
              );
              const heading = String(
                item.service_title ??
                item.title ??
                item.complaint_category ??
                (kind === 'earnings'
                  ? `Agreed: ${money(Number(item.agreed_amount))}`
                  : 'Certificate submission'),
              );
              const detail = String(
                item.message ??
                item.description ??
                item.issuing_organisation ??
                item.scheduled_start ??
                (kind === 'earnings'
                  ? `Received: ${money(Number(item.amount_received))}`
                  : ''),
              );

              return (
                <div
                  key={String(item.id)}
                  className="rounded-xl border border-slate-100 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-bold text-navy">{heading}</p>
                      <p className="mt-1 text-sm text-muted">{detail}</p>
                    </div>

                    {kind === 'notifications' && !item.read_at ? (
                      <button
                        type="button"
                        onClick={() => void markAsRead(item.id)}
                        className="text-xs font-bold text-teal"
                      >
                        Mark read
                      </button>
                    ) : (
                      <Badge
                        tone={
                          status === 'completed' ||
                            item.verification_status === 'approved'
                            ? 'teal'
                            : 'amber'
                        }
                      >
                        {status.replace('_', ' ')}
                      </Badge>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <Empty
            title={`No ${USER_LIST_CONFIG[kind].title.toLowerCase()} yet`}
            text="Records will appear here as you use Rozgar Setu."
          />
        )}
      </Section>

      {message && <p className="mt-4 text-sm text-teal">{message}</p>}
    </>
  );
}
