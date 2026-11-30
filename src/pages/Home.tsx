
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BriefcaseBusiness,
  CarFront,
  ChevronRight,
  Clock3,
  Droplets,
  Hammer,
  MapPin,
  Paintbrush,
  Search,
  ShieldCheck,
  SprayCan,
  Users,
  Zap,
} from 'lucide-react';

import { supabase } from '../lib/supabase';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { Feature } from '../components/Feature';
import { JobCard } from '../components/JobCard';

type Job = {
  id: string;
  title: string;
  city: string;
  description: string;
  employment_type: string;
  wage_min: number | null;
  wage_max: number | null;
  urgent: boolean;
  created_at: string;
};

const categories = [
  { name: 'Electrical Work', search: 'Electricians', icon: Zap },
  { name: 'Plumbing', search: 'Plumbers', icon: Droplets },
  { name: 'Carpentry', search: 'Carpenters', icon: Hammer },
  { name: 'Painting', search: 'Painting', icon: Paintbrush },
  { name: 'Cleaning', search: 'Cleaning staff', icon: SprayCan },
  { name: 'Driving', search: 'Drivers', icon: CarFront },
];

export default function Home() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [jobsLoading, setJobsLoading] = useState(true);
  const [jobsError, setJobsError] = useState('');
  const [search, setSearch] = useState('');
  const [location, setLocation] = useState('');

  const navigate = useNavigate();

  useEffect(() => {
    const client = supabase;

    if (!client) {
      setJobsError(
        'Supabase is not configured. Check your environment variables.',
      );
      setJobsLoading(false);
      return;
    }

    let cancelled = false;

    const load = async () => {
      const { data, error } = await client
        .from('public_published_jobs')
        .select(
          'id, title, city, description, employment_type, wage_min, wage_max, urgent, created_at',
        )
        .order('created_at', { ascending: false })
        .limit(3);

      if (cancelled) return;

      if (error) {
        console.error('Unable to load latest published jobs:', error);
        setJobsError(
          'Unable to load published jobs. Please try again later.',
        );
      } else {
        setJobs((data ?? []) as Job[]);
      }

      setJobsLoading(false);
    };

    void load().catch((error: unknown) => {
      console.error('Unable to load latest published jobs:', error);

      if (!cancelled) {
        setJobsError(
          'Unable to load published jobs. Please try again later.',
        );
        setJobsLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const params = new URLSearchParams();

    if (search.trim()) {
      params.set('search', search.trim());
    }

    if (location) {
      params.set('city', location);
    }

    const query = params.toString();

    navigate(query ? `/workers?${query}` : '/workers');
  };

  return (
    <>
      <Header />

      <main>
        {/* Hero Section */}
        <section className="relative overflow-hidden bg-mist">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-28 -top-32 h-96 w-96 rounded-full bg-teal/10 blur-3xl"
          />

          <div className="container-shell relative grid items-center gap-10 py-14 sm:py-16 lg:grid-cols-[1.02fr_.98fr] lg:gap-14 lg:py-20">
            <div className="min-w-0">
              <p className="mb-5 text-xs font-bold uppercase tracking-[.2em] text-teal">
                Connecting skills with opportunity
              </p>

              <h1 className="font-display max-w-2xl text-4xl font-extrabold leading-[1.08] tracking-[-.045em] text-navy sm:text-5xl lg:text-[3.55rem] xl:text-6xl">
                Every skill has a place. Every person has{' '}
                <span className="text-teal">potential.</span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-7 text-muted sm:text-lg sm:leading-8">
                Discover skilled workers, find meaningful jobs and connect
                local talent with people who need their skills.
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  to="/workers"
                  className="btn-primary min-h-12 px-6 shadow-md shadow-navy/15"
                >
                  Find a Worker <ArrowRight size={18} />
                </Link>

                <Link
                  to="/jobs"
                  className="btn-secondary min-h-12 px-6"
                >
                  Explore Jobs
                </Link>
              </div>

              <div className="mt-7 flex flex-wrap gap-x-6 gap-y-3 text-sm font-medium text-muted">
                <span className="inline-flex items-center gap-2">
                  <Zap size={16} className="text-teal" />
                  Skill-first discovery
                </span>

                <span className="inline-flex items-center gap-2">
                  <ShieldCheck size={16} className="text-teal" />
                  Organised connections
                </span>
              </div>
            </div>

            {/* Hero Visual */}
            <div className="relative mx-auto w-full max-w-xl min-w-0">
              <div
                aria-hidden="true"
                className="absolute -inset-4 rounded-[2rem] bg-gradient-to-br from-teal/20 via-transparent to-blue/10 blur-xl"
              />

              <div className="relative overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-[#102c4a] via-[#15365D] to-[#0d5f55] p-6 text-white shadow-[0_26px_64px_rgba(21,54,93,0.24)] sm:p-8">
                <div
                  aria-hidden="true"
                  className="absolute -right-16 -top-20 h-56 w-56 rounded-full border border-white/10 bg-white/[0.035]"
                />

                <div className="relative">
                  <p className="text-[10px] font-bold uppercase tracking-[.2em] text-emerald-200">
                    RozgarSetu · Skills meet opportunity
                  </p>

                  <h2 className="mt-4 max-w-md font-display text-2xl font-bold leading-tight sm:text-3xl">
                    Skills connect people. Opportunities build futures.
                  </h2>

                  <div className="mt-7 grid gap-3 sm:grid-cols-2">
                    <article className="rounded-2xl border border-white/10 bg-white/[0.08] p-4 shadow-lg backdrop-blur-sm">
                      <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-300/15 text-emerald-200">
                        <Zap size={20} />
                      </span>

                      <p className="mt-4 text-[10px] font-semibold uppercase tracking-[.14em] text-white/55">
                        Skill category
                      </p>

                      <p className="mt-1 font-display text-base font-bold">
                        Electrical Work
                      </p>

                      <p className="mt-1 text-xs text-white/60">
                        Find skilled hands for every task
                      </p>
                    </article>

                    <article className="rounded-2xl border border-white/10 bg-white/[0.08] p-4 shadow-lg backdrop-blur-sm sm:translate-y-5">
                      <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/10 text-emerald-200">
                        <Hammer size={20} />
                      </span>

                      <p className="mt-4 text-[10px] font-semibold uppercase tracking-[.14em] text-white/55">
                        Skill category
                      </p>

                      <p className="mt-1 font-display text-base font-bold">
                        Carpentry &amp; Home Services
                      </p>

                      <p className="mt-1 text-xs text-white/60">
                        Local skills, meaningful work
                      </p>
                    </article>
                  </div>

                  <div className="mt-7 flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.06] px-3 py-3 sm:mt-9">
                    <div className="flex items-center gap-3">
                      <span className="grid h-10 w-10 place-items-center rounded-xl bg-teal font-display text-lg font-extrabold text-white">
                        R
                      </span>

                      <div>
                        <p className="font-display text-sm font-extrabold">
                          Rozgar
                          <span className="text-emerald-300">Setu</span>
                        </p>

                        <p className="mt-0.5 text-[10px] text-white/55">
                          A bridge from skill to opportunity
                        </p>
                      </div>
                    </div>

                    <span className="hidden items-center gap-1.5 text-xs font-medium text-emerald-200 sm:flex">
                      <MapPin size={14} />
                      Made for local work
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Search Section */}
        <section className="container-shell relative z-10 -mt-2 pb-2 sm:-mt-5">
          <form
            onSubmit={submitSearch}
            className="card grid gap-2 rounded-2xl p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,.75fr)_auto] sm:items-center sm:p-4"
          >
            <label className="flex min-w-0 items-center gap-3 rounded-xl bg-mist px-4 py-3.5 focus-within:ring-2 focus-within:ring-teal/15">
              <Search size={19} className="shrink-0 text-teal" />

              <input
                aria-label="Search a skill or job title"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search a skill or job title"
                className="w-full min-w-0 bg-transparent text-sm text-navy outline-none placeholder:text-muted"
              />
            </label>

            <label className="flex min-w-0 items-center gap-3 rounded-xl bg-mist px-4 py-3.5 focus-within:ring-2 focus-within:ring-teal/15">
              <MapPin size={18} className="shrink-0 text-teal" />

              <select
                aria-label="Select a location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full min-w-0 bg-transparent text-sm text-muted outline-none"
              >
                <option value="">Any location</option>
                <option>Bhopal</option>
                <option>Indore</option>
                <option>Delhi</option>
                <option>Mumbai</option>
              </select>
            </label>

            <button className="btn-primary min-h-12 w-full px-5 sm:w-auto">
              Search Opportunities <ArrowRight size={17} />
            </button>
          </form>
        </section>

        {/* Explore by Skill */}
        <section className="container-shell py-16 sm:py-20">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="text-sm font-bold uppercase tracking-[.14em] text-teal">
                Explore by skill
              </p>

              <h2 className="mt-2 font-display text-3xl font-extrabold text-navy sm:text-4xl">
                Find work by skill.
              </h2>
            </div>

            <Link
              to="/workers"
              className="flex items-center gap-1 font-bold text-blue"
            >
              View all workers <ChevronRight size={17} />
            </Link>
          </div>

          <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {categories.map(({ name, search: categorySearch, icon: Icon }) => (
              <Link
                key={name}
                to={`/workers?search=${encodeURIComponent(categorySearch)}`}
                className="group flex min-h-32 min-w-0 flex-col items-start justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_4px_16px_rgba(23,54,93,0.035)] transition duration-200 hover:-translate-y-1 hover:border-teal/30 hover:shadow-[0_12px_26px_rgba(23,54,93,0.09)] sm:p-5"
              >
                <span className="flex w-full items-center justify-between">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-teal/10 text-teal transition group-hover:bg-teal group-hover:text-white">
                    <Icon size={20} />
                  </span>

                  <ChevronRight
                    size={17}
                    className="text-slate-300 transition group-hover:translate-x-1 group-hover:text-teal"
                  />
                </span>

                <span className="mt-5 text-sm font-bold leading-5 text-navy">
                  {name}
                </span>

                <span className="mt-1 text-xs font-medium text-muted group-hover:text-teal">
                  Explore skill
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Why Rozgar Setu */}
        <section className="bg-white py-16 sm:py-20">
          <div className="container-shell">
            <div className="max-w-2xl">
              <p className="text-sm font-bold uppercase tracking-[.14em] text-teal">
                Why Rozgar Setu
              </p>

              <h2 className="mt-3 font-display text-3xl font-extrabold text-navy sm:text-4xl">
                A simpler way to move from skill to opportunity.
              </h2>
            </div>

            <div className="mt-12 grid gap-5 md:grid-cols-3">
              <Feature
                icon={<Users />}
                title="Worker-first profiles"
                text="Skills, experience and training come together in one place, so every profile tells a fuller story."
              />

              <Feature
                icon={<Clock3 />}
                title="Clear availability"
                text="Simple schedules help customers and businesses connect with the right person at the right time."
              />

              <Feature
                icon={<ShieldCheck />}
                title="Organised records"
                text="Bookings, reviews and payment details stay organised throughout every connection."
              />
            </div>
          </div>
        </section>

        {/* Latest Opportunities */}
        <section className="container-shell py-16 sm:py-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-bold uppercase tracking-[.14em] text-teal">
                Real opportunities
              </p>

              <h2 className="mt-2 font-display text-3xl font-extrabold text-navy">
                Latest opportunities
              </h2>
            </div>

            <Link
              to="/jobs"
              className="flex items-center gap-1 font-bold text-blue"
            >
              Browse all jobs <ArrowRight size={17} />
            </Link>
          </div>

          {jobsLoading ? (
            <p className="mt-7 rounded-2xl bg-mist px-6 py-10 text-center text-sm text-muted">
              Loading published opportunities…
            </p>
          ) : jobsError ? (
            <div
              role="alert"
              className="mt-7 rounded-2xl border border-amber-200 bg-amber-50 px-6 py-8 text-center"
            >
              <p className="font-semibold text-navy">
                Opportunities couldn’t be loaded just now.
              </p>

              <p className="mt-2 text-sm text-muted">
                You can still explore all available jobs.
              </p>

              <Link to="/jobs" className="btn-secondary mt-5">
                Explore Jobs <ArrowRight size={16} />
              </Link>
            </div>
          ) : jobs.length ? (
            <div className="mt-7 grid gap-5 md:grid-cols-3">
              {jobs.map((job) => (
                <JobCard key={job.id} job={job} />
              ))}
            </div>
          ) : (
            <div className="mt-7 flex flex-col items-center rounded-3xl border border-slate-200/80 bg-gradient-to-br from-mist via-white to-teal/[0.04] px-6 py-10 text-center sm:py-12">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-teal/10 text-teal">
                <BriefcaseBusiness size={22} />
              </span>

              <p className="mt-4 font-display text-xl font-bold text-navy">
                Your next opportunity is on its way.
              </p>

              <p className="mt-2 max-w-md text-sm leading-6 text-muted">
                There aren’t any published jobs to show yet. Explore the jobs
                page and check back as new roles are posted.
              </p>

              <Link to="/jobs" className="btn-primary mt-5">
                Explore Jobs <ArrowRight size={16} />
              </Link>
            </div>
          )}
        </section>

        {/* Final CTA */}
        <section className="container-shell pb-16 sm:pb-20">
          <div className="relative overflow-hidden rounded-[2rem] bg-[#15365D] p-8 text-white shadow-[0_22px_55px_rgba(21,54,93,0.18)] sm:p-12">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-20 -top-32 h-80 w-80 rounded-full border border-white/10 bg-teal/20 blur-2xl"
            />

            <div className="relative flex flex-col justify-between gap-7 md:flex-row md:items-center">
              <div className="min-w-0">
                <p className="font-display text-3xl font-extrabold sm:text-4xl">
                  Your next opportunity starts here.
                </p>

                <p className="mt-3 max-w-2xl leading-7 text-slate-200">
                  Create your profile, showcase your skills and connect with
                  opportunities around you.
                </p>
              </div>

              <Link
                to="/register"
                className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-6 py-3 font-bold text-[#15365D] shadow-sm transition hover:-translate-y-0.5 hover:bg-emerald-50 focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-[#15365D]"
              >
                Get Started <ArrowRight size={17} />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
