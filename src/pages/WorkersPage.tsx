
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Search, Users } from 'lucide-react';

import { supabase } from '../lib/supabase';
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

const publicWorkerFields =
  'id, display_name, avatar_url, city, area, bio, created_at';

export default function WorkersPage() {
  const [workers, setWorkers] = useState<Worker[]>([]);

  const routeQuery = new URLSearchParams(useLocation().search);

  const [search, setSearch] = useState(
    routeQuery.get('search') ?? '',
  );

  const city =
    routeQuery.get('city')?.trim().toLocaleLowerCase() ?? '';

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

    const loadWorkers = async () => {
      setLoading(true);
      setLoadError('');

      const loadedWorkers: Worker[] = [];
      const pageSize = 500;
      let offset = 0;

      while (true) {
        const { data, error } = await client
          .from('public_worker_profiles')
          .select(publicWorkerFields)
          .range(offset, offset + pageSize - 1);

        if (cancelled) return;

        if (error) {
          console.error(
            'Unable to load public worker profiles:',
            error,
          );

          setWorkers([]);
          setLoadError(
            'Unable to load worker profiles. Please try again later.',
          );
          setLoading(false);
          return;
        }

        const page = (data ?? []) as Worker[];

        loadedWorkers.push(...page);

        if (page.length < pageSize) break;

        offset += pageSize;
      }

      if (cancelled) return;

      setWorkers(loadedWorkers);
      setLoading(false);
    };

    void loadWorkers().catch((error: unknown) => {
      console.error(
        'Unable to load public worker profiles:',
        error,
      );

      if (!cancelled) {
        setWorkers([]);
        setLoadError(
          'Unable to load worker profiles. Please try again later.',
        );
        setLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const term = search.trim().toLocaleLowerCase();

  const filteredWorkers = workers.filter((worker) => {
    const searchableText = [
      worker.display_name ?? '',
      worker.city ?? '',
      worker.area ?? '',
      worker.bio ?? '',
    ]
      .join(' ')
      .toLocaleLowerCase();

    const matchesSearch =
      !term || searchableText.includes(term);

    const matchesCity =
      !city ||
      (worker.city ?? '').toLocaleLowerCase().includes(city);

    return matchesSearch && matchesCity;
  });

  return (
    <>
      <Header />

      <main className="container-shell py-16">
        <div className="max-w-2xl">
          <p className="text-sm font-bold uppercase tracking-[.14em] text-teal">
            Worker directory
          </p>

          <h1 className="mt-3 font-display text-4xl font-extrabold text-navy sm:text-5xl">
            Find people who get the work done.
          </h1>

          <p className="mt-5 text-lg leading-8 text-muted">
            Discover public worker profiles by name, location and
            experience. Private contact details stay protected.
          </p>
        </div>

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
            placeholder="Search by name, city, area or bio"
            className="min-w-0 flex-1 px-2 py-3 outline-none"
          />

          <button className="btn-primary w-full justify-center sm:w-auto">
            Search
          </button>
        </form>

        {loading ? (
          <p className="py-16 text-center text-muted">
            Loading worker profiles…
          </p>
        ) : loadError ? (
          <p
            role="alert"
            className="mt-8 rounded-xl border border-red-200 bg-red-50 p-4 text-center text-red-700"
          >
            {loadError}
          </p>
        ) : filteredWorkers.length ? (
          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredWorkers.map((worker) => (
              <Link
                to={`/workers/${worker.id}`}
                key={worker.id}
                className="card min-w-0 p-6 transition hover:-translate-y-1 hover:shadow-xl"
              >
                <div className="flex min-w-0 items-center gap-4">
                  <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-teal/10 font-display text-xl font-extrabold text-teal">
                    {(worker.display_name || 'W')
                      .slice(0, 1)
                      .toUpperCase()}
                  </div>

                  <div className="min-w-0">
                    <h2 className="break-words font-display font-bold text-navy">
                      {worker.display_name || 'Worker'}
                    </h2>

                    <p className="break-words text-sm text-muted">
                      {[worker.city, worker.area]
                        .filter(Boolean)
                        .join(', ') || 'Location not listed'}
                    </p>
                  </div>
                </div>

                <p className="mt-5 line-clamp-2 text-sm leading-6 text-muted">
                  {worker.bio ||
                    'Skilled professional building a public profile on Rozgar Setu.'}
                </p>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs font-semibold text-muted">
                  <span>Public worker profile</span>

                  {worker.created_at && (
                    <span>
                      Joined{' '}
                      {new Date(
                        worker.created_at,
                      ).toLocaleDateString('en-IN')}
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="card mt-10 p-12 text-center">
            <Users className="mx-auto text-muted" />

            <p className="mt-4 font-bold text-navy">
              {term
                ? 'No public profiles match your search'
                : 'No public profiles available yet'}
            </p>

            <p className="mt-2 text-sm text-muted">
              {term
                ? 'Try another name, city, area or bio keyword.'
                : 'Workers will appear here when their profiles are eligible for public discovery.'}
            </p>
          </div>
        )}
      </main>

      <Footer />
    </>
  );
}
