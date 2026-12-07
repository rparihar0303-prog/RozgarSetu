
import { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';

import { AuthProvider } from './lib/auth';
import { supabase } from './lib/supabase';
import AppRoutes from './routes/AppRoutes';

export default function App() {
  useEffect(() => {
    const testSupabase = async () => {
      if (!supabase) {
        console.error('Supabase client is NULL. Check your .env file.');
        return;
      }

      console.log('Supabase client initialized:', true);

      const { data, error } = await supabase
        .from('profiles')
        .select('id')
        .limit(1);

      if (error) {
        console.error('DATABASE ERROR:', error);
      } else {
        console.log('DATABASE CONNECTED:', data);
      }
    };

    void testSupabase();
  }, []);

  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
