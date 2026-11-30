
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BriefcaseBusiness, Search } from 'lucide-react';

import { supabase } from '../lib/supabase';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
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

export default function JobsPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    const client = supabase;

    if (!client) {
      setLoadError(
        'Supabase is not configured. Check your environment variables.',
      );
      setLoading(false);
      return;
    }

    let cancelled = false;

    const loadJobs = async () => {
      setLoading(true);
      setLoadError('');

      const loadedJobs: Job[] = [];
      const pageSize = 500;
      let offset = 0;

      while (true) {
        const { data, error } = await client
          .from('public_published_jobs')
          .select(
            'id, title, city, description, employment_type, wage_min, wage_max, urgent, created_at',
          )
          .order('created_at', { ascending: false })
          .range(offset, offset + pageSize - 1);

        if (cancelled) return;

        if (error) {
          console.error('Unable to load published jobs:', error);

          setJobs([]);
          setLoadError(
            'Unable to load published jobs. Please try again later.',
          );
          setLoading(false);
          return;
        }

        const page = (data ?? []) as Job[];

        loadedJobs.push(...page);

        if (page.length < pageSize) break;

        offset += pageSize;
      }

      if (cancelled) return;

      setJobs(loadedJobs);
      setLoading(false);
    };

    void loadJobs().catch((error: unknown) => {
      console.error('Unable to load published jobs:', error);

      if (!cancelled) {
        setJobs([]);
        setLoadError(
          'Unable to load published jobs. Please try again later.',
        );
        setLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const term = search.trim().toLocaleLowerCase();

  const filteredJobs = term
    ? jobs.filter((job) =>
        `${job.title} ${job.city} ${job.description}`
          .toLocaleLowerCase()
          .includes(term),
      )
    : jobs;

  return (
    <>
      <Header />

      <main className="container-shell py-10 sm:py-16">
        <p className="text-sm font-bold uppercase tracking-[.14em] text-teal">
          Job board
        </p>

        <h1 className="mt-3 font-display text-4xl font-extrabold text-navy sm:text-5xl">
          Find your next opportunity.
        </h1>

        <p className="mt-5 max-w-2xl text-lg leading-8 text-muted">
          Explore published jobs from businesses looking for dependable
          skills across India.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(search.trim());
          }}
          className="card mt-10 flex flex-wrap items-center gap-3 p-3 sm:flex-nowrap"
        >
          <Search
            className="mt-0 shrink-0 text-muted sm:ml-2"
            size={20}
          />

          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search job title, city or workplace"
            className="min-w-0 flex-1 px-2 py-3 outline-none"
          />

          <button className="btn-primary w-full justify-center sm:w-auto">
            Search jobs
          </button>
        </form>

        {loading ? (
          <p className="py-16 text-center text-muted">
            Loading published jobs…
          </p>
        ) : loadError ? (
          <p
            role="alert"
            className="mt-8 rounded-xl border border-red-200 bg-red-50 p-4 text-center text-red-700"
          >
            {loadError}
          </p>
        ) : filteredJobs.length ? (
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {filteredJobs.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        ) : (
          <div className="card mt-10 p-12 text-center">
            <BriefcaseBusiness className="mx-auto text-muted" />

            <p className="mt-4 font-bold text-navy">
              {term ? 'No matching jobs found' : 'No published jobs yet'}
            </p>

            <p className="mt-2 text-sm text-muted">
              {term
                ? 'Try another job title, city or description.'
                : 'Check back soon as local businesses post new requirements.'}
            </p>
          </div>
        )}
      </main>

      <Footer />
    </>
  );
}
