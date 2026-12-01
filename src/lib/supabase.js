import { createClient } from '@supabase/supabase-js'
import { createDemoClient } from '../demo/client.js'
import { demoRole, isDemo } from '../demo/mode.js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY

/** True when live Supabase sign-in is available on this deployment. */
export const isConfigured = Boolean(url && key)

// One data provider per page load (switching modes reloads the page):
//  • Demo Mode → the local DemoDataProvider; the real Supabase client is never created, so demo
//    actions cannot reach the database and no env vars are needed.
//  • Live → the public Supabase client — the publishable/anon key is safe in the browser because RLS guards every table.
//  • Neither → null; the login screen offers Demo Mode only.
export const supabase = isDemo
  ? createDemoClient({ role: demoRole })
  : isConfigured
    ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
    : null
