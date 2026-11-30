
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

import { supabase } from '../lib/supabase';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';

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

const formatMoney = (value: number | null) =>
  value
    ? new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0,
      }).format(value)
    : 'Discussed after selection';

export default function JobDetails() {
  const { pathname } = useLocation();
  const id = pathname.split('/').pop();

  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    const client = supabase;

    if (!client || !id) {
      setLoading(false);

      if (!client) {
        setLoadError(
          'Supabase is not configured. Check your environment variables.',
        );
      }

      return;
    }

    let cancelled = false;

    const loadJob = async () => {
      setLoading(true);
      setLoadError('');

      const { data, error } = await client
        .from('public_published_jobs')
        .select(
          'id, title, city, description, employment_type, wage_min, wage_max, urgent, created_at',
        )
        .eq('id', id)
        .maybeSingle();

      if (cancelled) return;

      if (error) {
        console.error(
          'Unable to load published job details:',
          error,
        );

        setLoadError(
          'Unable to load this opportunity. Please try again later.',
        );
      } else {
        setJob(data as Job | null);
      }

      setLoading(false);
    };

    void loadJob().catch((error: unknown) => {
      console.error(
        'Unable to load published job details:',
        error,
      );

      if (!cancelled) {
        setLoadError(
          'Unable to load this opportunity. Please try again later.',
        );
        setLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [id]);

  return (
    <>
      <Header />

      <main className="container-shell py-10 sm:py-16">
        {loading ? (
          <p className="py-20 text-center text-muted">
            Loading opportunity…
          </p>
        ) : loadError ? (
          <p
            role="alert"
            className="py-20 text-center text-red-700"
          >
            {loadError}
          </p>
        ) : job ? (
          <div className="mx-auto max-w-3xl min-w-0">
            <Link
              to="/jobs"
              className="text-sm font-bold text-teal"
            >
              ← Back to jobs
            </Link>

            <div className="card mt-6 min-w-0 p-5 sm:p-10">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-bold uppercase tracking-[.14em] text-teal">
                    Open opportunity
                  </p>

                  <h1 className="mt-3 break-words font-display text-3xl font-extrabold text-navy sm:text-4xl">
                    {job.title}
                  </h1>

                  <p className="mt-3 text-muted">
                    {job.city} · {job.employment_type.replace('_', ' ')}
                  </p>
                </div>

                {job.urgent && (
                  <span className="shrink-0 rounded-full bg-amber/15 px-3 py-1.5 text-sm font-bold text-amber">
                    Urgent hiring
                  </span>
                )}
              </div>

              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-mist p-4">
                  <p className="text-xs font-bold uppercase text-muted">
                    Wage range
                  </p>

                  <p className="mt-1 break-words font-bold text-navy">
                    {formatMoney(job.wage_min)}
                    {job.wage_max
                      ? ` – ${formatMoney(job.wage_max)}`
                      : ''}
                  </p>
                </div>

                <div className="rounded-xl bg-mist p-4">
                  <p className="text-xs font-bold uppercase text-muted">
                    Posted
                  </p>

                  <p className="mt-1 font-bold text-navy">
                    {new Date(job.created_at).toLocaleDateString('en-IN')}
                  </p>
                </div>
              </div>

              <h2 className="mt-10 font-display text-xl font-bold text-navy">
                About the work
              </h2>

              <p className="mt-3 whitespace-pre-line break-words leading-7 text-muted">
                {job.description}
              </p>

              <Link to="/login" className="btn-primary mt-8">
                Sign in to apply <ArrowRight size={17} />
              </Link>
            </div>
          </div>
        ) : (
          <div className="py-20 text-center text-muted">
            This opportunity is unavailable or has been closed.
          </div>
        )}
      </main>

      <Footer />
    </>
  );
}
