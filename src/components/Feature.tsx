
import type { ReactNode } from 'react';

interface FeatureProps {
  icon: ReactNode;
  title: string;
  text: string;
}

export function Feature({ icon, title, text }: FeatureProps) {
  return (
    <div className="min-w-0 rounded-2xl border border-slate-200 p-6">
      <div className="grid h-11 w-11 place-items-center rounded-xl bg-teal/10 text-teal">
        {icon}
      </div>

      <h3 className="mt-6 font-display text-lg font-bold text-navy">
        {title}
      </h3>

      <p className="mt-3 text-sm leading-6 text-muted">
        {text}
      </p>
    </div>
  );
}
