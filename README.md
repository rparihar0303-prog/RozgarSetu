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

The Vite app is in the `RozgarSetu` directory. From that directory, copy `.env.example` to `.env` and set:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-or-publishable-key
```

Get these values from Supabase Dashboard > Project Settings > API. Use the Project URL and the anon/public key (a publishable key is also supported); never use a service-role/secret key in frontend code. Keep `.env` local and do not commit it.

Vite reads `.env`, `.env.local`, `.env.[mode]` and `.env.[mode].local`. More specific files take precedence, and environment variables already set in the process take precedence over files. Restart the Vite server after changing any environment file. Run `npm run dev`, `npm run typecheck` and `npm run build` from the `RozgarSetu` directory.

Install dependencies with the project package manager, then use the existing development and build scripts. The production build is verified with `npm run build`; TypeScript is checked with `npm run typecheck` and linting with `npm run lint`.

## Integrations not included

Online payments, email delivery, SMS delivery, maps, private document storage and advanced recommendation or demand forecasting are not claimed as operational. Payment records can be stored and reviewed, but the application does not process money until a separately secured provider workflow is added. Certificate records remain pending until an administrator reviews them.

## Security notes

All sensitive tables use authenticated ownership policies. Public pages only query active public worker profiles and published jobs. Booking conflict checks and advanced state-transition enforcement should be strengthened with server-side functions before a high-volume production launch. Private certificate files should be stored in a private Supabase Storage bucket with signed URLs when uploads are enabled.
