// Demo Mode end-to-end through the real src/api modules: same calls the pages make, local provider underneath.
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'

const store = new Map()
globalThis.localStorage = {
  getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k),
  clear: () => store.clear(), key: (i) => [...store.keys()][i] ?? null, get length() { return store.size },
}
const at = (hm) => vi.setSystemTime(new Date(`2026-12-01T${hm}:00+02:00`)) // a Tuesday, SAST

/** Fresh page load as the given demo role: returns the api modules wired to the demo provider. */
async function as(role) {
  vi.resetModules()
  localStorage.setItem('capaciti-demo-role', role)
  const [attendance, wfh, shifts, profiles, notifications, lib] = await Promise.all([
    import('../api/attendance.js'), import('../api/wfh.js'), import('../api/shifts.js'),
    import('../api/profiles.js'), import('../api/notifications.js'), import('../lib/supabase.js'),
  ])
  return { ...attendance, ...wfh, ...shifts, ...profiles, ...notifications, supabase: lib.supabase }
}

beforeEach(() => {
  store.clear()
  vi.useFakeTimers({ toFake: ['Date'] })
  at('08:30')
})
afterAll(() => vi.useRealTimers())

describe('demo provider', () => {
  it('replaces Supabase entirely and seeds fictional data', async () => {
    const api = await as('mentor')
    expect(api.supabase.demo).toBe(true)
    const cands = await api.listMyCandidates()
    expect(cands.length).toBe(9)
    expect(cands.every((c) => c.email.endsWith('@demo.capaciti.example'))).toBe(true)
    expect(cands.map((c) => c.full_name)).toEqual([...cands.map((c) => c.full_name)].sort())
    const { count } = await api.listAttendance({}, { pageSize: 5 })
    expect(count).toBeGreaterThan(100)
    expect(await api.countByStatus()).toMatchObject({ pending: expect.any(Number), approved: expect.any(Number), rejected: 1 })
  })

  it('applies RLS: a candidate sees only their own rows and their Tech Champion', async () => {
    const api = await as('candidate')
    const rows = await api.exportAttendance({})
    expect(rows.length).toBeGreaterThan(10)
    expect(new Set(rows.map((r) => r.candidate_id))).toEqual(new Set(['demo-cand-0001']))
    expect((await api.getMentor('demo-mentor-0001')).full_name).toBe('Thandiwe Nkosi')
    expect(await api.getMentor('demo-cand-0002')).toBeNull() // another candidate's profile is invisible
    await expect(api.supabase.from('attendance_records').update({ check_in_at: 'x' }).eq('id', rows[0].id)).resolves.toMatchObject({ error: { code: '42501' } })
  })

  it('runs a full shift with the server rules, flags and notifications', async () => {
    at('09:07')
    let api = await as('candidate')
    expect(await api.getToday('demo-cand-0001')).toBeNull()
    await expect(api.checkIn({ workMode: 'wfh', location: 'Home' })).rejects.toThrow('Get your current location')
    await api.checkIn({ workMode: 'wfh', location: 'Home', deviceLocation: { latitude: -33.9, longitude: 18.4 } })
    await expect(api.checkIn({ workMode: 'wfh', location: 'Home', deviceLocation: { latitude: -33.9, longitude: 18.4 } })).rejects.toThrow('already checked in')
    at('10:31'); await api.startBreak('tea')
    await expect(api.checkOut()).rejects.toThrow('End your tea break before clocking out')
    at('10:50'); await api.endBreak() // 19 minutes > 15 allowed
    await expect(api.startBreak('tea')).rejects.toThrow('already been recorded')
    at('12:00'); await api.startBreak('lunch')
    at('13:00'); await api.endBreak()
    at('15:30'); await api.checkOut()
    await api.submitProgress({ tasks_completed: 'Built the demo mode' })

    const row = await api.getToday('demo-cand-0001')
    expect(row).toMatchObject({ shift_status: 'clocked_out', late: true, early_departure: true, tea_minutes: 19, tea_excessive: true,
      lunch_minutes: 60, elapsed_minutes: 383, break_minutes: 79, net_minutes: 304, report_submitted: true, wfh_approved: true, hours: 6.38 })

    api = await as('mentor') // the same browser store, seen by the Tech Champion
    const titles = (await api.listNotifications()).map((n) => n.title)
    expect(titles).toEqual(expect.arrayContaining(['Late clock-in flagged', 'Tea break over allowance', 'Early clock-out flagged']))
  })

  it('WFH: candidate submits, Tech Champion decides, candidate is told', async () => {
    let api = await as('candidate')
    await expect(api.submitWfh({ date: '2026-12-05', reason: 'Other', details: 'x' })).rejects.toThrow('weekdays only')
    const req = await api.submitWfh({ date: '2026-12-10', reason: 'Medical appointment' })
    await expect(api.submitWfh({ date: '2026-12-10', reason: 'Medical appointment' })).rejects.toThrow('already have a pending')

    api = await as('mentor')
    expect((await api.listWfh({ status: 'pending' })).data.some((w) => w.id === req.id)).toBe(true)
    await expect(api.decideWfh(req.id, 'rejected', '')).rejects.toThrow('A reason is required')
    const decided = await api.decideWfh(req.id, 'rejected', 'Team workshop that day')
    expect(decided.status).toBe('rejected')
    await expect(api.decideWfh(req.id, 'approved')).rejects.toThrow('already been decided')

    api = await as('candidate')
    const [n] = await api.listNotifications()
    expect(n).toMatchObject({ title: 'WFH request rejected', read_at: null })
    expect((await api.getWfhForDate('demo-cand-0001', '2026-12-10'))).toBeNull() // rejected frees the date
    await api.markAllRead()
    expect((await api.listNotifications()).every((x) => x.read_at)).toBe(true)
  })

  it('Tech Champion corrections are recorded with before/after and reviews are staff-only', async () => {
    let api = await as('mentor')
    const [incomplete] = await api.listShifts({ candidateId: 'demo-cand-0004' }).then((r) => r.filter((x) => x.shift_status === 'incomplete'))
    expect(incomplete).toBeTruthy()
    await expect(api.correctShift({ candidateId: 'demo-cand-0004', date: incomplete.attendance_date, checkInAt: incomplete.check_in_at, checkOutAt: null, reason: 'x' }))
      .rejects.toThrow('5+ characters')
    const out = new Date(new Date(incomplete.check_in_at).getTime() + 7 * 36e5).toISOString()
    await api.correctShift({ candidateId: 'demo-cand-0004', date: incomplete.attendance_date, checkInAt: incomplete.check_in_at, checkOutAt: out, reason: 'Forgot to clock out' })
    const [fixed] = await api.listShifts({ candidateId: 'demo-cand-0004', from: incomplete.attendance_date, to: incomplete.attendance_date })
    expect(fixed).toMatchObject({ shift_status: 'clocked_out', corrected: true })
    expect((await api.listCorrections('demo-cand-0004'))[0]).toMatchObject({ before: { check_out_at: null }, corrected_by_name: 'Thandiwe Nkosi' })

    await expect(api.addReview({ candidateId: 'demo-cand-0004', weekStart: '2026-12-01', note: 'Good week' })).rejects.toMatchObject({ code: '23514' }) // not a Monday
    await api.addReview({ candidateId: 'demo-cand-0004', weekStart: '2026-11-30', outcome: 'noted', note: 'Good week' })
    expect((await api.listReviews({ candidateId: 'demo-cand-0004', weekStart: '2026-11-30' })).length).toBe(1)

    api = await as('candidate')
    expect(await api.listReviews({})).toEqual([]) // staff notes stay with staff
    await expect(api.correctShift({ candidateId: 'demo-cand-0001', date: '2026-11-30', checkInAt: '2026-11-30T07:00:00Z', reason: 'Trying it myself' }))
      .rejects.toMatchObject({ code: '42501' })
  })

  it('persists changes across reloads, and Reset restores the original sample data', async () => {
    let api = await as('candidate')
    await api.updateMyProfile('demo-cand-0001', { full_name: 'Ayanda D.', phone: '' })
    api = await as('candidate')
    expect((await api.getProfile('demo-cand-0001')).full_name).toBe('Ayanda D.')
    await expect(api.updateMyProfile('demo-cand-0001', { full_name: 'A' })).rejects.toMatchObject({ code: '23514' })

    const { resetDemoData } = await import('./client.js')
    resetDemoData()
    api = await as('candidate')
    expect((await api.getProfile('demo-cand-0001')).full_name).toBe('Ayanda Dlamini')
  })

  it('without the demo flag the app never builds the demo client', async () => {
    vi.resetModules()
    const { supabase } = await import('../lib/supabase.js')
    expect(supabase?.demo).toBeFalsy()
  })
})
