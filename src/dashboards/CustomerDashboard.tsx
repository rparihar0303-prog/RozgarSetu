
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Loader2,
  ChevronRight,
  Zap,
  Droplets,
  Sparkles,
  Hammer,
  AirVent,
  Grip,
  ArrowRight,
  CalendarDays,
  Users,
  Check,
} from 'lucide-react';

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

type QuickService = {
  label: string;
  match: RegExp;
  icon: ReactNode;
};

type PopularService = {
  name: string;
  price: string;
  match: RegExp;
  image: string;
  icon: ReactNode;
};

const pageWrap = 'mx-auto w-full max-w-[1366px] px-5 sm:px-9';

const HERO_IMAGE = '/customer-hero.png';

function scrollToId(id: string) {
  document
    .getElementById(id)
    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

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
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0B57D0]">
        {eyebrow}
      </p>

      <h1 className="mt-2 font-display text-2xl font-extrabold text-[#0F172A] sm:text-3xl">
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
      className={`grid ${size} shrink-0 place-items-center overflow-hidden rounded-xl bg-[#EAF1FB] font-bold text-[#0B57D0]`}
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

const quickServices: QuickService[] = [
  {
    label: 'Electrician',
    match: /electric/i,
    icon: <Zap size={27} className="text-[#F5A300]" fill="currentColor" />,
  },
  {
    label: 'Plumber',
    match: /plumb/i,
    icon: <Droplets size={27} className="text-[#173E78]" />,
  },
  {
    label: 'Cleaning',
    match: /clean/i,
    icon: <Sparkles size={27} className="text-[#F5A300]" />,
  },
  {
    label: 'Carpenter',
    match: /carpent/i,
    icon: <Hammer size={27} className="text-[#7A4B1E]" />,
  },
  {
    label: 'AC Repair',
    match: /\bac\b|air/i,
    icon: <AirVent size={27} className="text-[#0B57D0]" />,
  },
  {
    label: 'More',
    match: /^$/,
    icon: <Grip size={27} className="text-[#12A36B]" />,
  },
];

const popularServices: PopularService[] = [
  {
    name: 'Electrician',
    price: '₹199',
    match: /electric/i,
    image: '/services/electrician.jpg',
    icon: <Zap size={32} />,
  },
  {
    name: 'Plumbing',
    price: '₹199',
    match: /plumb/i,
    image: '/services/plumbing.jpg',
    icon: <Droplets size={32} />,
  },
  {
    name: 'Home Cleaning',
    price: '₹249',
    match: /clean/i,
    image: '/services/cleaning.jpg',
    icon: <Sparkles size={32} />,
  },
  {
    name: 'AC Service',
    price: '₹399',
    match: /\bac\b|air/i,
    image: '/services/ac-service.jpg',
    icon: <AirVent size={32} />,
  },
];

function ServiceImage({
  src,
  icon,
}: {
  src: string;
  icon: ReactNode;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="grid h-full w-full place-items-center bg-gradient-to-br from-[#DCE9FB] to-[#F2F6FC] text-[#0B57D0]">
        {icon}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
      className="h-full w-full object-cover"
    />
  );
}

function Skyline() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 240"
      preserveAspectRatio="xMidYMax slice"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-full w-full opacity-60"
    >
      <g fill="#C9D5E8">
        <rect x="560" y="120" width="46" height="120" />
        <rect x="610" y="80" width="38" height="160" />
        <rect x="652" y="140" width="52" height="100" />
        <rect x="940" y="110" width="60" height="130" />
        <rect x="1004" y="70" width="44" height="170" />
        <rect x="1052" y="130" width="70" height="110" />
      </g>

      <g fill="#B7C6DE">
        <path d="M250 240V190h40v-22h24v22h60v50z" />
        <path d="M330 190l70-30 150-2v32z" />
        <rect x="430" y="150" width="6" height="40" />
      </g>

      <g fill="#D7E0EE">
        <ellipse cx="790" cy="200" rx="26" ry="40" />
        <ellipse cx="840" cy="190" rx="22" ry="50" />
        <ellipse cx="890" cy="205" rx="20" ry="36" />
      </g>
    </svg>
  );
}

function Hero() {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <section className="relative overflow-hidden bg-gradient-to-r from-[#E9F0FB] via-[#F3F7FD] to-[#E4ECF8]">
      <Skyline />

      <div
        className={`${pageWrap} relative grid items-center gap-4 py-5 md:grid-cols-[1.15fr_1fr] md:py-5`}
      >
        <div className="relative z-10">
          <h1 className="font-display text-[32px] font-extrabold leading-[1.15] text-[#0F172A] sm:text-[38px]">
            Get trusted help,
            <br />
            right when you <span className="text-[#0B57D0]">need it.</span>
          </h1>

          <p className="mt-3 max-w-[560px] text-[16px] font-medium leading-6 text-[#1E293B]">
            Book skilled &amp; unskilled workers for home services, repairs,
            cleaning and more - in just a few clicks!
          </p>

          <Link
            to="/customer/workers"
            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0B57D0] px-5 py-2.5 text-base font-bold text-white shadow-md shadow-[#0B57D0]/25 transition hover:bg-[#0A49AE] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B2A5B]"
          >
            Find Workers <ArrowRight size={19} />
          </Link>
        </div>

        <div className="relative hidden h-[210px] md:block">
          <div
            className="absolute left-[6%] top-1 -rotate-[8deg] text-center text-[27px] leading-8 text-[#0F172A]"
            style={{
              fontFamily: "'Caveat', 'Segoe Script', 'Comic Sans MS', cursive",
            }}
          >
            Work Made
            <br />
            Easier Than Ever!
            <span className="mx-auto mt-1 block h-[5px] w-[80%] rounded-full bg-[#6B3FA0]" />
          </div>

          {!imageFailed && (
            <img
              src={HERO_IMAGE}
              alt="Customer using RozgarSetu to find services"
              onError={() => setImageFailed(true)}
              className="absolute bottom-[-25px] right-0 h-[120%] max-w-none object-contain object-bottom"
            />
          )}
        </div>
      </div>
    </section>
  );
}

function HowItWorksStrip() {
  const steps = [
    {
      title: 'Choose a Service',
      text: 'Pick what you need',
      icon: <CalendarDays size={29} className="text-[#0B57D0]" />,
    },
    {
      title: 'Connect with a Worker',
      text: 'View profiles & book',
      icon: <Users size={29} className="text-[#0B57D0]" />,
    },
    {
      title: 'Get the Job Done',
      text: 'Rate & review',
      icon: <Check size={22} className="text-white" strokeWidth={3} />,
      done: true,
    },
  ];

  return (
    <section
      id="how-it-works"
      className="scroll-mt-24 bg-gradient-to-r from-[#E7EEFA] to-[#F1F5FC]"
    >
      <div
        className={`${pageWrap} flex flex-col gap-5 py-5 lg:flex-row lg:items-center lg:gap-8`}
      >
        <div className="shrink-0 border-[#9FB0CB] lg:border-r lg:pr-8">
          <h2 className="font-display text-[21px] font-extrabold leading-6 text-[#0F172A]">
            How RozgarSetu
            <br />
            Works?
          </h2>

          <p className="mt-1 text-xs font-medium text-[#334155]">
            Book. Track. Get it done.
          </p>
        </div>

        <ol className="grid flex-1 items-center gap-4 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
          {steps.flatMap((step, index) => {
            const item = (
              <li key={step.title} className="flex items-center gap-3">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#0B2A5B] text-sm font-bold text-white">
                  {index + 1}
                </span>

                {step.done ? (
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#12A36B]">
                    {step.icon}
                  </span>
                ) : (
                  <span className="shrink-0">{step.icon}</span>
                )}

                <div>
                  <p className="text-sm font-bold text-[#0F172A]">
                    {step.title}
                  </p>
                  <p className="text-xs text-[#475569]">{step.text}</p>
                </div>
              </li>
            );

            if (index === steps.length - 1) return [item];

            return [
              item,
              <li
                key={`arrow-${index}`}
                aria-hidden="true"
                className="hidden justify-center text-[#0B57D0] md:flex"
              >
                <ArrowRight size={24} />
              </li>,
            ];
          })}
        </ol>
      </div>
    </section>
  );
}

/**
 * Customer home page.
 * Compact layout: Hero, service shortcuts, popular services and How It Works.
 */
export function CustomerOverview() {
  const chooseService = (match: RegExp) => {
    if (match.source === '^$') {
      scrollToId('services');
      return;
    }

    scrollToId('request-service');
  };

  return (
    <div className="bg-[#F4F7FC]">
      <Hero />

      {/* Service shortcuts */}
      <section id="services" className="scroll-mt-24 bg-[#F8FAFE]">
        <div className={`${pageWrap} py-5`}>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 lg:gap-4">
            {quickServices.map((service) => (
              <button
                key={service.label}
                type="button"
                onClick={() => chooseService(service.match)}
                className="flex h-[74px] flex-col items-center justify-center gap-1.5 rounded-xl border border-[#E4EBF6] bg-white/70 text-sm font-semibold text-[#0F172A] shadow-sm transition hover:-translate-y-0.5 hover:border-[#0B57D0]/40 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B57D0]"
              >
                {service.icon}
                <span className="text-[13px]">{service.label}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Popular services */}
      <section className="bg-[#F8FAFE]">
        <div
          className={`${pageWrap} grid items-center gap-4 pb-5 lg:grid-cols-[230px_1fr]`}
        >
          <div>
            <h2 className="font-display text-[29px] font-extrabold leading-8 text-[#0F172A]">
              Popular Services
            </h2>

            <p className="mt-2 text-sm font-semibold leading-5 text-[#1E293B]">
              Top services people
              <br />
              book near you
            </p>

            <Link
              to="/customer/workers"
              className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#0B57D0] px-4 py-2.5 text-base font-bold text-white shadow-md shadow-[#0B57D0]/25 transition hover:bg-[#0A49AE] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B2A5B]"
            >
              View All Services <ArrowRight size={18} />
            </Link>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {popularServices.map((service) => (
              <Link
                key={service.name}
                to="/customer/workers"
                className="group overflow-hidden rounded-xl border border-[#E4EBF6] bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B57D0]"
              >
                <div className="h-[82px] w-full overflow-hidden">
                  <ServiceImage src={service.image} icon={service.icon} />
                </div>

                <div className="flex items-center justify-between gap-2 p-2.5">
                  <div>
                    <p className="text-sm font-bold text-[#0F172A]">
                      {service.name}
                    </p>

                    <p className="mt-0.5 text-sm">
                      <span className="font-bold text-[#12805C]">
                        {service.price}
                      </span>{' '}
                      <span className="text-xs text-[#12805C]">onwards</span>
                    </p>
                  </div>

                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-[#C9D5E8] text-[#0F172A] transition group-hover:border-[#0B57D0] group-hover:text-[#0B57D0]">
                    <ArrowRight size={15} />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <HowItWorksStrip />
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
          .select('id, display_name, avatar_url, city, area, bio, created_at')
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
    <div className="space-y-6">
      <CustomerPageIntro
        eyebrow="Find workers"
        title="Search public worker profiles."
        text="Public profiles show only information workers have chosen to share."
      />

      <div className="flex items-center gap-3 rounded-2xl border border-[#EAF1FB] bg-white p-3 shadow-sm">
        <Search className="ml-2 shrink-0 text-[#0B57D0]" />

        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by name, city, area or bio"
          className="min-w-0 flex-1 bg-transparent px-2 py-3 text-sm text-[#0F172A] outline-none placeholder:text-[#7A8CA8] focus-visible:ring-2 focus-visible:ring-[#0B57D0]"
          aria-label="Search workers by name, city, area or bio"
        />
      </div>

      {loadError && (
        <div
          role="alert"
          className="rounded-xl border border-[#F8D0D0] bg-[#FDECEC] p-4 text-sm text-[#7F1D1D]"
        >
          {loadError}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {filteredWorkers.map((worker) => (
          <article
            className="flex h-full flex-col rounded-2xl border border-[#EAF1FB] bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-1 hover:border-[#BFD3F2] hover:shadow-lg sm:p-6"
            key={worker.id}
          >
            <div className="flex items-center gap-3">
              <WorkerAvatar worker={worker} />

              <div className="min-w-0">
                <h2 className="truncate font-bold text-[#0F172A]">
                  {worker.display_name || 'Worker'}
                </h2>

                <p className="text-sm text-[#385477]">
                  {[worker.city, worker.area].filter(Boolean).join(', ') ||
                    'Location not listed'}
                </p>
              </div>
            </div>

            <p className="mt-4 line-clamp-3 text-sm leading-6 text-[#385477]">
              {worker.bio || 'Worker profile available for service requests.'}
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              <span className="rounded-full bg-[#EAF1FB] px-3 py-1 text-xs font-medium text-[#0B57D0]">
                Skills not listed publicly
              </span>
            </div>

            <dl className="mt-4 grid gap-2 border-t border-[#EAF1FB] pt-4 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-[#385477]">Experience</dt>
                <dd className="text-right font-medium text-[#0F172A]">
                  Not specified
                </dd>
              </div>

              <div className="flex justify-between gap-3">
                <dt className="text-[#385477]">Expected wages</dt>
                <dd className="text-right font-medium text-[#0F172A]">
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
                className="inline-flex min-h-11 items-center justify-center gap-1 rounded-xl border border-[#0B2A5B] px-4 py-2 text-sm font-semibold text-[#0B2A5B] transition hover:bg-[#EAF1FB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B57D0]"
              >
                View Profile <ChevronRight size={15} />
              </Link>

              <Link
                to="/customer"
                className="inline-flex min-h-11 items-center justify-center gap-1 rounded-xl bg-[#0B57D0] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0A49AE] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B2A5B]"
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
              className="mx-auto mb-2 animate-spin text-[#0B57D0]"
            />
            Loading worker profiles...
          </div>
        )}
      </div>
    </div>
  );
}
