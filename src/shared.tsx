import type { ReactNode } from 'react';
import { ChevronRight, ClipboardList } from 'lucide-react';

/**
 * Format a numeric amount as Indian Rupees.
 */
export const money = (value: number | null | undefined): string => {
  if (value == null) {
    return '₹0';
  }

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value);
};

type BadgeTone = 'slate' | 'teal' | 'amber' | 'red';

type BadgeProps = {
  children: ReactNode;
  tone?: BadgeTone;
};

/**
 * Small status label used across dashboard sections.
 */
export function Badge({ children, tone = 'slate' }: BadgeProps) {
  const styles: Record<BadgeTone, string> = {
    slate: 'bg-slate-100 text-slate-600',
    teal: 'bg-teal/10 text-teal',
    amber: 'bg-amber/15 text-amber',
    red: 'bg-red-50 text-red-600',
  };

  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs font-bold capitalize ${styles[tone]}`}
    >
      {children}
    </span>
  );
}

type StatTone = 'teal' | 'blue' | 'amber' | 'red';

type StatProps = {
  label: string;
  value: string | number;
  icon: ReactNode;
  tone?: StatTone;
};

/**
 * Dashboard metric card.
 */
export function Stat({
  label,
  value,
  icon,
  tone = 'teal',
}: StatProps) {
  const colors: Record<StatTone, string> = {
    teal: 'bg-teal/10 text-teal',
    blue: 'bg-blue/10 text-blue',
    amber: 'bg-amber/15 text-amber',
    red: 'bg-red-50 text-red-500',
  };

  return (
    <div className="card p-5">
      <div className="flex items-start justify-between">
        <span
          className={`grid h-10 w-10 place-items-center rounded-xl ${colors[tone]}`}
        >
          {icon}
        </span>
      </div>

      <p className="mt-5 font-display text-2xl font-extrabold text-navy">
        {value}
      </p>
      <p className="mt-1 text-sm text-muted">{label}</p>
    </div>
  );
}

type SectionProps = {
  title: string;
  description?: string;
  children: ReactNode;
  action?: ReactNode;
};

/**
 * Reusable card section with an optional action in the header.
 */
export function Section({
  title,
  description,
  children,
  action,
}: SectionProps) {
  return (
    <section className="card p-6 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-extrabold text-navy">
            {title}
          </h2>

          {description && (
            <p className="mt-2 text-sm text-muted">{description}</p>
          )}
        </div>

        {action}
      </div>

      <div className="mt-6">{children}</div>
    </section>
  );
}

type EmptyProps = {
  title: string;
  text: string;
};

/**
 * Empty state displayed when a list has no records.
 */
export function Empty({ title, text }: EmptyProps) {
  return (
    <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center">
      <ClipboardList className="mx-auto text-slate-300" />
      <p className="mt-3 font-bold text-navy">{title}</p>
      <p className="mt-1 text-sm text-muted">{text}</p>
    </div>
  );
}

type FieldProps = {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
  placeholder?: string;
};

/**
 * Reusable labeled form input.
 */
export function Field({
  label,
  value,
  onChange,
  type = 'text',
  required = false,
  placeholder,
}: FieldProps) {
  return (
    <label className="block text-sm font-bold text-navy">
      {label}

      <input
        required={required}
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-normal outline-none transition focus:border-blue focus:ring-2 focus:ring-blue/10"
      />
    </label>
  );
}

type PageIntroProps = {
  eyebrow: string;
  title: string;
  text: string;
};

/**
 * Page heading used by dashboard screens.
 */
export function PageIntro({ eyebrow, title, text }: PageIntroProps) {
  return (
    <div className="mb-8">
      <p className="text-sm font-bold uppercase tracking-[.14em] text-teal">
        {eyebrow}
      </p>

      <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-navy sm:text-4xl">
        {title}
      </h1>

      <p className="mt-3 max-w-2xl text-base leading-7 text-muted">{text}</p>
    </div>
  );
}

/**
 * Consistent arrow icon for dashboard links.
 */
export function ArrowIcon() {
  return <ChevronRight size={17} />;
}
