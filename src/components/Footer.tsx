
import { Link } from 'react-router-dom';
import { Logo } from './Logo';

export function Footer() {
  return (
    <footer className="bg-navy py-12 text-white">
      <div className="container-shell grid gap-10 md:grid-cols-[1.5fr_1fr_1fr_1fr]">

        {/* Brand Information */}
        <div className="min-w-0">
          <Logo />

          <p className="mt-5 max-w-sm text-sm leading-7 text-slate-300">
            A trusted bridge between skills and opportunity, built for
            India’s workers, customers and businesses.
          </p>
        </div>

        {/* Discover Links */}
        <div>
          <p className="mb-4 font-bold">Discover</p>

          <div className="space-y-3 text-sm text-slate-300">
            <Link className="block hover:text-white" to="/workers">
              Find workers
            </Link>

            <Link className="block hover:text-white" to="/jobs">
              Find jobs
            </Link>

            <Link className="block hover:text-white" to="/how-it-works">
              How it works
            </Link>
          </div>
        </div>

        {/* Business Links */}
        <div>
          <p className="mb-4 font-bold">For businesses</p>

          <div className="space-y-3 text-sm text-slate-300">
            <Link
              className="block hover:text-white"
              to="/register?role=employer"
            >
              Post a job
            </Link>

            <Link
              className="block hover:text-white"
              to="/register?role=customer"
            >
              Book a worker
            </Link>

            <Link className="block hover:text-white" to="/about">
              About Rozgar Setu
            </Link>
          </div>
        </div>

        {/* Trust & Support */}
        <div>
          <p className="mb-4 font-bold">Trust &amp; support</p>

          <div className="space-y-3 text-sm text-slate-300">
            <span className="block">Transparent records</span>
            <span className="block">Secure accounts</span>
            <span className="block">Built for local work</span>
          </div>
        </div>
      </div>

      {/* Copyright */}
      <div className="container-shell mt-10 border-t border-white/10 pt-6 text-xs text-slate-400">
        © 2026 Rozgar Setu. One platform. More opportunities.
      </div>
    </footer>
  );
}
