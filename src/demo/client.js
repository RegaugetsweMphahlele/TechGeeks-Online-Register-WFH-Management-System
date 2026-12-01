// DemoDataProvider: a local stand-in for the supabase-js client used by src/api/*.
// It implements the subset of the client those modules call — from().select/insert/update with
// PostgREST filters, rpc() and auth — over seeded data kept in localStorage. Views
// (attendance_overview, wfh_overview, correction_overview) and RPCs mirror the SQL in
// supabase/migrations, including RLS visibility and the same error codes/messages, so every page
// runs unchanged. It never talks to the network.
import { addDays, formatDayLong, formatTime, isWeekend, sastToday } from '../lib/time.js'
import { exitDemo } from './mode.js'
import { createSeed, DEMO_CANDIDATE_ID, DEMO_MENTOR_ID } from './seed.js'

export const STORE_KEY = 'capaciti-demo-data-v1'
const LEARNING_PREFIX = 'capaciti-learning-demo' // Candidate Learning Progress keeps its own local data

const ms = (ts) => new Date(ts).getTime()
const uuid = () => globalThis.crypto?.randomUUID?.() ?? `demo-${Date.now()}-${Math.random().toString(36).slice(2)}`
const fail = (message, code = 'P0001') => Object.assign(new Error(message), { code })
const defined = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined))
const clean = (s) => (s == null ? null : String(s).trim() || null)

// ─────────────────────────────────────────────────────────────── store
function load(now) {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY))
    // A new day gets fresh sample data, so the demo always looks current.
    if (saved?.seededFor === sastToday(now) && saved.tables) return saved
  } catch { /* corrupt or blocked storage → reseed */ }
  return { seededFor: sastToday(now), tables: createSeed(now) }
}

export function resetDemoData() {
  try {
    localStorage.removeItem(STORE_KEY)
    const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i))
    for (const k of keys) if (k?.startsWith(LEARNING_PREFIX)) localStorage.removeItem(k)
  } catch { /* nothing persisted */ }
}

// ─────────────────────────────────────────────────────────────── query builder
const OPS = {
  eq: (a, b) => a === b,
  neq: (a, b) => a !== b,
  gte: (a, b) => a != null && cmp(a, b) >= 0,
  lte: (a, b) => a != null && cmp(a, b) <= 0,
  in: (a, b) => b.includes(a),
  is: (a, b) => (a ?? null) === b,
  ilike: (a, b) => a != null && new RegExp(`^${b.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replaceAll('*', '.*').replaceAll('%', '.*')}$`, 'i').test(a),
}
// Timestamps compare as instants (filters may use +02:00 offsets); dates/text compare as strings.
function cmp(a, b) {
  if (typeof a === 'string' && typeof b === 'string' && a.includes('T') && b.includes('T')) return ms(a) - ms(b)
  return a < b ? -1 : a > b ? 1 : 0
}

class Query {
  constructor(client, table) {
    Object.assign(this, { client, table, filters: [], orders: [], action: 'select', opts: {}, wantRows: true })
  }
  select(_cols, opts = {}) {
    if (this.action === 'select') this.opts = opts
    else this.wantRows = true // insert/update … .select() returns the rows
    return this
  }
  // undefined fields are dropped, as they are when supabase-js serialises the body to JSON
  insert(values) { return Object.assign(this, { action: 'insert', values: defined(values), wantRows: false }) }
  update(values) { return Object.assign(this, { action: 'update', values: defined(values), wantRows: false }) }
  #f(fn) { this.filters.push(fn); return this }
  eq(c, v) { return this.#f((r) => OPS.eq(r[c], v)) }
  neq(c, v) { return this.#f((r) => OPS.neq(r[c], v)) }
  gte(c, v) { return this.#f((r) => OPS.gte(r[c], v)) }
  lte(c, v) { return this.#f((r) => OPS.lte(r[c], v)) }
  in(c, v) { return this.#f((r) => OPS.in(r[c], v)) }
  is(c, v) { return this.#f((r) => OPS.is(r[c], v)) }
  not(c, op, v) { return this.#f((r) => !OPS[op](r[c], v)) }
  /** PostgREST `or`: 'col.op.value,col.op.value' */
  or(expr) {
    const parts = expr.split(',').map((p) => { const [c, op, ...v] = p.split('.'); return [c, op, v.join('.')] })
    return this.#f((r) => parts.some(([c, op, v]) => OPS[op](r[c], v)))
  }
  order(col, { ascending = true } = {}) { this.orders.push([col, ascending]); return this }
  range(from, to) { this.slice = [from, to + 1]; return this }
  limit(n) { this.slice = [0, n]; return this }
  single() { this.one = 'single'; return this }
  maybeSingle() { this.one = 'maybe'; return this }
  then(resolve, reject) {
    let result
    try { result = this.client.execute(this) } catch (e) { result = { data: null, error: { message: e.message, code: e.code ?? 'P0001' }, count: null } }
    return Promise.resolve(result).then(resolve, reject)
  }
}

function sortRows(rows, orders) {
  return rows.sort((x, y) => {
    for (const [c, asc] of orders) {
      const a = x[c] ?? null, b = y[c] ?? null
      if (a === b) continue
      if (a === null) return asc ? 1 : -1 // Postgres: NULLS LAST ascending, NULLS FIRST descending
      if (b === null) return asc ? -1 : 1
      const d = cmp(a, b)
      if (d) return asc ? d : -d
    }
    return 0
  })
}

function shape(rows, q) {
  if (q.one) {
    if (rows.length > 1 || (q.one === 'single' && rows.length === 0))
      return { data: null, error: { message: 'JSON object requested, multiple (or no) rows returned', code: 'PGRST116' }, count: null }
    return { data: rows[0] ?? null, error: null, count: null }
  }
  return { data: rows, error: null, count: null }
}

// ─────────────────────────────────────────────────────────────── client
export function createDemoClient({ role = 'candidate', now = () => new Date() } = {}) {
  const state = load(now())
  const T = state.tables
  const uid = role === 'mentor' ? DEMO_MENTOR_ID : DEMO_CANDIDATE_ID
  const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)) } catch { /* in-memory only */ } }
  save()

  const today = () => sastToday(now())
  const nowIso = () => now().toISOString()
  const sched = () => T.shift_schedule[0]
  const sastAt = (date, time) => new Date(`${date}T${time.slice(0, 5)}:00+02:00`).toISOString()
  const profile = (id) => T.profiles.find((p) => p.id === id)
  const me = () => profile(uid)

  // ── RLS (mirrors the policies in the migrations)
  const isMyCandidate = (id) => me().role === 'mentor' && me().status === 'active' && profile(id)?.mentor_id === uid
  const ownOrMine = (r) => r.candidate_id === uid || isMyCandidate(r.candidate_id)
  const VISIBLE = {
    profiles: (r) => r.id === uid || r.id === me().mentor_id || isMyCandidate(r.id),
    notifications: (r) => r.user_id === uid,
    attendance_reviews: (r) => isMyCandidate(r.candidate_id), // staff notes stay with staff
    shift_schedule: () => true,
  }
  const visible = (table) => VISIBLE[table] ?? ownOrMine

  // ── Views (mirror the SQL definitions)
  function attendanceOverview(a) {
    const p = profile(a.candidate_id), s = sched(), past = a.attendance_date < today()
    const breaks = T.shift_breaks.filter((b) => b.attendance_id === a.id)
    const tea = breaks.find((b) => b.break_type === 'tea'), lunch = breaks.find((b) => b.break_type === 'lunch')
    const secs = (b) => (b?.ended_at ? (ms(b.ended_at) - ms(b.started_at)) / 1000 : null)
    const excessive = (b) => Boolean(b?.ended_at && secs(b) > (ms(b.scheduled_end) - ms(b.scheduled_start)) / 1000 + s.break_grace_minutes * 60)
    const breakSecs = breaks.reduce((t, b) => t + (secs(b) ?? 0), 0)
    const open = breaks.find((b) => !b.ended_at)?.break_type ?? null
    const shiftSecs = a.check_out_at ? (ms(a.check_out_at) - ms(a.check_in_at)) / 1000 : null
    const round = (v, d = 0) => (v == null ? null : Math.round(v * 10 ** d) / 10 ** d)
    const done = Boolean(a.check_out_at) || past
    return {
      ...a, full_name: p.full_name, candidate_identifier: p.candidate_identifier, cohort: p.cohort, mentor_id: p.mentor_id,
      hours: round(shiftSecs && shiftSecs / 3600, 2),
      wfh_approved: T.wfh_requests.some((w) => w.candidate_id === a.candidate_id && w.requested_date === a.attendance_date && w.status === 'approved'),
      shift_status: a.check_out_at ? 'clocked_out' : past ? 'incomplete' : open ? 'on_break' : 'working',
      late: Math.floor(ms(a.check_in_at) / 6e4) * 6e4 > ms(a.scheduled_start) + s.late_grace_minutes * 6e4,
      early_departure: a.check_out_at ? ms(a.check_out_at) < ms(a.scheduled_end) : null,
      elapsed_minutes: round(shiftSecs && shiftSecs / 60),
      break_minutes: round(breakSecs / 60),
      net_minutes: round(shiftSecs && (shiftSecs - breakSecs) / 60),
      open_break: open,
      break_incomplete: Boolean(open) && past,
      tea_started_at: tea?.started_at ?? null, tea_ended_at: tea?.ended_at ?? null, tea_minutes: round(secs(tea) && secs(tea) / 60), tea_excessive: excessive(tea),
      lunch_started_at: lunch?.started_at ?? null, lunch_ended_at: lunch?.ended_at ?? null, lunch_minutes: round(secs(lunch) && secs(lunch) / 60), lunch_excessive: excessive(lunch),
      tea_missed: !tea && done,
      lunch_missed: !lunch && done,
      break_off_schedule: breaks.some((b) => ms(b.started_at) < ms(b.scheduled_start) - s.break_window_minutes * 6e4 || ms(b.started_at) > ms(b.scheduled_end)),
      corrected: T.attendance_corrections.some((c) => c.attendance_id === a.id),
      report_submitted: T.progress_reports.some((r) => r.candidate_id === a.candidate_id && r.report_date === a.attendance_date),
    }
  }
  const VIEWS = {
    attendance_overview: () => T.attendance_records.filter(ownOrMine).map(attendanceOverview),
    wfh_overview: () => T.wfh_requests.filter(ownOrMine).map((w) => {
      const p = profile(w.candidate_id)
      return { ...w, full_name: p.full_name, candidate_identifier: p.candidate_identifier, cohort: p.cohort, mentor_id: p.mentor_id,
        reviewer_name: profile(w.reviewed_by)?.full_name ?? null }
    }),
    correction_overview: () => T.attendance_corrections.filter(ownOrMine).map((c) => ({
      ...c, attendance_date: T.attendance_records.find((a) => a.id === c.attendance_id)?.attendance_date,
      corrected_by_name: profile(c.corrected_by)?.full_name ?? null,
    })),
  }

  // ── Direct writes allowed by the grants + RLS: own profile name/phone, own notifications' read_at, reviews.
  const WRITABLE = {
    profiles: { cols: ['full_name', 'phone'], check: (r) => r.id === uid },
    notifications: { cols: ['read_at'], check: (r) => r.user_id === uid },
  }
  function checkConstraints(table, r) {
    const bad = (cond) => { if (cond) throw fail('new row violates check constraint', '23514') }
    if (table === 'profiles') {
      bad(r.full_name.trim().length < 2 || r.full_name.trim().length > 120)
      bad(r.phone != null && !/^[0-9 +()-]{7,20}$/.test(r.phone))
    }
    if (table === 'attendance_reviews') {
      bad(!r.note || r.note.trim().length < 3 || r.note.length > 2000 || (r.follow_up?.length ?? 0) > 1000)
      bad((r.work_date == null) === (r.week_start == null))
      bad(r.week_start != null && new Date(`${r.week_start}T12:00:00Z`).getUTCDay() !== 1)
      bad(!['noted', 'excused', 'follow_up', 'confirmed_violation'].includes(r.outcome))
    }
  }

  function execute(q) {
    const { table } = q
    const match = (r) => q.filters.every((f) => f(r))

    if (q.action === 'insert') {
      if (table !== 'attendance_reviews') throw fail('permission denied for table ' + table, '42501')
      const row = { id: uuid(), outcome: 'noted', needs_support: false, follow_up: null, ...q.values, reviewer_id: uid, created_at: nowIso() }
      if (!isMyCandidate(row.candidate_id)) throw fail('new row violates row-level security policy', '42501')
      checkConstraints(table, row)
      T.attendance_reviews.push(row)
      save()
      return q.wantRows ? shape([structuredClone(row)], q) : { data: null, error: null, count: null }
    }

    if (q.action === 'update') {
      const rule = WRITABLE[table]
      if (!rule || Object.keys(q.values).some((k) => !rule.cols.includes(k))) throw fail('permission denied for table ' + table, '42501')
      const targets = T[table].filter((r) => visible(table)(r) && rule.check(r) && match(r))
      for (const r of targets) {
        const next = { ...r, ...q.values, ...('updated_at' in r && { updated_at: nowIso() }) }
        checkConstraints(table, next)
        Object.assign(r, next)
      }
      save()
      return q.wantRows ? shape(structuredClone(targets), q) : { data: null, error: null, count: null }
    }

    const source = VIEWS[table] ? VIEWS[table]() : (T[table] ?? []).filter(visible(table))
    const rows = sortRows(source.filter(match), q.orders)
    const count = q.opts.count ? rows.length : null
    if (q.opts.head) return { data: null, error: null, count }
    const page = q.slice ? rows.slice(...q.slice) : rows
    return { ...shape(structuredClone(page), q), count }
  }

  // ── RPCs (mirror the SECURITY DEFINER functions; messages/codes match so friendlyError behaves the same)
  const requireRole = (r, msg) => { if (me().role !== r || me().status !== 'active') throw fail(msg, '42501') }
  const todayShift = () => T.attendance_records.find((a) => a.candidate_id === uid && a.attendance_date === today())
  const notify = (user_id, title, body, link) =>
    T.notifications.push({ id: uuid(), user_id, title, body, link, read_at: null, created_at: nowIso() })
  const notifyMentor = (candidateId, title, body, link) => {
    const c = profile(candidateId)
    if (c?.mentor_id) notify(c.mentor_id, title, `${c.full_name} ${body}`, link)
  }
  const shiftLink = (c, d) => `/mentor/shifts/${c}?date=${d}`
  const minutes = (a, b) => Math.round((ms(b) - ms(a)) / 6e4)
  const correctionReason = (r) => {
    const s = (r ?? '').trim()
    if (s.length < 5) throw fail('Give a reason for the correction (5+ characters)')
    if (s.length > 1000) throw fail('Keep the reason under 1000 characters')
    return s
  }
  const breakWindow = (date, type) => {
    const s = sched()
    return { scheduled_start: sastAt(date, s[`${type}_start`]), scheduled_end: sastAt(date, s[`${type}_end`]) }
  }
  const checkCoords = (lat, lng) => {
    if ((lat == null) !== (lng == null)) throw fail('Both location coordinates are required')
    if (lat != null && (lat < -90 || lat > 90 || lng < -180 || lng > 180)) throw fail('Location coordinates are invalid')
  }

  const RPC = {
    check_in({ p_work_mode, p_location, p_notes, p_latitude, p_longitude, p_address }) {
      requireRole('candidate', 'Only active candidates can register attendance')
      if (p_latitude == null || p_longitude == null) throw fail('Get your current location before checking in')
      checkCoords(p_latitude, p_longitude)
      if ((p_address ?? '').length > 500) throw fail('Location address is too long')
      if (todayShift()) throw fail('You have already checked in today')
      const s = sched(), d = today(), at = nowIso()
      const rec = {
        id: uuid(), candidate_id: uid, attendance_date: d, work_mode: p_work_mode, location_note: clean(p_location), notes: clean(p_notes),
        check_in_at: at, check_out_at: null, location_latitude: p_latitude, location_longitude: p_longitude, location_address: clean(p_address),
        scheduled_start: sastAt(d, s.workday_start), scheduled_end: sastAt(d, s.workday_end), created_at: at, updated_at: at,
      }
      T.attendance_records.push(rec)
      if (Math.floor(ms(at) / 6e4) * 6e4 > ms(rec.scheduled_start) + s.late_grace_minutes * 6e4)
        notifyMentor(uid, 'Late clock-in flagged', `clocked in at ${formatTime(at)} (scheduled ${formatTime(rec.scheduled_start)}). Flagged for your review.`, shiftLink(uid, d))
      return rec
    },
    check_out() {
      requireRole('candidate', 'Only active candidates can register attendance')
      const rec = todayShift()
      if (!rec) throw fail('Check in before checking out')
      if (rec.check_out_at) throw fail('You have already checked out today')
      const open = T.shift_breaks.find((b) => b.attendance_id === rec.id && !b.ended_at)
      if (open) throw fail(`End your ${open.break_type} break before clocking out`)
      rec.check_out_at = rec.updated_at = nowIso()
      if (ms(rec.check_out_at) < ms(rec.scheduled_end))
        notifyMentor(uid, 'Early clock-out flagged', `clocked out at ${formatTime(rec.check_out_at)} (scheduled ${formatTime(rec.scheduled_end)}). Flagged for your review.`, shiftLink(uid, rec.attendance_date))
      return rec
    },
    start_break({ p_type }) {
      requireRole('candidate', 'Only active candidates can record breaks')
      if (!['tea', 'lunch'].includes(p_type)) throw fail('Choose a break type')
      const shift = todayShift()
      if (!shift) throw fail('Clock in before starting a break')
      if (shift.check_out_at) throw fail('You have already clocked out today')
      const breaks = T.shift_breaks.filter((b) => b.attendance_id === shift.id)
      const open = breaks.find((b) => !b.ended_at)
      if (open) throw fail(`End your ${open.break_type} break first`)
      if (breaks.some((b) => b.break_type === p_type)) throw fail(`Your ${p_type} break has already been recorded today`)
      const at = nowIso()
      const rec = { id: uuid(), attendance_id: shift.id, candidate_id: uid, break_type: p_type, started_at: at, ended_at: null,
        ...breakWindow(shift.attendance_date, p_type), created_at: at, updated_at: at }
      T.shift_breaks.push(rec)
      return rec
    },
    end_break() {
      requireRole('candidate', 'Only active candidates can record breaks')
      const shift = todayShift()
      const rec = shift && T.shift_breaks.find((b) => b.attendance_id === shift.id && !b.ended_at)
      if (!rec) {
        if (T.shift_breaks.some((b) => b.candidate_id === uid && !b.ended_at))
          throw fail('A break from an earlier day is still open. Ask your Tech Champion to resolve it.')
        throw fail('You have no active break to end')
      }
      rec.ended_at = rec.updated_at = nowIso()
      const took = minutes(rec.started_at, rec.ended_at), allowed = minutes(rec.scheduled_start, rec.scheduled_end)
      if (took > allowed + sched().break_grace_minutes)
        notifyMentor(uid, `${rec.break_type[0].toUpperCase()}${rec.break_type.slice(1)} break over allowance`,
          `took a ${took}-minute ${rec.break_type} break (allowed ${allowed}). Flagged for your review.`, shiftLink(uid, shift.attendance_date))
      return rec
    },
    submit_progress_report({ p_tasks, p_learning, p_deliverables, p_challenges, p_support, p_next_plan }) {
      requireRole('candidate', 'Only active candidates can submit progress updates')
      if (!todayShift()) throw fail('Clock in before submitting your daily progress update')
      if ((p_tasks ?? '').trim().length < 3) throw fail('Describe the tasks you completed')
      const fields = { tasks_completed: p_tasks.trim(), learning: clean(p_learning), deliverables: clean(p_deliverables),
        challenges: clean(p_challenges), support_needed: clean(p_support), next_day_plan: clean(p_next_plan) }
      let rec = T.progress_reports.find((r) => r.candidate_id === uid && r.report_date === today())
      if (rec) Object.assign(rec, fields, { updated_at: nowIso() })
      else T.progress_reports.push(rec = { id: uuid(), candidate_id: uid, report_date: today(), ...fields, submitted_at: nowIso(), updated_at: nowIso() })
      return rec
    },
    submit_wfh_request({ p_date, p_reason, p_details, p_latitude, p_longitude, p_address }) {
      requireRole('candidate', 'Only active candidates can request WFH')
      if (!p_date || p_date < today()) throw fail('Choose today or a future date')
      if (p_date > addDays(today(), 90)) throw fail('Requests can be made up to 90 days ahead')
      if (isWeekend(p_date)) throw fail('WFH requests are for weekdays only')
      checkCoords(p_latitude, p_longitude)
      if ((p_address ?? '').length > 500) throw fail('Location address is too long')
      const REASONS = ['Transport disruption', 'Medical appointment', 'Family responsibility', 'Home internet installation', 'Other']
      if (!REASONS.includes(p_reason) || (p_reason === 'Other' && (p_details ?? '').trim().length < 5) || (p_details ?? '').length > 1000)
        throw fail('new row violates check constraint', '23514')
      if (T.wfh_requests.some((w) => w.candidate_id === uid && w.requested_date === p_date && w.status !== 'rejected'))
        throw fail('You already have a pending or approved request for that date')
      const at = nowIso()
      const rec = { id: uuid(), candidate_id: uid, requested_date: p_date, reason: p_reason, details: clean(p_details), status: 'pending',
        submitted_at: at, reviewed_by: null, reviewed_at: null, decision_comment: null,
        location_latitude: p_latitude ?? null, location_longitude: p_longitude ?? null, location_address: clean(p_address), created_at: at, updated_at: at }
      T.wfh_requests.push(rec)
      if (me().mentor_id) notify(me().mentor_id, 'New WFH request', `${me().full_name} requested WFH for ${formatDayLong(p_date)}`, '/mentor/wfh')
      return rec
    },
    decide_wfh_request({ p_id, p_decision, p_comment }) {
      if (!['approved', 'rejected'].includes(p_decision)) throw fail('Decision must be approved or rejected')
      if (p_decision === 'rejected' && (p_comment ?? '').trim().length < 3) throw fail('A reason is required when rejecting')
      const rec = T.wfh_requests.find((w) => w.id === p_id && isMyCandidate(w.candidate_id))
      if (!rec) throw fail('Request not found or not assigned to you', '42501')
      if (rec.status !== 'pending') throw fail('This request has already been decided')
      Object.assign(rec, { status: p_decision, reviewed_by: uid, reviewed_at: nowIso(), decision_comment: clean(p_comment), updated_at: nowIso() })
      notify(rec.candidate_id, `WFH request ${p_decision}`,
        `Your request for ${formatDayLong(rec.requested_date)} was ${p_decision}${rec.decision_comment ? `: ${rec.decision_comment}` : '.'}`, '/candidate/wfh')
      return rec
    },
    correct_shift({ p_candidate, p_date, p_check_in_at, p_check_out_at, p_reason, p_work_mode }) {
      if (!isMyCandidate(p_candidate)) throw fail('Candidate not found or not assigned to you', '42501')
      const why = correctionReason(p_reason)
      if (!p_date || p_date > today()) throw fail('Choose today or an earlier date')
      if (!p_check_in_at) throw fail('Clock-in time is required')
      if (sastToday(new Date(p_check_in_at)) !== p_date) throw fail('Clock-in must be on the selected working date')
      if (Math.max(ms(p_check_in_at), p_check_out_at ? ms(p_check_out_at) : 0) > now().getTime()) throw fail('Times cannot be in the future')
      if (p_check_out_at && ms(p_check_out_at) <= ms(p_check_in_at)) throw fail('Clock-out must be after clock-in')
      if (p_check_out_at && ms(p_check_out_at) > ms(p_check_in_at) + 864e5) throw fail('A shift cannot be longer than 24 hours')
      let rec = T.attendance_records.find((a) => a.candidate_id === p_candidate && a.attendance_date === p_date)
      const prev = rec && { check_in_at: rec.check_in_at, check_out_at: rec.check_out_at, work_mode: rec.work_mode }
      if (rec) {
        const end = p_check_out_at ? ms(p_check_out_at) : Infinity
        if (T.shift_breaks.some((b) => b.attendance_id === rec.id && (ms(b.started_at) < ms(p_check_in_at) || (b.ended_at ? ms(b.ended_at) : Infinity) > end)))
          throw fail('Breaks must fall within the shift. Resolve open or conflicting breaks first')
        Object.assign(rec, { check_in_at: p_check_in_at, check_out_at: p_check_out_at || null, work_mode: p_work_mode || rec.work_mode, updated_at: nowIso() })
      } else {
        if (!p_work_mode) throw fail('Choose a work mode for the new shift')
        const s = sched()
        rec = { id: uuid(), candidate_id: p_candidate, attendance_date: p_date, work_mode: p_work_mode, location_note: null, notes: 'Recorded by Tech Champion',
          check_in_at: p_check_in_at, check_out_at: p_check_out_at || null, location_latitude: null, location_longitude: null, location_address: null,
          scheduled_start: sastAt(p_date, s.workday_start), scheduled_end: sastAt(p_date, s.workday_end), created_at: nowIso(), updated_at: nowIso() }
        T.attendance_records.push(rec)
      }
      T.attendance_corrections.push({ id: uuid(), attendance_id: rec.id, candidate_id: p_candidate, break_type: null, before: prev ?? null,
        after: { check_in_at: rec.check_in_at, check_out_at: rec.check_out_at, work_mode: rec.work_mode }, reason: why, corrected_by: uid, created_at: nowIso() })
      notify(p_candidate, 'Attendance corrected', `Your shift for ${formatDayLong(p_date)} was corrected by your Tech Champion: ${why}`, '/candidate/shifts')
      return rec
    },
    correct_break({ p_attendance_id, p_type, p_started_at, p_ended_at, p_reason }) {
      const shift = T.attendance_records.find((a) => a.id === p_attendance_id)
      if (!shift || !isMyCandidate(shift.candidate_id)) throw fail('Shift not found or not assigned to you', '42501')
      const why = correctionReason(p_reason)
      if (!['tea', 'lunch'].includes(p_type)) throw fail('Choose a break type')
      if (!p_started_at || !p_ended_at) throw fail('Break start and end times are required')
      if (ms(p_ended_at) <= ms(p_started_at)) throw fail('A break must end after it starts')
      if (ms(p_ended_at) > now().getTime()) throw fail('Times cannot be in the future')
      if (ms(p_started_at) < ms(shift.check_in_at) || ms(p_ended_at) > (shift.check_out_at ? ms(shift.check_out_at) : Infinity))
        throw fail("The break must fall within the shift's clock-in and clock-out times")
      if (T.shift_breaks.some((b) => b.attendance_id === shift.id && b.break_type !== p_type &&
          ms(b.started_at) < ms(p_ended_at) && (b.ended_at ? ms(b.ended_at) : Infinity) > ms(p_started_at)))
        throw fail('The break overlaps the other break')
      let rec = T.shift_breaks.find((b) => b.attendance_id === shift.id && b.break_type === p_type)
      const prev = rec && { started_at: rec.started_at, ended_at: rec.ended_at }
      if (rec) Object.assign(rec, { started_at: p_started_at, ended_at: p_ended_at, updated_at: nowIso() })
      else T.shift_breaks.push(rec = { id: uuid(), attendance_id: shift.id, candidate_id: shift.candidate_id, break_type: p_type,
        started_at: p_started_at, ended_at: p_ended_at, ...breakWindow(shift.attendance_date, p_type), created_at: nowIso(), updated_at: nowIso() })
      T.attendance_corrections.push({ id: uuid(), attendance_id: shift.id, candidate_id: shift.candidate_id, break_type: p_type, before: prev ?? null,
        after: { started_at: rec.started_at, ended_at: rec.ended_at }, reason: why, corrected_by: uid, created_at: nowIso() })
      notify(shift.candidate_id, 'Attendance corrected',
        `Your ${p_type} break on ${formatDayLong(shift.attendance_date)} was corrected by your Tech Champion: ${why}`, '/candidate/shifts')
      return rec
    },
  }

  const session = { user: { id: uid, email: me().email }, access_token: 'demo', demo: true }
  const notAvailable = async () => ({ data: null, error: { message: 'Not available in Demo Mode', status: 400 } })

  return {
    demo: true,
    from: (table) => new Query({ execute }, table),
    rpc(name, args = {}) {
      return new Query({
        execute: (q) => {
          if (!RPC[name]) throw fail(`function ${name} does not exist`, '42883')
          const row = RPC[name](args)
          save()
          return shape([structuredClone(row)], q)
        },
      }, name)
    },
    auth: {
      getSession: async () => ({ data: { session }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signOut: async () => { exitDemo(); return { error: null } }, // leaving the demo = back to the login screen
      signInWithPassword: notAvailable,
      resetPasswordForEmail: notAvailable,
      updateUser: notAvailable,
    },
  }
}
