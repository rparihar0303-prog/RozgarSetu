import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import logoImage from '../images/logo.png';

const quickLinks = [
  { label: 'Home', to: '/' },
  { label: 'About Worker', to: '/workers' },
  { label: 'Find Jobs', to: '/jobs' },
  { label: 'About', to: '/about' },
];

// Same search terms as the Home page category cards.
const categories = [
  { label: 'Home Services', search: 'Home Services' },
  { label: 'Hotels & Restaurants', search: 'Hotels' },
  { label: 'Office & Commercial', search: 'Office' },
  { label: 'Agriculture & Farms', search: 'Agriculture' },
  { label: 'Construction & Warehouse', search: 'Construction' },
];

const linkClass = 'opacity-90 transition hover:underline hover:opacity-100';

export function Footer() {
  const { profile, loading } = useAuth();

  return (
    <footer className="rounded-t-[1.1rem] bg-[#eaf3ff] text-black/90">
      <div className="container-shell">
        <div className="grid gap-9 py-12 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1.2fr]">
          <div>
            <img
              src={logoImage}
              alt="Rozgar Setu logo"
              className="mb-3.5 h-16 w-auto rounded-xl"
            />
            <p className="max-w-xs text-sm opacity-90">
              Your bridge to better opportunities. We help workers find jobs
              and customers find trusted services.
            </p>
          </div>

          <div>
            <h4 className="mb-3.5 text-base font-semibold">Quick Links</h4>
            <ul className="space-y-2.5 text-sm">
              {quickLinks.map(({ label, to }) => (
                <li key={label}>
                  <Link to={to} className={linkClass}>
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="mb-3.5 text-base font-semibold">Work Categories</h4>
            <ul className="space-y-2.5 text-sm">
              {categories.map(({ label, search }) => (
                <li key={label}>
                  <Link
                    to={`/workers?search=${encodeURIComponent(search)}`}
                    className={linkClass}
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="mb-3.5 text-base font-semibold">Contact Us</h4>
            <ul className="space-y-2.5 text-sm">
              {/* Replace with your real contact details */}
              <li>
                <a href="mailto:support@rozgarsetu.com" className={linkClass}>
                  support@rozgarsetu.com
                </a>
              </li>
              <li>
                <a href="tel:+910000000000" className={linkClass}>
                  +91 00000 00000
                </a>
              </li>
              {loading ? null : profile ? (
                <li>
                  <Link to={`/${profile.role}`} className={linkClass}>
                    Dashboard
                  </Link>
                </li>
              ) : (
                <>
                  <li>
                    <Link to="/login" className={linkClass}>
                      Login
                    </Link>
                  </li>
                  <li>
                    <Link to="/register" className={linkClass}>
                      Sign Up
                    </Link>
                  </li>
                </>
              )}
            </ul>
          </div>
        </div>

        <div className="flex flex-wrap justify-between gap-x-6 gap-y-2 border-t border-white/25 py-4 text-[13px] opacity-90">
          <span>© {new Date().getFullYear()} Rozgar Setu. All rights reserved.</span>

          <nav aria-label="Legal" className="flex gap-5">
            <Link to="/privacy" className="hover:underline">
              Privacy Policy
            </Link>
            <Link to="/terms" className="hover:underline">
              Terms of Use
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}