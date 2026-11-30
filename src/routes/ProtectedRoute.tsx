
import { Navigate } from 'react-router-dom';

import { useAuth } from '../lib/auth';
import { Dashboard } from '../dashboards/Dashboard';

type UserRole = 'worker' | 'customer' | 'employer' | 'admin';

interface ProtectedRouteProps {
  role: UserRole;
}

export default function ProtectedRoute({ role }: ProtectedRouteProps) {
  const { user, profile, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <p className="text-center text-muted">
          Checking your account…
        </p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!profile) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="card w-full max-w-lg p-6 text-center sm:p-8">
          <h1 className="font-display text-2xl font-extrabold text-navy">
            Profile not found
          </h1>

          <p className="mt-3 text-sm leading-6 text-muted">
            Your account exists, but your profile is not available yet.
            Please contact support or try signing in again.
          </p>
        </div>
      </div>
    );
  }

  if (profile.role !== role) {
    return <Navigate to="/" replace />;
  }

  return <Dashboard />;
}
