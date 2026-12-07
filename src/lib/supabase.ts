
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';

const isValidUrl = (() => {
  if (!supabaseUrl) return false;

  try {
    const url = new URL(supabaseUrl);
    return (
      (url.protocol === 'https:' || url.protocol === 'http:') &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
})();

export const supabase =
  isValidUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: true,
          flowType: 'pkce',
        },
      })
    : null;

const configErrors = [
  !supabaseUrl
    ? 'VITE_SUPABASE_URL is missing. Set it in RozgarSetu/.env using the URL from Supabase Dashboard > Project Settings > API.'
    : !isValidUrl
      ? 'VITE_SUPABASE_URL must be a valid HTTP or HTTPS URL.'
      : null,
  !supabaseAnonKey
    ? 'VITE_SUPABASE_ANON_KEY is missing. Set it in RozgarSetu/.env using the anon or publishable key from Supabase Dashboard > Project Settings > API.'
    : null,
].filter((error): error is string => error !== null);

export const supabaseConfigError =
  configErrors.length > 0 ? configErrors.join(' ') : null;

if (supabaseConfigError) {
  console.error('Supabase configuration error:', supabaseConfigError);
}
