export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

// Without these the site runs in demo mode: no accounts, limits kept in the browser.
export const authEnabled = Boolean(SUPABASE_URL && SUPABASE_KEY);
