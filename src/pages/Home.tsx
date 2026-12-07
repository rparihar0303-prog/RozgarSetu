
import { Fragment, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BriefcaseBusiness,
  CalendarCheck,
  ChevronRight,
  HardHat,
  Home as HomeIcon,
  Sprout,
  TrendingUp,
  User,
  UserPlus,
  Utensils,
} from 'lucide-react';

import { supabase } from '../lib/supabase';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { JobCard } from '../components/JobCard';
import homePageImage from '../images/home_page_image.png';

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
  { name: 'Home Services', search: 'Home Services', icon: HomeIcon },
  { name: 'Hotels & Restaurants', search: 'Hotels', icon: Utensils },
  { name: 'Office & Commercial', search: 'Office', icon: BriefcaseBusiness },
  { name: 'Agriculture & Farms', search: 'Agriculture', icon: Sprout },
  { name: 'Construction & Warehouse', search: 'Construction', icon: HardHat },
];

const steps = [
  {
    title: '1. Create Your Profile',
    text: 'Register as a worker or requester',
    icon: UserPlus,
  },
  {
    title: '2. Connect & Book',
    text: 'Find the right match and book easily',
    icon: CalendarCheck,
  },
  {
    title: '3. Track Work & Earnings',
    text: 'Monitor progress and get paid',
    icon: TrendingUp,
  },
];

export default function Home() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [jobsLoading, setJobsLoading] = useState(true);
  const [jobsError, setJobsError] = useState('');

  // Backend: latest published jobs (unchanged)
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
        setJobsError('Unable to load published jobs. Please try again later.');
      } else {
        setJobs((data ?? []) as Job[]);
      }

      setJobsLoading(false);
    };

    void load().catch((error: unknown) => {
      console.error('Unable to load latest published jobs:', error);

      if (!cancelled) {
        setJobsError('Unable to load published jobs. Please try again later.');
        setJobsLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <Header />

      <main className="w-full min-w-0">

        {/* ================= Hero ================= */}
        <section className="w-full overflow-hidden rounded-b-2xl bg-gradient-to-b from-[#e8f0fe] to-[#eef4ff] shadow-[0_10px_22px_rgba(15,23,42,0.12)]">
          <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 items-center gap-5 px-5 py-8 sm:px-8 md:grid-cols-[1.1fr_0.9fr] md:gap-8 md:px-10 lg:min-h-[340px] lg:grid-cols-[1.1fr_0.9fr] lg:gap-12 lg:px-12 lg:py-10">

            <div className="flex flex-col items-start justify-center">
              <h1 className="max-w-2xl text-[1.8rem] font-bold leading-[1.2] text-slate-900 sm:text-4xl lg:text-[2.65rem]">
                Better Jobs for Workers.
                <span className="mt-1 block text-[#0b57d0]">
                  Better Services for Customers.
                </span>
              </h1>

              <p className="mb-6 mt-4 max-w-xl text-base font-medium leading-relaxed text-slate-700 sm:text-lg lg:text-xl">
                Your Bridge to Better Opportunities, Helping workers find jobs,
                customers find services
              </p>

              <div className="flex w-full flex-wrap gap-3 sm:w-auto sm:gap-4">
                <Link
                  to="/workers"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-[#0a46b8] bg-[#0a46b8] px-5 py-3 text-sm font-semibold text-white transition duration-200 hover:-translate-y-0.5 hover:bg-[#083b9c] sm:px-6 sm:text-base"
                >
                  <User size={19} />
                  Find a Worker
                  <ArrowRight size={18} />
                </Link>

                <Link
                  to="/jobs"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-[#0b57d0] bg-white px-5 py-3 text-sm font-semibold text-[#0a2a6c] transition duration-200 hover:-translate-y-0.5 hover:bg-blue-50 sm:px-6 sm:text-base"
                >
                  <BriefcaseBusiness size={19} className="text-[#0b57d0]" />
                  Find a Job
                  <ArrowRight size={18} className="text-[#0b57d0]" />
                </Link>
              </div>
            </div>

            <div className="flex w-full items-center justify-center md:justify-end">
              <img
                src={homePageImage}
                alt="A worker and a customer shaking hands"
                className="h-auto max-h-[300px] w-full max-w-[680px] object-contain sm:max-h-[380px] sm:max-w-[800px] lg:max-h-[520px] lg:max-w-[1100px] lg:-translate-x-[35px] lg:scale-[1.18]"/>
            </div>

          </div>
        </section>

        {/* ================= Work Categories ================= */}
        <section className="mx-auto w-full max-w-[1440px] px-5 pb-5 pt-12 sm:px-8 lg:px-12 lg:pt-14">

          <h2 className="text-center text-2xl font-bold text-[#0a2a6c] sm:text-[1.8rem]">
            Explore <span className="text-[#0b57d0]">Work Categories</span>
          </h2>

          <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5 lg:gap-5">
            {categories.map(({ name, search, icon: Icon }) => (
              <Link
                key={name}
                to={`/workers?search=${encodeURIComponent(search)}`}
                className="flex min-h-[125px] flex-col items-center justify-center gap-3 rounded-2xl border border-slate-100 bg-white px-3 py-5 text-center shadow-sm transition duration-200 hover:-translate-y-1 hover:border-blue-100 hover:shadow-lg sm:min-h-[145px] sm:gap-4"
              >
                <Icon
                  size={42}
                  strokeWidth={2.1}
                  className="shrink-0 text-[#0b57d0] sm:h-11 sm:w-11"
                />
                <span className="text-sm font-semibold leading-snug text-[#0a2a6c] sm:text-base">
                  {name}
                </span>
              </Link>
            ))}
          </div>

        </section>

        {/* ================= How it works ================= */}
        <section className="mx-auto w-full max-w-[1440px] px-5 py-7 sm:px-8 lg:px-12 lg:py-9">

          <div className="rounded-2xl bg-[#e6eefb] px-5 py-7 sm:px-8 sm:py-9 lg:px-12">

            <h2 className="text-center text-2xl font-bold text-[#0a2a6c] sm:text-[1.8rem]">
              How <span className="text-[#0b57d0]">Rozgar Setu</span> Works
            </h2>

            <div className="mt-8 grid grid-cols-1 items-center gap-6 md:grid-cols-[1fr_auto_1fr_auto_1fr] md:gap-4 lg:gap-7">

              {steps.map(({ title, text, icon: Icon }, index) => (
                <Fragment key={title}>
                  <div className="flex items-center gap-4 sm:gap-5">
                    <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-[#d6e4fb] text-[#0b57d0] sm:h-[72px] sm:w-[72px]">
                      <Icon size={32} />
                    </span>

                    <div className="min-w-0">
                      <h3 className="text-base font-semibold leading-snug text-[#0a2a6c] sm:text-lg">
                        {title}
                      </h3>
                      <p className="mt-1 text-sm leading-relaxed text-slate-600">
                        {text}
                      </p>
                    </div>
                  </div>

                  {index < steps.length - 1 && (
                    <ArrowRight
                      aria-hidden="true"
                      size={27}
                      className="hidden shrink-0 text-[#0b57d0] md:block"
                    />
                  )}
                </Fragment>
              ))}

            </div>
          </div>
        </section>

        {/* ================= Latest opportunities ================= */}
        <section className="mx-auto w-full max-w-[1440px] px-5 pb-14 pt-5 sm:px-8 sm:pb-16 lg:px-12 lg:pb-20">

          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-2xl font-bold text-[#0a2a6c] sm:text-[1.8rem]">
              Latest <span className="text-[#0b57d0]">Opportunities</span>
            </h2>

            <Link
              to="/jobs"
              className="inline-flex items-center gap-1 font-semibold text-[#0b57d0] transition hover:gap-2"
            >
              Browse all jobs <ChevronRight size={18} />
            </Link>
          </div>

          {jobsLoading ? (
            <p className="mt-7 rounded-2xl bg-[#e8f0fe] px-6 py-12 text-center text-sm text-slate-600">
              Loading published opportunities…
            </p>
          ) : jobsError ? (
            <div
              role="alert"
              className="mt-7 rounded-2xl border border-amber-200 bg-amber-50 px-6 py-10 text-center"
            >
              <p className="font-semibold text-[#0a2a6c]">
                Opportunities couldn’t be loaded just now.
              </p>
              <p className="mt-2 text-sm text-slate-600">
                You can still explore all available jobs.
              </p>
              <Link
                to="/jobs"
                className="mt-5 inline-flex items-center gap-2 rounded-full border border-[#0b57d0] bg-white px-5 py-3 font-semibold text-[#0a2a6c]"
              >
                Explore Jobs <ArrowRight size={16} />
              </Link>
            </div>
          ) : jobs.length ? (
            <div className="mt-7 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {jobs.map((job) => (
                <JobCard key={job.id} job={job} />
              ))}
            </div>
          ) : (
            <div className="mt-7 flex min-h-[280px] flex-col items-center justify-center rounded-3xl bg-[#e8f0fe] px-6 py-12 text-center sm:min-h-[310px]">

              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white text-[#0b57d0]">
                <BriefcaseBusiness size={25} />
              </span>

              <p className="mt-5 text-lg font-bold text-[#0a2a6c] sm:text-xl">
                Your next opportunity is on its way.
              </p>

              <p className="mt-2 max-w-md text-sm leading-6 text-slate-600 sm:text-base">
                There aren’t any published jobs to show yet. Check back as new
                roles are posted.
              </p>

              <Link
                to="/jobs"
                className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#0a46b8] px-7 py-3 font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#083b9c]"
              >
                Explore Jobs <ArrowRight size={17} />
              </Link>

            </div>
          )}

        </section>

      </main>

      <Footer />
    </>
  );
}
