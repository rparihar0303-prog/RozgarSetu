
import { Routes, Route, Link } from 'react-router-dom';

import Home from '../pages/Home';
import Register from '../pages/Register';
import WorkersPage from '../pages/WorkersPage';
import WorkerDetails from '../pages/WorkerDetails';
import JobsPage from '../pages/JobsPage';
import JobDetails from '../pages/JobDetails';

import { Login } from '../lib/Login';
import ProtectedRoute from './ProtectedRoute';
import ForgotPassword from '../pages/ForgotPassword';
import ResetPassword from '../pages/ResetPassword';

function SimplePage({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <main className="container-shell flex min-h-[70vh] flex-col items-center justify-center px-4 py-16 text-center">
      <p className="text-sm font-bold uppercase tracking-[.14em] text-teal">
        Rozgar Setu
      </p>

      <h1 className="mt-4 break-words font-display text-4xl font-extrabold text-navy sm:text-5xl">
        {title}
      </h1>

      <p className="mt-5 max-w-2xl text-base leading-8 text-muted sm:text-lg">
        {description}
      </p>

      <Link to="/" className="btn-primary mt-8">
        Back to Home
      </Link>
    </main>
  );
}

export default function AppRoutes() {
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/" element={<Home />} />

      <Route path="/login" element={<Login />} />

      <Route path="/register" element={<Register />} />

      <Route path="/workers" element={<WorkersPage />} />

      <Route path="/workers/:id" element={<WorkerDetails />} />

      <Route path="/jobs" element={<JobsPage />} />

      <Route path="/jobs/:id" element={<JobDetails />} />

      <Route path="/forgot-password" element={<ForgotPassword />} />

      <Route path="/reset-password" element={<ResetPassword />} />

      <Route
        path="/how-it-works"
        element={
          <SimplePage
            title="How It Works"
            description="Rozgar Setu connects skilled workers with customers and businesses through a simple and accessible platform."
          />
        }
      />

      <Route
        path="/about"
        element={
          <SimplePage
            title="About Rozgar Setu"
            description="Rozgar Setu aims to create better opportunities for skilled workers and make local services easier to access."
          />
        }
      />

      {/* Protected dashboard routes */}
      <Route
        path="/worker/*"
        element={<ProtectedRoute role="worker" />}
      />

      <Route
        path="/customer/*"
        element={<ProtectedRoute role="customer" />}
      />

      <Route
        path="/employer/*"
        element={<ProtectedRoute role="employer" />}
      />

      <Route
        path="/admin/*"
        element={<ProtectedRoute role="admin" />}
      />

      {/* Fallback route */}
      <Route path="*" element={<Home />} />
    </Routes>
  );
}
