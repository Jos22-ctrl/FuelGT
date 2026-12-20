import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

export const isBrowserSupabaseConfigured = Boolean(url && anonKey && url.startsWith('https://'));

let browserClient: SupabaseClient | null = null;

export function getBrowserSupabaseClient(): SupabaseClient | null {
  if (!isBrowserSupabaseConfigured) return null;
  if (browserClient) return browserClient;
  browserClient = createClient(url!, anonKey!);
  return browserClient;
}
