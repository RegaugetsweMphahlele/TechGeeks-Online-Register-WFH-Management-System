// Sample dataset for Demo Mode. Every person here is fictional; emails use the reserved
// `.example` domain. Dates are generated relative to "now" so the demo always looks current.
// Rows have the same shape as the Supabase tables (see supabase/migrations).
import { addDays, formatDayLong, isWeekend, sastToday, weekStart } from '../lib/time.js'

export const DEMO_MENTOR_ID = 'demo-mentor-0001'
export const DEMO_CANDIDATE_ID = 'demo-cand-0001'

/** A SAST wall-clock time on a date as an ISO timestamp (SAST has no DST: always +02:00). */
export const sastAt = (date, hm, plusMin = 0) =>
  new Date(new Date(`${date}T${hm}:00+02:00`).getTime() + plusMin * 6e4).toISOString()

/** Deterministic 0–99 roll so the same day always gets the same story. */
function roll(...parts) {
  let h = 2166136261
  for (const c of parts.join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return (h >>> 0) % 100
}

const weekdaysBefore = (today, n) => {
  const days = []
  for (let d = addDays(today, -1); days.length < n; d = addDays(d, -1)) if (!isWeekend(d)) days.push(d)
  return days // newest first
}
const weekdaysAfter = (today, n) => {
  const days = []
  for (let d = addDays(today, 1); days.length < n; d = addDays(d, 1)) if (!isWeekend(d)) days.push(d)
  return days
}

// [id suffix, name, cohort, stream, minutes typically added to arrival, status]
const PEOPLE = [
  ['0001', 'Ayanda Dlamini', 'Demand 1', 'Software Development', 0],
  ['0002', 'Sipho Khumalo', 'Demand 1', 'Web Development', 9],
  ['0003', 'Naledi Mahlangu', 'Demand 1', 'IT Support', -5],
  ['0004', 'Kagiso Molefe', 'Data', null, 0],
  ['0005', 'Zanele Mthembu', 'Marketing', null, 3],
  ['0006', 'Ruan van Wyk', 'Demand 1', 'Software Development', 0],
  ['0007', 'Fatima Adams', 'Clickatell', null, -3],
  ['0008', 'Thabo Mokoena', 'Computer Centre', null, 4],
  ['0009', 'Liam Petersen', 'Data', null, 0, 'inactive'],
]

const OFFICE = { lat: -33.9275, lng: 18.4497, address: 'CAPACITI office (sample), Woodstock, Cape Town, 7925' }
const HOMES = [
  { lat: -33.9842, lng: 18.5711, address: 'Athlone, Cape Town, 7764 (sample)' },
  { lat: -34.0393, lng: 18.6725, address: 'Mitchells Plain, Cape Town, 7785 (sample)' },
  { lat: -33.8931, lng: 18.5127, address: 'Goodwood, Cape Town, 7460 (sample)' },
  { lat: -26.2678, lng: 27.8585, address: 'Soweto, Johannesburg, 1804 (sample)' },
]

const TASKS = [
  'Finished the React components module and its exercises',
  'Built the login form and wired it to the API',
  'Worked through SQL joins and practised on the sample database',
  'Paired on fixing failing unit tests in the group project',
  'Completed the Git branching and pull request lab',
  'Designed the dashboard wireframes and reviewed them with the team',
]
const LEARNING = ['useEffect cleanup', 'Row level security', 'LEFT vs INNER joins', 'Mocking in tests', 'Rebasing safely', 'Accessible colour contrast']
const REASONS = ['Transport disruption', 'Medical appointment', 'Family responsibility']

export const DEFAULT_SCHEDULE = {
  id: true, workday_start: '09:00:00', workday_end: '16:00:00', tea_start: '10:30:00', tea_end: '10:45:00',
  lunch_start: '12:00:00', lunch_end: '13:00:00', late_grace_minutes: 0, break_grace_minutes: 0, break_window_minutes: 15,
  updated_at: '2026-01-05T07:00:00.000Z',
}

export function createSeed(now = new Date()) {
  const today = sastToday(now)
  const nowIso = now.toISOString()
  let n = 0
  const id = (p) => `demo-${p}-${String(++n).padStart(5, '0')}`
  const past = (iso) => iso <= nowIso
  const t = {
    profiles: [], attendance_records: [], shift_breaks: [], wfh_requests: [], notifications: [],
    progress_reports: [], attendance_corrections: [], attendance_reviews: [], audit_logs: [],
    shift_schedule: [DEFAULT_SCHEDULE],
  }

  t.profiles.push({
    id: DEMO_MENTOR_ID, full_name: 'Thandiwe Nkosi', email: 'thandiwe.nkosi@demo.capaciti.example', phone: '021 555 0100',
    role: 'mentor', candidate_identifier: null, cohort: null, stream: null, mentor_id: null, status: 'active',
    created_at: sastAt(addDays(today, -200), '09:00'), updated_at: sastAt(addDays(today, -200), '09:00'),
  })
  const cands = PEOPLE.map(([sfx, full_name, cohort, stream, bias, status = 'active'], i) => {
    const p = {
      id: `demo-cand-${sfx}`, full_name, email: `${full_name.toLowerCase().replace(/[^a-z]+/g, '.')}@demo.capaciti.example`,
      phone: `082 555 01${sfx.slice(2)}`, role: 'candidate', candidate_identifier: `CAP-DEMO-${sfx}`, cohort, stream,
      mentor_id: DEMO_MENTOR_ID, status, created_at: sastAt(addDays(today, -120 + i), '09:00'), updated_at: sastAt(addDays(today, -30), '09:00'),
    }
    t.profiles.push(p)
    return { ...p, bias, home: HOMES[i % HOMES.length] }
  })
  const [ayanda, sipho, naledi, kagiso, zanele, ruan, fatima, thabo] = cands

  const notify = (user_id, title, body, link, created_at, read = false) =>
    t.notifications.push({ id: id('ntf'), user_id, title, body, link, read_at: read ? created_at : null, created_at })

  /** One shift, keeping only the events that have already happened (today is cut off at "now"). */
  function shift(c, date, { mode = 'office', inAt, outAt, tea, lunch, report = true, notes = null, r = 0 }) {
    if (!past(inAt)) return null
    const place = mode === 'office' ? OFFICE : c.home
    const rec = {
      id: id('att'), candidate_id: c.id, attendance_date: date, work_mode: mode,
      location_note: mode === 'office' ? 'CAPACITI office' : 'Home', notes,
      check_in_at: inAt, check_out_at: outAt && past(outAt) ? outAt : null,
      location_latitude: place.lat + (r % 50) / 1e5, location_longitude: place.lng + (r % 50) / 1e5, location_address: place.address,
      scheduled_start: sastAt(date, '09:00'), scheduled_end: sastAt(date, '16:00'),
      created_at: inAt, updated_at: outAt && past(outAt) ? outAt : inAt,
    }
    t.attendance_records.push(rec)
    for (const [type, b, win] of [['tea', tea, ['10:30', '10:45']], ['lunch', lunch, ['12:00', '13:00']]]) {
      if (!b || !past(b[0])) continue
      const ended = b[1] && past(b[1]) ? b[1] : null
      t.shift_breaks.push({
        id: id('brk'), attendance_id: rec.id, candidate_id: c.id, break_type: type, started_at: b[0], ended_at: ended,
        scheduled_start: sastAt(date, win[0]), scheduled_end: sastAt(date, win[1]), created_at: b[0], updated_at: ended ?? b[0],
      })
    }
    if (report && rec.check_out_at) {
      t.progress_reports.push({
        id: id('rep'), candidate_id: c.id, report_date: date, tasks_completed: TASKS[r % TASKS.length], learning: LEARNING[r % LEARNING.length],
        deliverables: r % 2 ? 'Pushed work to the team repository' : null, challenges: r % 4 === 0 ? 'Slow internet in the afternoon' : null,
        support_needed: r % 9 === 0 ? 'Would like a walkthrough of the deployment steps' : null,
        next_day_plan: 'Continue with the next module and review feedback', submitted_at: rec.check_out_at, updated_at: rec.check_out_at,
      })
    }
    return rec
  }

  /** A typical day derived from the roll: some late, some early, some long breaks, a few absences. */
  function typicalDay(c, date, r, modeOverride) {
    if (r >= 94) return null // absent
    const mode = modeOverride ?? (r >= 70 && r < 85 ? 'wfh' : 'office')
    const inMin = -12 + (r % 20) + c.bias
    const early = r < 7
    return shift(c, date, {
      mode, r, report: r % 10 !== 3, notes: inMin > 5 ? 'Taxi delays this morning' : null,
      inAt: sastAt(date, '09:00', inMin),
      outAt: sastAt(date, early ? '15:25' : '16:00', r % 15),
      tea: r % 13 === 0 ? null : [sastAt(date, '10:30', r % 6), sastAt(date, '10:45', (r % 6) + (r % 7 === 0 ? 12 : 0))],
      lunch: [sastAt(date, '12:00', r % 5), sastAt(date, '13:00', (r % 5) + (r % 11 === 0 ? 14 : 0))],
    })
  }

  const wfh = (c, date, status, extra = {}) => {
    const submitted = extra.submitted_at ?? sastAt(addDays(date, -1), '17:30')
    const reviewed = status === 'pending' ? null : extra.reviewed_at ?? sastAt(addDays(date, -1), '18:15')
    const row = {
      id: id('wfh'), candidate_id: c.id, requested_date: date, reason: extra.reason ?? 'Transport disruption', details: extra.details ?? null,
      status, submitted_at: submitted, reviewed_by: reviewed && DEMO_MENTOR_ID, reviewed_at: reviewed, decision_comment: extra.comment ?? null,
      location_latitude: c.home.lat, location_longitude: c.home.lng, location_address: c.home.address, created_at: submitted, updated_at: reviewed ?? submitted,
    }
    t.wfh_requests.push(row)
    return row
  }

  // ── History: the last 20 weekdays for every active candidate.
  const history = weekdaysBefore(today, 20)
  const special = new Map([
    [`${kagiso.id}|${history[2]}`, 'incomplete'], // forgot to clock out → shows as Incomplete for correction
    [`${zanele.id}|${history[1]}`, 'open-break'], // lunch never ended → "Break not ended"
    [`${ayanda.id}|${history[5]}`, 'corrected'], // clock-out fixed by the Tech Champion
    [`${thabo.id}|${history[7]}`, 'recorded'], // shift recorded by the Tech Champion
    [`${ayanda.id}|${history[8]}`, 'rejected-wfh'],
  ])
  for (const c of cands.filter((x) => x.status === 'active')) {
    for (const date of history) {
      const kind = special.get(`${c.id}|${date}`)
      const r = kind ? 40 : roll(c.id, date)
      if (kind === 'incomplete') {
        shift(c, date, { r, inAt: sastAt(date, '08:56'), tea: [sastAt(date, '10:31'), sastAt(date, '10:46')], lunch: [sastAt(date, '12:02'), sastAt(date, '13:01')] })
        continue
      }
      if (kind === 'open-break') {
        shift(c, date, { r, inAt: sastAt(date, '08:58'), tea: [sastAt(date, '10:30'), sastAt(date, '10:44')], lunch: [sastAt(date, '12:01'), null] })
        continue
      }
      if (kind === 'recorded') {
        const rec = shift(c, date, { r, inAt: sastAt(date, '09:00'), outAt: sastAt(date, '16:00'), notes: 'Recorded by Tech Champion', report: false })
        t.attendance_corrections.push({
          id: id('cor'), attendance_id: rec.id, candidate_id: c.id, break_type: null, before: null,
          after: { check_in_at: rec.check_in_at, check_out_at: rec.check_out_at, work_mode: rec.work_mode },
          reason: 'Phone battery died before clock-in; confirmed attendance at stand-up', corrected_by: DEMO_MENTOR_ID, created_at: sastAt(date, '16:40'),
        })
        notify(c.id, 'Attendance corrected', `Your shift for ${formatDayLong(date)} was corrected by your Tech Champion.`, '/candidate/shifts', sastAt(date, '16:40'), true)
        continue
      }
      if (kind === 'rejected-wfh') {
        wfh(c, date, 'rejected', { reason: 'Family responsibility', details: 'Need to wait for a delivery at home',
          comment: 'We have an in-person team workshop that day. Please come into the office.' })
        notify(c.id, 'WFH request rejected', `Your request for ${formatDayLong(date)} was rejected: We have an in-person team workshop that day.`, '/candidate/wfh', sastAt(addDays(date, -1), '18:15'), true)
        typicalDay(c, date, 40, 'office')
        continue
      }
      const rec = typicalDay(c, date, r)
      if (!rec) continue
      if (rec.work_mode === 'wfh') {
        wfh(c, date, 'approved', { reason: REASONS[r % 3], comment: r % 2 ? 'Approved. Please stay reachable on chat.' : null })
        if (c.id === ayanda.id) notify(c.id, 'WFH request approved', `Your request for ${formatDayLong(date)} was approved.`, '/candidate/wfh', sastAt(addDays(date, -1), '18:15'), true)
      }
      if (kind === 'corrected') {
        const before = { check_in_at: rec.check_in_at, check_out_at: null, work_mode: rec.work_mode }
        rec.check_out_at = sastAt(date, '16:05')
        t.attendance_corrections.push({
          id: id('cor'), attendance_id: rec.id, candidate_id: c.id, break_type: null, before,
          after: { check_in_at: rec.check_in_at, check_out_at: rec.check_out_at, work_mode: rec.work_mode },
          reason: 'Forgot to clock out; left with the group at 16:05', corrected_by: DEMO_MENTOR_ID, created_at: sastAt(addDays(date, 1), '09:20'),
        })
        notify(c.id, 'Attendance corrected', `Your shift for ${formatDayLong(date)} was corrected by your Tech Champion: Forgot to clock out; left with the group at 16:05`, '/candidate/shifts', sastAt(addDays(date, 1), '09:20'))
      }
      // Flags the database would have raised for the Tech Champion.
      if (r % 7 === 0 && r % 13 !== 0 && rec.check_out_at && date >= history[4])
        notify(DEMO_MENTOR_ID, 'Tea break over allowance', `${c.full_name} took a ${15 + 12}-minute tea break (allowed 15). Flagged for your review.`, `/mentor/shifts/${c.id}?date=${date}`, sastAt(date, '11:00'), date < history[1])
    }
  }

  // ── Today: live states for the Tech Champion monitor (only events before "now" are kept).
  if (!isWeekend(today)) {
    const d = today
    wfh(ayanda, d, 'approved', { reason: 'Medical appointment', details: 'Clinic check-up at 08:00, working from home afterwards', submitted_at: sastAt(addDays(d, -2), '16:10') })
    const late = shift(sipho, d, { inAt: sastAt(d, '09:14'), notes: 'Train delayed', tea: [sastAt(d, '10:33'), sastAt(d, '10:48')], lunch: [sastAt(d, '12:04'), sastAt(d, '13:03')], outAt: sastAt(d, '16:10'), r: 11 })
    if (late) notify(DEMO_MENTOR_ID, 'Late clock-in flagged', `${sipho.full_name} clocked in at 09:14 (scheduled 09:00). Flagged for your review.`, `/mentor/shifts/${sipho.id}?date=${d}`, late.check_in_at)
    shift(naledi, d, { inAt: sastAt(d, '08:52'), tea: [sastAt(d, '10:30'), sastAt(d, '10:45')], lunch: [sastAt(d, '12:00'), sastAt(d, '13:00')], outAt: sastAt(d, '16:02'), r: 22 })
    wfh(kagiso, d, 'approved', { reason: 'Transport disruption', submitted_at: sastAt(addDays(d, -1), '07:40') })
    shift(kagiso, d, { mode: 'wfh', inAt: sastAt(d, '08:49'), tea: [sastAt(d, '10:29'), sastAt(d, '10:46')], lunch: [sastAt(d, '12:10'), sastAt(d, '13:15')], outAt: sastAt(d, '16:05'), r: 33 })
    const earlyOut = shift(ruan, d, { inAt: sastAt(d, '08:58'), tea: [sastAt(d, '10:31'), sastAt(d, '10:45')], lunch: [sastAt(d, '12:01'), sastAt(d, '12:58')], outAt: sastAt(d, '14:30'), notes: 'Leaving early for a clinic appointment', r: 44 })
    if (earlyOut?.check_out_at) notify(DEMO_MENTOR_ID, 'Early clock-out flagged', `${ruan.full_name} clocked out at 14:30 (scheduled 16:00). Flagged for your review.`, `/mentor/shifts/${ruan.id}?date=${d}`, earlyOut.check_out_at)
    shift(fatima, d, { inAt: sastAt(d, '08:55'), tea: [sastAt(d, '10:30'), sastAt(d, '10:44')], lunch: [sastAt(d, '12:00'), sastAt(d, '12:59')], outAt: sastAt(d, '16:01'), r: 55 })
    wfh(thabo, d, 'pending', { reason: 'Transport disruption', details: 'Train service suspended on my line this morning', submitted_at: sastAt(d, '07:05') })
    notify(DEMO_MENTOR_ID, 'New WFH request', `${thabo.full_name} requested WFH for ${formatDayLong(d)}`, '/mentor/wfh', sastAt(d, '07:05'))
    shift(thabo, d, { mode: 'wfh', inAt: sastAt(d, '09:03'), tea: [sastAt(d, '10:35'), sastAt(d, '10:50')], lunch: [sastAt(d, '12:00'), sastAt(d, '13:00')], outAt: sastAt(d, '16:00'), r: 66 })
    // Zanele has not clocked in today.
  }

  // ── Upcoming WFH requests: the Tech Champion's queue and the candidate's pending request.
  const ahead = weekdaysAfter(today, 4)
  const pending = [
    [ayanda, ahead[0], 'Home internet installation', 'Technician booked between 10:00 and 12:00'],
    [naledi, ahead[0], 'Medical appointment', 'Specialist follow-up at 09:30'],
    [ruan, ahead[1], 'Family responsibility', 'Collecting my younger brother from school at 13:00'],
    [fatima, ahead[2], 'Other', 'Water outage notice for our building from 08:00 to 15:00'],
  ]
  for (const [c, date, reason, details] of pending) {
    const submitted = sastAt(addDays(today, -1), '15:30', c.bias + 10)
    wfh(c, date, 'pending', { reason, details, submitted_at: submitted })
    notify(DEMO_MENTOR_ID, 'New WFH request', `${c.full_name} requested WFH for ${formatDayLong(date)}`, '/mentor/wfh', submitted)
  }
  wfh(kagiso, ahead[3], 'approved', { reason: 'Medical appointment', submitted_at: sastAt(addDays(today, -2), '12:00'), reviewed_at: sastAt(addDays(today, -2), '14:00'), comment: 'Approved. Hope it goes well.' })

  // ── Tech Champion reviews: daily exception notes and last week's weekly reviews.
  const lastMonday = addDays(weekStart(today), -7)
  const review = (c, scope, outcome, note, extra = {}) => t.attendance_reviews.push({
    id: id('rev'), candidate_id: c.id, work_date: scope.work_date ?? null, week_start: scope.week_start ?? null, outcome,
    needs_support: Boolean(extra.needs_support), note, follow_up: extra.follow_up ?? null, reviewer_id: DEMO_MENTOR_ID,
    created_at: extra.created_at ?? sastAt(scope.work_date ?? addDays(scope.week_start, 4), '16:30'),
  })
  review(sipho, { work_date: history[3] }, 'noted', 'Late clock-in discussed — train delays on the Southern line.')
  review(sipho, { week_start: lastMonday }, 'follow_up', 'Three late arrivals this week. Agreed to try the earlier train.',
    { needs_support: true, follow_up: 'Check in on transport plan next Monday' })
  review(naledi, { week_start: lastMonday }, 'noted', 'Consistent attendance and detailed progress updates. Great week.')
  review(ruan, { work_date: history[6] }, 'excused', 'Early departure was for a pre-arranged medical appointment.')
  review(kagiso, { work_date: history[9] }, 'noted', 'Long lunch: helped a teammate debug their SQL exercise.')

  return t
}
