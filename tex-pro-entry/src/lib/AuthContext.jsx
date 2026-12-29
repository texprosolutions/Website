import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '@/api/supabase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState({ user: null, isLoadingAuth: Boolean(supabase), recovery: false });

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    let revision = 0;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      const version = ++revision;
      if (!session?.user) {
        setAuth({ user: null, isLoadingAuth: false, recovery: false });
        return;
      }

      setAuth((previous) => ({
        user: previous.user?.id === session.user.id ? previous.user : session.user,
        isLoadingAuth: previous.user?.id !== session.user.id || previous.isLoadingAuth,
        recovery: event === 'PASSWORD_RECOVERY' || previous.recovery,
      }));

      // Run the RLS-protected role lookup outside the authentication callback.
      setTimeout(async () => {
        const { data } = await supabase.from('website_admins')
          .select('role').eq('user_id', session.user.id).in('role', ['admin', 'owner']).maybeSingle();
        if (!active || version !== revision) return;
        setAuth((previous) => ({
          ...previous,
          isLoadingAuth: false,
          user: { ...session.user, role: data ? 'admin' : 'member' },
        }));
      }, 0);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
