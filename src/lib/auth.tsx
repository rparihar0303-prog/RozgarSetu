import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

export type AppRole = 'worker' | 'customer' | 'employer' | 'admin';
export type Profile = { id: string; role: AppRole; display_name: string; avatar_url: string | null; phone: string | null; city: string | null; area: string | null; bio: string | null; account_status: string };

type AuthContextValue = { session: Session | null; user: User | null; profile: Profile | null; loading: boolean; refreshProfile: () => Promise<void>; signOut: () => Promise<void> };
const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = async () => {
    if (!supabase || !session?.user) { setProfile(null); return; }
    const { data } = await supabase!.from('profiles').select('id, role, display_name, avatar_url, phone, city, area, bio, account_status').eq('id', session.user.id).maybeSingle();
    setProfile(data as Profile | null);
  };

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    let active = true;
    const load = async () => {
      const { data } = await supabase!.auth.getSession();
      if (!active) return;
      setSession(data.session);
      setLoading(false);
    };
    void load();
    const { data: listener } = supabase!.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      void (async () => {
        if (!nextSession) setProfile(null);
        else {
          const result = await supabase!.from('profiles').select('id, role, display_name, avatar_url, phone, city, area, bio, account_status').eq('id', nextSession.user.id).maybeSingle();
          if (active) setProfile(result.data as Profile | null);
        }
      })();
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, []);

  useEffect(() => { if (session) void refreshProfile(); }, [session]);
  const value = useMemo(() => ({ session, user: session?.user ?? null, profile, loading, refreshProfile, signOut: async () => { if (supabase) await supabase!.auth.signOut(); } }), [session, profile, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
