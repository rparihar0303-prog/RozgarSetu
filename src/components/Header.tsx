
import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';

import { useAuth } from '../lib/auth';
import logoImage from '../images/logo.png';

const links = [
  { label: 'Home', to: '/', end: true },
  { label: 'About Worker', to: '/workers', end: false },
  { label: 'Find Jobs', to: '/jobs', end: false },
  { label: 'Services', to: '/services', end: false },
  { label: 'About', to: '/about', end: false },
];

export function Header() {
  const { profile, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const close = () => setOpen(false);

  const handleSignOut = async () => {
    await signOut();
    close();
    navigate('/');
  };

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `relative whitespace-nowrap py-2 text-sm font-semibold transition-colors duration-200 hover:text-[#0b57d0] lg:text-base ${
      isActive
        ? 'text-[#0b57d0] after:absolute after:bottom-0 after:left-0 after:h-[3px] after:w-full after:rounded-full after:bg-[#0b57d0]'
        : 'text-slate-800'
    }`;

  return (
    <header className="sticky top-0 z-50 w-full border-b border-[#e3e9f4] bg-white">
      <div className="mx-auto flex min-h-[76px] w-full max-w-[1440px] items-center justify-between gap-4 px-5 sm:px-8 lg:min-h-[84px] lg:px-12">

        {/* Brand */}
        <Link
          to="/"
          onClick={close}
          aria-label="Rozgar Setu home"
          className="flex min-w-0 shrink-0 items-center gap-2.5 sm:gap-3 lg:gap-4 lg:border-r-2 lg:border-[#e3e9f4] lg:pr-7"
        >
          <img
            src={logoImage}
            alt="Rozgar Setu logo"
            className="h-11 w-11 shrink-0 rounded-xl object-contain sm:h-12 sm:w-12 lg:h-14 lg:w-14"
          />

          <span className="whitespace-nowrap text-lg font-bold tracking-wide sm:text-xl lg:text-2xl">
            <span className="text-[#0a2a6c]">ROZGAR</span><span className="text-[#0a46b8]"> SETU</span>
          </span>
        </Link>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          className="ml-auto rounded-lg p-2 text-[#0a2a6c] transition hover:bg-slate-100 lg:hidden"
        >
          {open ? <X size={26} /> : <Menu size={26} />}
        </button>

        {/* Navigation and authentication */}
        <div
          className={`${
            open
              ? 'absolute left-0 right-0 top-full flex flex-col gap-6 border-b border-[#e3e9f4] bg-white px-5 pb-6 pt-5 shadow-lg sm:px-8'
              : 'hidden'
          } lg:static lg:flex lg:flex-1 lg:flex-row lg:items-center lg:justify-between lg:gap-5 lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none`}
        >
          <nav
            aria-label="Main"
            className="flex flex-col gap-4 lg:ml-5 lg:flex-row lg:items-center lg:gap-6 xl:gap-8"
          >
            {links.map(({ label, to, end }) => (
              <NavLink
                key={label}
                to={to}
                end={end}
                onClick={close}
                className={linkClass}
              >
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="flex flex-wrap items-center gap-4 lg:shrink-0 lg:gap-6">
            {loading ? null : profile ? (
              <>
                <Link
                  to={`/${profile.role}`}
                  onClick={close}
                  className="text-base font-semibold text-[#0b57d0] transition hover:underline"
                >
                  Dashboard
                </Link>

                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="rounded-xl bg-[#0b57d0] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0a46b8] sm:text-base"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={close}
                  className="text-base font-semibold text-[#0b57d0] transition hover:underline sm:text-lg"
                >
                  Login
                </Link>

                <Link
                  to="/register"
                  onClick={close}
                  className="inline-flex items-center justify-center rounded-xl bg-[#0b57d0] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0a46b8] sm:text-base"
                >
                  Sign Up
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
