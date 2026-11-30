import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import type { Session, User } from '@supabase/supabase-js';
import { supabase } from './supabase';

export type AppRole = 'worker' | 'customer' | 'employer' | 'admin';

export type Profile = {
  id: string;
  role: AppRole;
  display_name: string;
  avatar_url: string | null;
  phone: string | null;
  city: string | null;
  area: string | null;
  bio: string | null;
  account_status: string;
};

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  profileLoading: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);

  // Fetch the logged-in user's profile from Supabase.
  const refreshProfile = useCallback(async () => {
    const currentUserId = session?.user?.id;
    const client = supabase;

    if (!client || !currentUserId) {
      setProfile(null);
      setProfileLoading(false);
      return;
    }

    setProfileLoading(true);

    try {
      const { data, error } = await client
        .from('profiles')
        .select(
          'id, role, display_name, avatar_url, phone, city, area, bio, account_status'
        )
        .eq('id', currentUserId)
        .maybeSingle();

      if (error) {
        console.error('Failed to fetch profile:', error.message);
        setProfile(null);
        return;
      }

      if (!data) {
        console.error(
          'Profile not found for authenticated user:',
          currentUserId
        );
        setProfile(null);
        return;
      }

      const validRoles: AppRole[] = [
        'worker',
        'customer',
        'employer',
        'admin',
      ];

      if (!validRoles.includes(data.role as AppRole)) {
        console.error('Invalid profile role:', data.role);
        setProfile(null);
        return;
      }

      setProfile(data as Profile);
    } catch (error) {
      console.error('Unexpected error while fetching profile:', error);
      setProfile(null);
    } finally {
      setProfileLoading(false);
    }
  }, [session?.user?.id]);

  // Initialize the session and listen for authentication changes.
  useEffect(() => {
    const client = supabase;

    if (!client) {
      setLoading(false);
      return;
    }

    let active = true;

    const initializeAuth = async () => {
      try {
        const { data, error } = await client.auth.getSession();

        if (!active) return;

        if (error) {
          console.error('Failed to load session:', error.message);
        }

        setSession(data.session);
      } catch (error) {
        if (active) {
          console.error('Session initialization failed:', error);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void initializeAuth();

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;

      setSession(nextSession);

      if (!nextSession) {
        setProfile(null);
        setProfileLoading(false);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  // Fetch the profile whenever the authenticated user changes.
  useEffect(() => {
    if (loading) return;

    if (!session) {
      setProfile(null);
      setProfileLoading(false);
      return;
    }

    void refreshProfile();
  }, [session, loading, refreshProfile]);

  // Sign out the current user.
  const signOut = useCallback(async () => {
    const client = supabase;

    if (!client) {
      throw new Error('Supabase is not configured.');
    }

    const { error } = await client.auth.signOut();

    if (error) {
      throw error;
    }

    setSession(null);
    setProfile(null);
    setProfileLoading(false);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      loading,
      profileLoading,
      refreshProfile,
      signOut,
    }),
    [session, profile, loading, profileLoading, refreshProfile, signOut]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

// Access authentication data and functions from any component.
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }

  return context;
}
