import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const supabase = url && key ? createClient(url, key) : null;
export const googleSignInEnabled = import.meta.env.VITE_GOOGLE_SIGN_IN === 'true';

export function websiteClient() {
  if (!supabase) throw new Error('The website service is currently unavailable.');
  return supabase;
}

export function dataOrThrow({ data, error }) {
  if (error) throw error;
  return data;
}
