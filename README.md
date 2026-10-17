# Rozgar Setu

Rozgar Setu is a workforce marketplace for workers, customers, employers and platform administrators. It connects skills with local opportunities while keeping profiles, schedules, applications, bookings, complaints and payment records organised.

## Current functionality

- Responsive public homepage, worker directory, job board, job details and worker profiles.
- Supabase email/password registration and login.
- Public registration for worker, customer and employer roles only.
- Automatic profile creation after signup through a database trigger.
- Protected role-based workspaces for workers, customers, employers and administrators.
- Worker profile, skills, weekly availability, job browsing, applications, bookings, certificates and complaints views.
- Customer worker discovery and booking, complaint, saved-worker and notification areas.
- Employer company profile, job drafting, publishing, pausing and application workspace.
- Administrator live metrics and database-backed review tables for users, jobs, bookings, complaints, certificates, categories and audit records.
- Indian Rupee formatting, Indian date formatting, accessible labels and responsive layouts.

## Database

The Supabase migrations create the normalized marketplace tables and Row Level Security policies. Apply the migrations in order through the Supabase migration workflow. The authentication bootstrap migration creates a `profiles` record for new users and prevents public signup metadata from creating administrators. The skill catalogue migration adds starter categories and skills without replacing existing catalogue records.

The first administrator must be created by an authorized operator by updating a specific profile after the user has registered. Never expose administrator role selection on public registration.

## Local configuration

Copy `.env.example` to `.env` for a local environment and provide the public Supabase URL and anon key. The browser must only receive the anon key; never put a service-role key in frontend code.

Install dependencies with the project package manager, then use the existing development and build scripts. The production build is verified with `npm run build`; TypeScript is checked with `npm run typecheck` and linting with `npm run lint`.

## Integrations not included

Online payments, email delivery, SMS delivery, maps, private document storage and advanced recommendation or demand forecasting are not claimed as operational. Payment records can be stored and reviewed, but the application does not process money until a separately secured provider workflow is added. Certificate records remain pending until an administrator reviews them.

## Security notes

All sensitive tables use authenticated ownership policies. Public pages only query active public worker profiles and published jobs. Booking conflict checks and advanced state-transition enforcement should be strengthened with server-side functions before a high-volume production launch. Private certificate files should be stored in a private Supabase Storage bucket with signed URLs when uploads are enabled.
