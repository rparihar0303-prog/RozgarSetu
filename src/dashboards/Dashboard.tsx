import { useEffect, useRef, useState } from 'react';
import {
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import logoImage from '../images/logo.png';
import {
  AlertCircle,
  BarChart3,
  Bell,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  FileCheck2,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Star,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import type { ReactNode } from 'react';

import { useAuth } from '../lib/auth';
import type { AppRole } from '../lib/auth';

import {
  WorkerOverview,
  WorkerProfileSection,
  WorkerSkills,
  WorkerAvailability,
  WorkerJobs,
  SimpleUserList,
} from './WorkerDashboard';

import {
  CustomerOverview,
  CustomerWorkers,
} from './CustomerDashboard';
import { CustomerServices } from '../pages/CustomerServices';
import { CustomerBooking } from '../pages/CustomerBooking';
import { CustomerBookingConfirmed } from './CustomerBookingConfirmed';
import { CustomerOtpVerification } from './CustomerOtpVerification';
import { CustomerPayment } from './CustomerPayment';
import { CustomerServiceCompleted } from './CustomerServiceCompleted';
import ServicesPage from '../pages/ServicesPage';

import {
  EmployerOverview,
  EmployerCompany,
  EmployerPostJob,
  EmployerJobs,
} from './EmployerDashboard';

import { AdminOverview, AdminList } from './AdminDashboard';
import { Empty } from '../shared';

const roleLabels: Record<AppRole, string> = {
  worker: 'Worker',
  customer: 'Customer',
  employer: 'Employer',
  admin: 'Administrator',
};

type NavigationItem = {
  label: string;
  key: string;
  icon: ReactNode;
};

const navByRole: Record<AppRole, NavigationItem[]> = {
  worker: [
    { label: 'Overview', key: 'overview', icon: <LayoutDashboard size={19} /> },
    { label: 'My Profile', key: 'profile', icon: <UserRound size={19} /> },
    { label: 'My Skills', key: 'skills', icon: <ShieldCheck size={19} /> },
    { label: 'Availability', key: 'availability', icon: <CalendarDays size={19} /> },
    { label: 'Browse Jobs', key: 'jobs', icon: <BriefcaseBusiness size={19} /> },
    { label: 'Applications', key: 'applications', icon: <ClipboardList size={19} /> },
    { label: 'Bookings', key: 'bookings', icon: <CalendarDays size={19} /> },
    { label: 'Earnings', key: 'earnings', icon: <BarChart3 size={19} /> },
    { label: 'Settings', key: 'settings', icon: <Settings size={19} /> },
  ],

  customer: [
    { label: 'Overview', key: 'overview', icon: <LayoutDashboard size={19} /> },
    { label: 'Services', key: 'services', icon: <BriefcaseBusiness size={19} /> },
    { label: 'Find Workers', key: 'workers', icon: <Users size={19} /> },
    { label: 'My Bookings', key: 'bookings', icon: <CalendarDays size={19} /> },
    { label: 'Saved Workers', key: 'saved', icon: <Star size={19} /> },
    { label: 'Complaints', key: 'complaints', icon: <AlertCircle size={19} /> },
    { label: 'Notifications', key: 'notifications', icon: <Bell size={19} /> },
    { label: 'Settings', key: 'settings', icon: <Settings size={19} /> },
  ],

  employer: [
    { label: 'Overview', key: 'overview', icon: <LayoutDashboard size={19} /> },
    { label: 'Company Profile', key: 'company', icon: <Building2 size={19} /> },
    { label: 'Post a Job', key: 'post-job', icon: <BriefcaseBusiness size={19} /> },
    { label: 'Manage Jobs', key: 'jobs', icon: <BriefcaseBusiness size={19} /> },
    { label: 'Applications', key: 'applications', icon: <ClipboardList size={19} /> },
    { label: 'Find Workers', key: 'workers', icon: <Users size={19} /> },
    { label: 'Bookings', key: 'bookings', icon: <CalendarDays size={19} /> },
    { label: 'Complaints', key: 'complaints', icon: <AlertCircle size={19} /> },
    { label: 'Settings', key: 'settings', icon: <Settings size={19} /> },
  ],

  admin: [
    { label: 'Overview', key: 'overview', icon: <LayoutDashboard size={19} /> },
    { label: 'Users', key: 'users', icon: <Users size={19} /> },
    { label: 'Jobs', key: 'jobs', icon: <BriefcaseBusiness size={19} /> },
    { label: 'Bookings', key: 'bookings', icon: <CalendarDays size={19} /> },
    { label: 'Complaints', key: 'complaints', icon: <AlertCircle size={19} /> },
    { label: 'Certificates', key: 'certificates', icon: <FileCheck2 size={19} /> },
    { label: 'Skill Categories', key: 'categories', icon: <ShieldCheck size={19} /> },
    { label: 'Audit Logs', key: 'audit', icon: <ClipboardList size={19} /> },
    { label: 'Settings', key: 'settings', icon: <Settings size={19} /> },
  ],
};

/* ------------------------------------------------------------------ */
/* Logos                                                               */
/* ------------------------------------------------------------------ */

function Logo() {
  return (
    <a href="/" className="flex items-center gap-3">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#ff6800] text-white">
        <span className="font-display text-xl font-extrabold">R</span>
      </span>

      <span className="font-display text-lg font-extrabold text-white">
        Rozgar <span className="text-[#ff8a36]">Setu</span>
      </span>
    </a>
  );
}

/**
 * Customer logo. Put your logo file at /public/rozgarsetu-logo.png.
 * If the file is missing, a built-in RS badge is shown instead.
 */
function CustomerLogo({ light = false }: { light?: boolean }) {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <a href="/" className="flex items-center gap-3" aria-label="Rozgar Setu home">
      {/* {!imageFailed ? (
        <img
          // src="/rozgarsetu-logo.png"
          alt="Rozgar Setu"
          onError={() => setImageFailed(true)}
          className="h-[62px] w-[62px] rounded-2xl object-contain"
        />
      ) : (
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#0B2A5B] text-sm font-extrabold tracking-tight text-white">
          RS
        </span>
      )} */}

      <img
        src={logoImage}
        alt="Rozgar Setu logo"
        className="h-11 w-11 shrink-0 rounded-xl object-contain sm:h-12 sm:w-12 lg:h-14 lg:w-14"
      />

      <span className="whitespace-nowrap text-lg font-bold tracking-wide sm:text-xl lg:text-2xl">
        <span className="text-[#0a2a6c]">ROZGAR</span><span className="text-[#0a46b8]"> SETU</span>
      </span>
    </a>
  );
}

/* ------------------------------------------------------------------ */
/* Dashboard content router                                            */
/* ------------------------------------------------------------------ */

function DashboardContent({
  role,
  section,
}: {
  role: AppRole;
  section: string;
}) {
  // `?q=` present  -> worker search results (CustomerServices)
  // `?q=` absent   -> services catalogue (ServicesPage)
  const [searchParams] = useSearchParams();

  if (role === 'worker') {
    switch (section) {
      case 'overview':
        return <WorkerOverview />;
      case 'profile':
        return <WorkerProfileSection />;
      case 'skills':
        return <WorkerSkills />;
      case 'availability':
        return <WorkerAvailability />;
      case 'jobs':
      case 'applications':
        return <WorkerJobs section={section} />;
      case 'bookings':
        return <SimpleUserList kind="bookings" />;
      case 'earnings':
        return <SimpleUserList kind="earnings" />;
      default:
        return (
          <Empty
            title="Section unavailable"
            text="Choose another workspace section."
          />
        );
    }
  }

  if (role === 'customer') {
    switch (section) {
      case 'overview':
        return <CustomerOverview />;
      case 'services':
        return searchParams.has('q') ? (
          <CustomerServices />
        ) : (
          <ServicesPage embedded />
        );
      case 'book':
        return <CustomerBooking />;
      case 'booking-confirmed':
        return <CustomerBookingConfirmed />;
      case 'verify-otp':
        return <CustomerOtpVerification />;
      case 'payment':
        return <CustomerPayment />;
      case 'service-completed':
        return <CustomerServiceCompleted />;
      case 'workers':
        return <CustomerWorkers />;
      case 'bookings':
        return <SimpleUserList kind="bookings" />;
      case 'complaints':
        return <SimpleUserList kind="complaints" />;
      case 'notifications':
        return <SimpleUserList kind="notifications" />;
      default:
        return (
          <Empty
            title="Section unavailable"
            text="Choose another workspace section."
          />
        );
    }
  }

  if (role === 'employer') {
    switch (section) {
      case 'overview':
        return <EmployerOverview />;
      case 'company':
        return <EmployerCompany />;
      case 'post-job':
        return <EmployerPostJob />;
      case 'jobs':
        return <EmployerJobs />;
      case 'applications':
        return <AdminList kind="jobs" />;
      case 'bookings':
        return <SimpleUserList kind="bookings" />;
      case 'complaints':
        return <SimpleUserList kind="complaints" />;
      default:
        return (
          <Empty
            title="Section unavailable"
            text="Choose another workspace section."
          />
        );
    }
  }

  if (role === 'admin') {
    if (section === 'overview') return <AdminOverview />;
    return <AdminList kind={section} />;
  }

  return (
    <Empty
      title="Section unavailable"
      text="Choose another workspace section."
    />
  );
}

/* ------------------------------------------------------------------ */
/* Customer shell: top navbar + footer (new UI)                        */
/* ------------------------------------------------------------------ */

type AppProfile = NonNullable<ReturnType<typeof useAuth>['profile']>;

function scrollToId(id: string) {
  document
    .getElementById(id)
    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function CustomerShell({
  profile,
  section,
  onNavigate,
  onSignOut,
}: {
  profile: AppProfile;
  section: string;
  onNavigate: (key: string) => void;
  onSignOut: () => void;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const [searchParams] = useSearchParams();
  // The worker search results page runs full width (no padded wrapper).
  const showingSearch =
    (section === 'services' && searchParams.has('q')) ||
    section === 'book' ||
    section === 'booking-confirmed' ||
    section === 'verify-otp' ||
    section === 'payment' ||
    section === 'service-completed';

  const displayName = profile.display_name?.trim() || 'Customer';
  const firstInitial = displayName.charAt(0).toUpperCase() || 'C';
  const avatarUrl = (profile as { avatar_url?: string | null }).avatar_url;

  // Close the profile dropdown when clicking outside it.
  useEffect(() => {
    if (!menuOpen) return;

    const handleClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [menuOpen]);

  const goToAnchor = (id: string) => {
    setMobileOpen(false);
    setMenuOpen(false);

    if (section !== 'overview') {
      onNavigate('overview');
      window.setTimeout(() => scrollToId(id), 200);
      return;
    }

    scrollToId(id);
  };

  const goHome = () => {
    setMobileOpen(false);
    setMenuOpen(false);

    if (section === 'overview') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      onNavigate('overview');
    }
  };

  const goToServices = () => {
    setMobileOpen(false);
    setMenuOpen(false);
    onNavigate('services');
  };

  const goSection = (key: string) => {
    setMobileOpen(false);
    setMenuOpen(false);
    onNavigate(key);
  };

  const topLinks: { label: string; onClick: () => void; active?: boolean }[] = [
    { label: 'Home', onClick: goHome, active: section === 'overview' },
    {
      label: 'Services',
      onClick: goToServices,
      active:
        section === 'services' ||
        section === 'book' ||
        section === 'booking-confirmed' ||
        section === 'verify-otp' ||
        section === 'payment' ||
        section === 'service-completed',
    },
    { label: 'How It Works', onClick: () => goAnchorSafe('how-it-works') },
    { label: 'About', onClick: () => goAnchorSafe('about') },
    { label: 'Help', onClick: () => goAnchorSafe('help') },
  ];

  function goAnchorSafe(id: string) {
    goToAnchor(id);
  }

  const menuItems = navByRole.customer.filter((item) => item.key !== 'overview');

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F7FC]">
      {/* Top navbar */}
      <header className="sticky top-0 z-40 bg-white shadow-[0_4px_18px_rgba(15,40,90,0.12)]">
        <div className="mx-auto flex h-[78px] max-w-[1500px] items-center justify-between gap-4 px-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-4 lg:gap-6">
            <CustomerLogo />

            <span className="hidden h-12 w-px bg-[#E2EAF6] lg:block" />

            <nav className="hidden items-center gap-8 lg:flex" aria-label="Main">
              {topLinks.map((link) => (
                <button
                  key={link.label}
                  type="button"
                  onClick={link.onClick}
                  className={`relative py-6 text-[17px] font-bold transition-colors ${link.active
                      ? 'text-[#0B57D0]'
                      : 'text-[#0F172A] hover:text-[#0B57D0]'
                    }`}
                >
                  {link.label}
                  {link.active && (
                    <span className="absolute inset-x-0 bottom-3 h-[3px] rounded-full bg-[#0B57D0]" />
                  )}
                </button>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-3 sm:gap-5">
            {/* Notifications */}
            <button
              type="button"
              onClick={() => goSection('notifications')}
              aria-label="Notifications"
              className="relative grid h-10 w-10 place-items-center rounded-full text-[#0F172A] transition hover:bg-[#EAF1FB]"
            >
              <Bell size={22} />
              <span className="absolute right-2.5 top-2 h-2 w-2 rounded-full bg-red-500" />
            </button>

            <span className="hidden h-12 w-px bg-[#E2EAF6] sm:block" />

            {/* Profile menu */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                className="flex items-center gap-3 rounded-full py-1 pl-1 pr-2 transition hover:bg-[#F4F7FC]"
              >
                <span className="grid h-[50px] w-[50px] shrink-0 place-items-center overflow-hidden rounded-full bg-[#EAF1FB] text-lg font-extrabold text-[#0B57D0]">
                  {avatarUrl && !avatarFailed ? (
                    <img
                      src={avatarUrl}
                      alt=""
                      onError={() => setAvatarFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    firstInitial
                  )}
                </span>

                <span className="hidden max-w-[160px] truncate text-[17px] font-bold text-[#0F172A] sm:block">
                  Hi, {displayName}
                </span>

                <ChevronDown
                  size={16}
                  className={`hidden text-[#385477] transition sm:block ${menuOpen ? 'rotate-180' : ''
                    }`}
                />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-64 overflow-hidden rounded-2xl border border-[#EAF1FB] bg-white p-2 shadow-xl"
                >
                  <div className="border-b border-[#EAF1FB] px-3 pb-3 pt-2">
                    <p className="truncate font-bold text-[#0F172A]">
                      {displayName}
                    </p>
                    <p className="text-xs text-[#385477]">
                      {roleLabels.customer} account
                    </p>
                  </div>

                  <div className="py-2">
                    {menuItems.map((item) => {
                      const active = section === item.key;

                      return (
                        <button
                          key={item.key}
                          type="button"
                          role="menuitem"
                          onClick={() => goSection(item.key)}
                          className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition ${active
                              ? 'bg-[#EAF1FB] text-[#0B57D0]'
                              : 'text-[#0F172A] hover:bg-[#F4F7FC]'
                            }`}
                        >
                          {item.icon}
                          {item.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="border-t border-[#EAF1FB] pt-2">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onSignOut();
                      }}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-red-600 transition hover:bg-red-50"
                    >
                      <LogOut size={19} />
                      Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMobileOpen((open) => !open)}
              aria-label={mobileOpen ? 'Close navigation' : 'Open navigation'}
              aria-expanded={mobileOpen}
              className="rounded-lg p-2 text-[#0F172A] hover:bg-[#F4F7FC] lg:hidden"
            >
              {mobileOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>

        {/* Mobile navigation panel */}
        {mobileOpen && (
          <nav
            className="border-t border-[#EAF1FB] bg-white px-4 py-3 lg:hidden"
            aria-label="Mobile"
          >
            {topLinks.map((link) => (
              <button
                key={link.label}
                type="button"
                onClick={link.onClick}
                className={`block w-full rounded-xl px-3 py-3 text-left text-base font-bold ${link.active
                    ? 'bg-[#EAF1FB] text-[#0B57D0]'
                    : 'text-[#0F172A] hover:bg-[#F4F7FC]'
                  }`}
              >
                {link.label}
              </button>
            ))}
          </nav>
        )}
      </header>

      {/* Page content */}
      <main className="flex-1">
        {section === 'overview' || showingSearch ? (
          <DashboardContent role="customer" section={section} />
        ) : (
          <div className="mx-auto w-full max-w-[1500px] px-4 py-7 sm:px-8 sm:py-9">
            <DashboardContent role="customer" section={section} />
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-[#d9e5f5] text-black/90">
        <div className="mx-auto grid max-w-[1366px] gap-10 px-5 py-12 sm:px-9 md:grid-cols-[1.3fr_1fr_1fr]">
          <div id="about" className="scroll-mt-24">
            <CustomerLogo light />
            <p className="mt-4 max-w-md text-sm leading-6 text-black/80">
              Rozgar Setu connects customers with skilled and unskilled workers
              for home services, repairs, cleaning and more, through local
              cooperatives. One platform. More opportunities.
            </p>
          </div>

          <div>
            <h3 className="text-base font-bold">Quick links</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-black/80">
              <li>
                <button type="button" onClick={goHome} className="hover:text-[#0B57D0]">
                  Home
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={goToServices}
                  className="hover:text-[#0B57D0]"
                >
                  Services
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => goAnchorSafe('how-it-works')}
                  className="hover:text-[#0B57D0]"
                >
                  How it works
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => goSection('workers')}
                  className="hover:text-[#0B57D0]"
                >
                  Find workers
                </button>
              </li>
            </ul>
          </div>

          <div id="help" className="scroll-mt-24">
            <h3 className="text-base font-bold">Help</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-black/80">
              <li>
                <button
                  type="button"
                  onClick={() => goSection('bookings')}
                  className="hover:text-[#0B57D0]"
                >
                  Track my bookings
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => goSection('complaints')}
                  className="hover:text-[#0B57D0]"
                >
                  Raise a complaint
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => goSection('settings')}
                  className="hover:text-[#0B57D0]"
                >
                  Account settings
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10 px-5 py-4 text-center text-xs text-black/70 sm:px-9">
          © {new Date().getFullYear()} Rozgar Setu. All rights reserved.
        </div>
      </footer>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Dashboard                                                           */
/* ------------------------------------------------------------------ */

export function Dashboard() {
  const { profile, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#f3f6fb] text-slate-500">
        Loading your workspace…
      </div>
    );
  }

  if (!profile) {
    return <Navigate to="/login" replace />;
  }

  const role = profile.role;
  const prefix = `/${role}`;

  const currentSection =
    location.pathname.replace(prefix, '').replace(/^\//, '') || 'overview';

  // `book`, `booking-confirmed`, `verify-otp`, `payment` and `service-completed` are hidden customer pages: they are not
  // in the nav menu, but they must still be valid sections.
  const section =
    navByRole[role].some((item) => item.key === currentSection) ||
    (role === 'customer' &&
      [
        'book',
        'booking-confirmed',
        'verify-otp',
        'payment',
        'service-completed',
      ].includes(currentSection))
      ? currentSection
      : 'overview';

  const goToSection = (key: string) => {
    navigate(`${prefix}/${key === 'overview' ? '' : key}`);
    setMobileOpen(false);
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  // Customers get the new top-navbar dashboard.
  if (role === 'customer') {
    return (
      <CustomerShell
        profile={profile}
        section={section}
        onNavigate={goToSection}
        onSignOut={() => void handleSignOut()}
      />
    );
  }

  const firstInitial = profile.display_name?.trim()?.charAt(0).toUpperCase() || 'R';

  return (
    <div className="min-h-screen bg-[#f3f6fb]">
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation overlay"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[255px] flex-col bg-[#062348] px-5 py-5 transition-transform duration-300 ${mobileOpen ? 'translate-x-0' : '-translate-x-full'
          } lg:translate-x-0`}
      >
        <div className="flex items-center justify-between">
          <Logo />

          <button
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-2 text-white/70 hover:bg-white/10 lg:hidden"
            aria-label="Close navigation"
          >
            <X size={20} />
          </button>
        </div>

        {/* User details */}
        <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.07] p-4">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white text-lg font-extrabold text-[#ff6800]">
              {firstInitial}
            </div>

            <div className="min-w-0">
              <p className="truncate font-bold text-white">
                {profile.display_name}
              </p>
              <p className="mt-1 text-sm text-slate-300">
                {roleLabels[role]}
              </p>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav
          className={`mt-7 flex-1 space-y-1 overflow-y-auto ${role === 'worker' ? 'scrollbar-hidden' : ''
            }`}
        >
          {navByRole[role].map((item) => {
            const active = section === item.key;

            return (
              <button
                key={item.key}
                onClick={() => goToSection(item.key)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold transition-all duration-200 ${active
                    ? 'bg-[#ff6800] text-white shadow-lg shadow-orange-950/20'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                  }`}
              >
                {item.icon}
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Sign out */}
        <div className="mt-5 border-t border-white/15 pt-4">
          <button
            onClick={() => void handleSignOut()}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold text-white/80 transition hover:bg-white/10 hover:text-[#ff8a36]"
          >
            <LogOut size={19} />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="min-h-screen lg:pl-[255px]">
        {/* Top navbar */}
        <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-7">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-[#062348] hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu size={23} />
            </button>

            <div>
              <p className="text-sm text-blue-600">
                {roleLabels[role]} workspace
              </p>
              <p className="font-display text-sm font-bold text-[#062348] sm:text-base">
                One platform. More opportunities.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-5">
            <a
              href="/"
              className="hidden text-sm font-bold text-[#062348] hover:text-[#ff6800] sm:block"
            >
              View public site ↗
            </a>

            {/* Initials only - no profile image */}
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-orange-50 font-bold text-[#ff6800]">
              {firstInitial}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1500px] px-4 py-7 sm:px-7 sm:py-9">
          <DashboardContent role={role} section={section} />
        </main>
      </div>
    </div>
  );
}