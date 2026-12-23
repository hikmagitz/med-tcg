/** Where accounts and online duels live. The key is meant for browsers: row security in the database limits what it can do. */
export const BACKEND_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://pktkiwfpkezxnklfgfaq.supabase.co";
export const BACKEND_KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY ?? "sb_publishable_kKAl1r_3mBq5WtC0HN75Iw_74cVJpK1";
