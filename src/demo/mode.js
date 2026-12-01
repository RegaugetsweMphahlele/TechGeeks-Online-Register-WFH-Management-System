// Demo Mode switch. The mode is fixed for the lifetime of a page load: entering, leaving or
// switching role reloads the app, so demo and live state can never mix in memory.
const KEY = 'capaciti-demo-role'
export const DEMO_ROLES = ['candidate', 'mentor']

function read() {
  try {
    const role = localStorage.getItem(KEY)
    return DEMO_ROLES.includes(role) ? role : null
  } catch {
    return null // storage blocked → live mode
  }
}

/** 'candidate' | 'mentor' while in Demo Mode, otherwise null. */
export const demoRole = read()
export const isDemo = demoRole !== null

export function enterDemo(role, path = '/') {
  try { localStorage.setItem(KEY, role) } catch { /* storage blocked: the reload simply stays in live mode */ }
  window.location.assign(path)
}

export function exitDemo() {
  try { localStorage.removeItem(KEY) } catch { /* nothing to clear */ }
  window.location.assign('/login')
}
