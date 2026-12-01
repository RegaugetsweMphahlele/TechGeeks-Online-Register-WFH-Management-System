import { LogOut, RotateCcw } from 'lucide-react'
import { resetDemoData } from './client.js'
import { demoRole, enterDemo, exitDemo } from './mode.js'

const ROLES = [['candidate', 'Candidate'], ['mentor', 'Tech Champion']]

/** Always-visible strip in Demo Mode: what this is, switch role, reset sample data, leave. */
export default function DemoBar() {
  function reset() {
    if (!window.confirm('Reset the demo? All changes you made will be replaced with the original sample data.')) return
    resetDemoData()
    window.location.assign('/')
  }
  const link = 'inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-medium hover:bg-white/10'
  return (
    <div role="region" aria-label="Demo mode" className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-kadet px-4 py-2 text-xs text-white sm:px-8">
      <span className="rounded bg-salmon px-2 py-0.5 text-[11px] font-bold tracking-[0.08em]">DEMO MODE</span>
      <span className="hidden text-kadet-50 md:inline">Fictional sample data · changes stay in this browser</span>
      <span className="flex-1" />
      <div role="group" aria-label="View the demo as" className="flex rounded-md bg-white/10 p-0.5">
        {ROLES.map(([role, label]) => (
          <button key={role} type="button" aria-pressed={demoRole === role} onClick={() => demoRole !== role && enterDemo(role)}
            className={`rounded px-2.5 py-1 font-medium ${demoRole === role ? 'bg-white text-kadet' : 'text-white hover:bg-white/10'}`}>
            {label}
          </button>
        ))}
      </div>
      <button type="button" onClick={reset} className={link}><RotateCcw className="size-3.5" aria-hidden /> Reset data</button>
      <button type="button" onClick={exitDemo} className={link}><LogOut className="size-3.5" aria-hidden /> Exit demo</button>
    </div>
  )
}
