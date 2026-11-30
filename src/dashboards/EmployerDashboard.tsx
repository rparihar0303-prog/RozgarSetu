import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  ClipboardList,
  Plus,
} from 'lucide-react';

import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import {
  ArrowIcon,
  Badge,
  Empty,
  Field,
  PageIntro,
  Section,
  Stat,
} from '../shared';

type CompanyForm = {
  company_name: string;
  business_category: string;
  description: string;
  city: string;
  address: string;
  website: string;
};

type JobForm = {
  title: string;
  description: string;
  city: string;
  wage_min: string;
  wage_max: string;
  employment_type: string;
  workers_required: string;
  urgent: boolean;
  status: 'draft' | 'published';
};

type EmployerJob = {
  id: string;
  title: string;
  city: string | null;
  status: string;
  urgent: boolean | null;
  created_at: string | null;
};

/**
 * Employer overview: quick hiring statistics and shortcuts.
 */
export function EmployerOverview() {
  const { user, profile } = useAuth();
  const [counts, setCounts] = useState({
    jobs: 0,
    applications: 0,
  });

  useEffect(() => {
    if (!supabase || !user) {
      setCounts({ jobs: 0, applications: 0 });
      return;
    }

    let cancelled = false;

    const client = supabase;

    if (!client) {
      setCounts({ jobs: 0, applications: 0 });
      return;
    }

    const loadCounts = async () => {
      const [jobsResult, applicationsResult] = await Promise.all([
        client
          .from('jobs')
          .select('id', { count: 'exact', head: true })
          .eq('employer_id', user.id),

        client
          .from('job_applications')
          .select('id, jobs!inner(employer_id)', {
            count: 'exact',
            head: true,
          })
          .eq('jobs.employer_id', user.id),
      ]);

      if (cancelled) return;

      setCounts({
        jobs: jobsResult.count ?? 0,
        applications: applicationsResult.count ?? 0,
      });

      if (jobsResult.error) {
        console.error('Unable to load employer job count:', jobsResult.error);
      }

      if (applicationsResult.error) {
        console.error(
          'Unable to load employer application count:',
          applicationsResult.error,
        );
      }
    };

    void loadCounts();

    return () => {
      cancelled = true;
    };
  }, [user]);

  return (
    <>
      <PageIntro
        eyebrow="Employer workspace"
        title={`Build your team, ${profile?.display_name || 'there'}.`}
        text="Post clear requirements, review applications and keep your workforce moving."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat
          label="Jobs posted"
          value={counts.jobs}
          icon={<BriefcaseBusiness />}
        />
        <Stat
          label="Applications"
          value={counts.applications}
          icon={<ClipboardList />}
          tone="blue"
        />
        <Stat
          label="Active bookings"
          value="—"
          icon={<CalendarDays />}
          tone="amber"
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Section
          title="Post a requirement"
          description="Describe the skill, location, schedule and wage clearly."
        >
          <a href="/employer/post-job" className="btn-primary">
            Post a job <Plus size={17} />
          </a>
        </Section>

        <Section
          title="Review your pipeline"
          description="Applications stay scoped to jobs owned by your company."
        >
          <a href="/employer/applications" className="btn-secondary">
            View applications <ArrowIcon />
          </a>
        </Section>
      </div>
    </>
  );
}

/**
 * Employer company profile form.
 */
export function EmployerCompany() {
  const { user } = useAuth();

  const [form, setForm] = useState<CompanyForm>({
    company_name: '',
    business_category: '',
    description: '',
    city: '',
    address: '',
    website: '',
  });

  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!supabase || !user) return;

    let cancelled = false;

    const client = supabase;

    if (!client) {
      return;
    }

    const loadCompany = async () => {
      const { data, error } = await client
        .from('employers')
        .select(
          'company_name, business_category, description, city, address, website',
        )
        .eq('owner_user_id', user.id)
        .maybeSingle();

      if (cancelled) return;

      if (error) {
        console.error('Unable to load company profile:', error);
        return;
      }

      if (data) {
        setForm(data as CompanyForm);
      }
    };

    void loadCompany();

    return () => {
      cancelled = true;
    };
  }, [user]);

  const saveCompany = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!supabase || !user) return;

    const client = supabase;

    const { error } = await client.from('employers').upsert({
      ...form,
      owner_user_id: user.id,
    });

    setMessage(
      error ? error.message : 'Company profile saved successfully.',
    );
  };

  return (
    <>
      <PageIntro
        eyebrow="Company profile"
        title="Help workers understand your workplace."
        text="A complete company profile gives applicants useful context before they apply."
      />

      <Section title="Company details">
        <form
          onSubmit={saveCompany}
          className="grid gap-5 md:grid-cols-2"
        >
          <Field
            label="Company name"
            value={form.company_name}
            required
            onChange={(value) =>
              setForm({ ...form, company_name: value })
            }
          />

          <Field
            label="Business category"
            value={form.business_category}
            placeholder="Hotel, construction, farm..."
            onChange={(value) =>
              setForm({ ...form, business_category: value })
            }
          />

          <Field
            label="City"
            value={form.city}
            onChange={(value) => setForm({ ...form, city: value })}
          />

          <Field
            label="Website"
            value={form.website}
            onChange={(value) => setForm({ ...form, website: value })}
          />

          <Field
            label="Address"
            value={form.address}
            onChange={(value) => setForm({ ...form, address: value })}
          />

          <label className="block text-sm font-bold text-navy md:col-span-2">
            Description
            <textarea
              value={form.description}
              onChange={(event) =>
                setForm({ ...form, description: event.target.value })
              }
              rows={4}
              className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-blue"
            />
          </label>

          {message && (
            <p className="text-sm text-teal md:col-span-2">{message}</p>
          )}

          <button type="submit" className="btn-primary md:w-fit">
            Save company profile
          </button>
        </form>
      </Section>
    </>
  );
}

/**
 * Form for creating a job post or saving it as a draft.
 */
export function EmployerPostJob() {
  const { user } = useAuth();

  const [form, setForm] = useState<JobForm>({
    title: '',
    description: '',
    city: '',
    wage_min: '',
    wage_max: '',
    employment_type: 'full_time',
    workers_required: '1',
    urgent: false,
    status: 'draft',
  });

  const [message, setMessage] = useState('');

  const updateField = <K extends keyof JobForm>(
    key: K,
    value: JobForm[K],
  ) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const saveJob = async (
    event: FormEvent<HTMLFormElement>,
    status: JobForm['status'],
  ) => {
    event.preventDefault();

    if (!supabase || !user) return;

    const client = supabase;

    const { error } = await client.from('jobs').insert({
      title: form.title,
      description: form.description,
      city: form.city,
      wage_min: Number(form.wage_min),
      wage_max: form.wage_max ? Number(form.wage_max) : null,
      employment_type: form.employment_type,
      workers_required: Number(form.workers_required),
      urgent: form.urgent,
      status,
      employer_id: user.id,
    });

    if (error) {
      setMessage(error.message);
      return;
    }

    setMessage(
      status === 'published' ? 'Job published successfully.' : 'Draft saved successfully.',
    );

    setForm({
      title: '',
      description: '',
      city: '',
      wage_min: '',
      wage_max: '',
      employment_type: 'full_time',
      workers_required: '1',
      urgent: false,
      status: 'draft',
    });
  };

  return (
    <>
      <PageIntro
        eyebrow="Post a job"
        title="Write a requirement people can act on."
        text="Clear job details help workers decide whether an opportunity is right for them."
      />

      <Section title="Job details">
        <form className="grid gap-5 md:grid-cols-2">
          <Field
            label="Job title"
            value={form.title}
            required
            placeholder="Electrician for commercial site"
            onChange={(value) => updateField('title', value)}
          />

          <Field
            label="City"
            value={form.city}
            required
            onChange={(value) => updateField('city', value)}
          />

          <Field
            label="Minimum wage"
            type="number"
            value={form.wage_min}
            required
            onChange={(value) => updateField('wage_min', value)}
          />

          <Field
            label="Maximum wage"
            type="number"
            value={form.wage_max}
            onChange={(value) => updateField('wage_max', value)}
          />

          <Field
            label="Workers required"
            type="number"
            value={form.workers_required}
            required
            onChange={(value) => updateField('workers_required', value)}
          />

          <label className="block text-sm font-bold text-navy">
            Employment type
            <select
              value={form.employment_type}
              onChange={(event) =>
                updateField('employment_type', event.target.value)
              }
              className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-normal outline-none focus:border-blue"
            >
              <option value="full_time">Full time</option>
              <option value="part_time">Part time</option>
              <option value="contract">Contract</option>
              <option value="temporary">Temporary</option>
              <option value="daily_wage">Daily wage</option>
            </select>
          </label>

          <label className="flex items-center gap-3 text-sm font-bold text-navy md:col-span-2">
            <input
              type="checkbox"
              checked={form.urgent}
              onChange={(event) => updateField('urgent', event.target.checked)}
              className="h-4 w-4 accent-teal"
            />
            Mark as urgent requirement
          </label>

          <label className="block text-sm font-bold text-navy md:col-span-2">
            Description
            <textarea
              required
              value={form.description}
              onChange={(event) =>
                updateField('description', event.target.value)
              }
              rows={6}
              className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-blue"
              placeholder="Explain duties, timing and requirements..."
            />
          </label>

          {message && (
            <p className="text-sm text-teal md:col-span-2">{message}</p>
          )}

          <div className="flex flex-wrap gap-3 md:col-span-2">
            <button
              type="button"
              onClick={(event) => {
                const formElement = event.currentTarget.form;
                if (formElement && !formElement.reportValidity()) return;
                void saveJob(
                  {
                    preventDefault: () => {},
                  } as FormEvent<HTMLFormElement>,
                  'draft',
                );
              }}
              className="btn-secondary"
            >
              Save draft
            </button>

            <button
              type="button"
              onClick={(event) => {
                const formElement = event.currentTarget.form;
                if (formElement && !formElement.reportValidity()) return;
                void saveJob(
                  {
                    preventDefault: () => {},
                  } as FormEvent<HTMLFormElement>,
                  'published',
                );
              }}
              className="btn-primary"
            >
              Publish job <ArrowIcon />
            </button>
          </div>
        </form>
      </Section>
    </>
  );
}

/**
 * Lists and updates the employer's own job posts.
 */
export function EmployerJobs() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState<EmployerJob[]>([]);
  const [loading, setLoading] = useState(true);

  const loadJobs = async () => {
    if (!supabase || !user) {
      setJobs([]);
      setLoading(false);
      return;
    }

    const client = supabase;

    const { data, error } = await client
      .from('jobs')
      .select('id, title, city, status, urgent, created_at')
      .eq('employer_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Unable to load employer jobs:', error);
      setJobs([]);
    } else {
      setJobs((data ?? []) as EmployerJob[]);
    }

    setLoading(false);
  };

  useEffect(() => {
    void loadJobs();
    // loadJobs is scoped to the current authenticated user.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const updateJobStatus = async (
    jobId: string,
    status: 'paused' | 'published',
  ) => {
    if (!supabase) return;

    const client = supabase;

    const { error } = await client
      .from('jobs')
      .update({
        status,
        updated_at: new Date().toISOString(),
      })
      .eq('id', jobId);

    if (error) {
      console.error('Unable to update job status:', error);
      return;
    }

    await loadJobs();
  };

  return (
    <>
      <PageIntro
        eyebrow="Manage jobs"
        title="Keep your hiring pipeline current."
        text="Draft, publish, pause or close only the jobs owned by your company."
      />

      <Section
        title="Your job posts"
        action={
          <a href="/employer/post-job" className="btn-primary">
            <Plus size={17} /> Post job
          </a>
        }
      >
        {loading ? (
          <p className="py-6 text-sm text-muted">Loading job posts...</p>
        ) : jobs.length > 0 ? (
          <div className="space-y-3">
            {jobs.map((job) => (
              <div
                key={job.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-100 p-4"
              >
                <div>
                  <p className="font-bold text-navy">{job.title}</p>
                  <p className="mt-1 text-sm text-muted">
                    {job.city || 'Location not specified'} ·{' '}
                    {job.created_at
                      ? new Date(job.created_at).toLocaleDateString('en-IN')
                      : 'Date unavailable'}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <Badge tone={job.status === 'published' ? 'teal' : 'amber'}>
                    {job.status}
                  </Badge>

                  {job.status === 'published' ? (
                    <button
                      type="button"
                      onClick={() => void updateJobStatus(job.id, 'paused')}
                      className="text-sm font-bold text-navy"
                    >
                      Pause
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void updateJobStatus(job.id, 'published')}
                      className="text-sm font-bold text-teal"
                    >
                      Publish
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <Empty
            title="No job posts yet"
            text="Create your first requirement to start receiving applications."
          />
        )}
      </Section>
    </>
  );
}
