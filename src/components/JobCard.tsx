
import { Link } from 'react-router-dom';
import { BriefcaseBusiness } from 'lucide-react';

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

interface JobCardProps {
  job: Job;
}

export function JobCard({ job }: JobCardProps) {
  return (
    <Link
      to={`/jobs/${job.id}`}
      className="card group min-w-0 p-6 transition hover:-translate-y-1 hover:shadow-xl"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="grid h-11 w-11 place-items-center rounded-xl bg-mist text-blue">
          <BriefcaseBusiness size={20} />
        </div>

        {job.urgent && (
          <span className="rounded-full bg-amber/15 px-2.5 py-1 text-xs font-bold text-amber">
            Urgent
          </span>
        )}
      </div>

      <h3 className="mt-6 break-words font-display text-lg font-bold text-navy group-hover:text-teal">
        {job.title}
      </h3>

      <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted">
        {job.description}
      </p>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs font-semibold text-muted">
        <span className="min-w-0 break-words">
          {job.city} · {job.employment_type.replace('_', ' ')}
        </span>

        <span className="text-navy">
          {formatMoney(job.wage_min)}
        </span>
      </div>
    </Link>
  );
}
