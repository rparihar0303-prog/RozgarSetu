
import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  BarChart3,
  Bell,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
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

import { CustomerOverview, CustomerWorkers } from './CustomerDashboard';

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

function DashboardContent({
  role,
  section,
}: {
  role: AppRole;
  section: string;
}) {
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

  const section = navByRole[role].some(
    (item) => item.key === currentSection,
  )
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
        className={`fixed inset-y-0 left-0 z-40 flex w-[255px] flex-col bg-[#062348] px-5 py-5 transition-transform duration-300 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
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
          className={`mt-7 flex-1 space-y-1 overflow-y-auto ${
            role === 'worker' ? 'scrollbar-hidden' : ''
          }`}
        >
          {navByRole[role].map((item) => {
            const active = section === item.key;

            return (
              <button
                key={item.key}
                onClick={() => goToSection(item.key)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold transition-all duration-200 ${
                  active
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
