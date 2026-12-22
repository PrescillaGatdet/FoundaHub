// Public values: safe in the browser. The publishable key only lets a browser
// talk to Supabase Auth as itself; the app never reads tables through it.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
export const SUPABASE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
