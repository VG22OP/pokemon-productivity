import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { computeAnalytics, buildHeatmap, bestWeekMinutes, heatLevel, minutesByDay, localDayKey, HEAT_LEVELS, formatTotalTime, focusByHour, minutesInWeek } from '../src/data/analytics.js'
import { LEAGUES, earnedLeagues, leagueFor, nextLeague, leagueUp } from '../src/data/leagues.js'
import { shareText } from '../src/logic/share.js'
import { MOVES, MOVESETS, ATTACK_KINDS, IMPACT_MARKS, moveFor, slug } from '../src/data/moves.js'
import { REGIONS } from '../src/data/pokemon.js'

// local-time helper so the tests hold in any timezone
const at = (y, m, d, h = 10) => Date.UTC(y, m - 1, d, h) - 330 * 60000 // h o'clock Indian time
const NOW = at(2026, 10, 23, 15) // a Friday
const focus = (t, minutes = 25) => ({ t, kind: 'focus', minutes })

test('weekly average focus = last 7 days (today included) divided by 7, from real sessions only', () => {
  const log = [focus(at(2026, 10, 23), 30), focus(at(2026, 10, 22), 40), focus(at(2026, 10, 20), 30), focus(at(2026, 10, 10), 600) /* older than 7 days */]
  const a = computeAnalytics(log, NOW)
  assert.equal(a.lastSevenDays, 100)
  assert.equal(a.weeklyAverage, 14) // 100 / 7 = 14.28
  assert.equal(computeAnalytics([], NOW).weeklyAverage, 0)
})

test('Best Time to Focus is gone; Streak and Total Focus inputs remain', () => {
  const a = computeAnalytics([focus(at(2026, 10, 23), 25), focus(at(2026, 10, 22), 60)], NOW)
  assert.equal('bestTime' in a, false)
  assert.equal(a.totalMinutes, 85)
})

test('heatmap: every cell is the sum of recorded sessions for that local date', () => {
  const log = [focus(at(2026, 10, 23, 9), 25), focus(at(2026, 10, 23, 18), 50), focus(at(2026, 10, 21), 10), { t: at(2026, 10, 22), kind: 'task' }, { t: at(2026, 10, 22), kind: 'quit' }]
  const hm = buildHeatmap(log, NOW)
  const cells = hm.weeks.flat()
  const cell = (key) => cells.find((c) => c.key === key)
  assert.equal(cell('2026-10-23').minutes, 75)
  assert.equal(cell('2026-10-21').minutes, 10)
  assert.equal(cell('2026-10-22').minutes, 0, 'tasks and quits are not focus')
  assert.equal(cell('2026-10-22').level, 0)
  assert.equal(hm.totalMinutes, 85)
  assert.equal(hm.activeDays, 2)
  assert.equal(cells.filter((c) => c.minutes > 0).length, 2, 'no other cell has any colour')
})

test('heatmap shape: 17 Monday-first weeks ending this week; days after today are empty', () => {
  const hm = buildHeatmap([], NOW)
  assert.equal(hm.weeks.length, 17)
  assert.ok(hm.weeks.every((w) => w.length === 7))
  assert.equal(new Date(hm.weeks[0][0].key + 'T12:00:00').getDay(), 1, 'columns start on Monday')
  const last = hm.weeks.at(-1)
  assert.equal(last[4].key, '2026-10-23') // Friday
  assert.equal(last[4].isToday, true)
  assert.deepEqual(last.map((c) => c.future), [false, false, false, false, false, true, true])
  assert.ok(hm.weeks.flat().every((c) => c.minutes === 0 && c.level === 0), 'an empty log is an empty grid')
  const keys = hm.weeks.flat().map((c) => c.key)
  assert.equal(new Set(keys).size, keys.length)
})

test('heatmap levels follow the legend', () => {
  assert.deepEqual([0, 1, 24, 25, 49, 50, 99, 100, 400].map(heatLevel), [0, 1, 1, 2, 2, 3, 3, 4, 4])
  assert.equal(HEAT_LEVELS.length, 5)
})

test('dates are grouped by local calendar day, not by 24-hour blocks', () => {
  const late = at(2026, 10, 20, 23)
  const early = at(2026, 10, 21, 0)
  const m = minutesByDay([focus(late, 10), focus(early, 20)])
  assert.equal(m.get('2026-10-20'), 10)
  assert.equal(m.get('2026-10-21'), 20)
  assert.equal(localDayKey(at(2026, 1, 5)), '2026-01-05')
})

// ---- leagues ----
test('league thresholds: nine leagues, each harder than the last', () => {
  const cases = [[0, 'Bronze'], [149, 'Bronze'], [150, 'Silver'], [359, 'Silver'], [360, 'Gold'], [599, 'Gold'], [600, 'Platinum'], [899, 'Platinum'], [900, 'Diamond'], [1259, 'Diamond'], [1260, 'Master'], [1679, 'Master'], [1680, 'Grandmaster'], [2159, 'Grandmaster'], [2160, 'Champion'], [2699, 'Champion'], [2700, 'Legend'], [9000, 'Legend']]
  for (const [minutes, name] of cases) assert.equal(leagueFor(minutes).name, name, `${minutes} min`)
  assert.deepEqual(LEAGUES.map((l) => l.min), [0, 150, 360, 600, 900, 1260, 1680, 2160, 2700])
  assert.equal(new Set(LEAGUES.map((l) => l.color)).size, 9, 'every league has its own colour')
  assert.equal(leagueFor(NaN).name, 'Bronze')
  assert.equal(leagueFor(-5).name, 'Bronze')
})
test('next league: how far away and how far along', () => {
  const n = nextLeague(300)
  assert.equal(n.league.name, 'Gold')
  assert.equal(n.remaining, 60)
  assert.ok(Math.abs(n.progress - 150 / 210) < 1e-9)
  assert.equal(nextLeague(2700), null)
})

// ---- moves: the label and the animation come from one table ----
test('every moveset entry exists and shows an effect the renderer has', () => {
  const types = new Set(REGIONS.flatMap((r) => r.starters.map((l) => l.type)))
  for (const type of types) {
    assert.ok(MOVESETS[type], `${type} has no moveset`)
    assert.equal(MOVESETS[type].length, 3, `${type} needs one move per stage`)
  }
  for (const [id, m] of Object.entries(MOVES)) {
    assert.equal(id, slug(m.name), `${m.name}: id comes from the name`)
    assert.ok(ATTACK_KINDS.includes(m.fx.kind), `${m.name} -> unknown effect ${m.fx.kind}`)
    if (m.fx.kind === 'lunge') assert.ok(IMPACT_MARKS.includes(m.fx.mark), `${m.name} lunge needs a mark`)
    assert.ok(MOVESETS[m.type].includes(id), `${m.name} is listed in its type's moveset`)
  }
})

test('the effect renderer has exactly the kinds the move table can ask for', () => {
  const text = readFileSync(new URL('../src/components/pokemon/attackKinds.js', import.meta.url), 'utf8')
  const drawn = [...text.matchAll(/^\s+(\w+): \(p\) =>/gm)].map((m) => m[1]).sort()
  assert.deepEqual(drawn, [...ATTACK_KINDS].sort())
  const used = new Set(Object.values(MOVES).map((m) => m.fx.kind))
  for (const kind of ATTACK_KINDS) assert.ok(used.has(kind), `no move uses the ${kind} effect`)
})

test('the moves the brief names get the matching effect', () => {
  const kind = (name) => MOVES[slug(name)].fx.kind
  assert.equal(kind('Vine Whip'), 'whip')
  assert.equal(kind('Razor Leaf'), 'leaves')
  assert.equal(kind('Ember'), 'orbs')
  assert.equal(kind('Water Gun'), 'stream')
  assert.equal(kind('Thunder Shock'), 'zap')
  assert.equal(kind('Flamethrower'), 'beam')
  assert.equal(moveFor('grass', 0).name, 'Vine Whip')
  assert.equal(moveFor('grass', 1).name, 'Razor Leaf')
  assert.equal(moveFor('grass', 3).name, 'Solar Beam', 'a Mega form uses the last move')
})

test('shields are earned from the best week on record', () => {
  const week = (d) => at(2026, 10, d) // Mon 19 and Mon 12 are different weeks
  const log = [focus(week(12), 200), focus(week(13), 100), focus(week(20), 60)]
  assert.equal(bestWeekMinutes(log), 300)
  assert.deepEqual(earnedLeagues(300).map((l) => l.name), ['Bronze', 'Silver'])
  assert.deepEqual(earnedLeagues(0).map((l) => l.name), ['Bronze'])
  assert.equal(bestWeekMinutes([]), 0)
})

test('days and weeks follow Indian time, whatever the phone timezone', async () => {
  const { dayKey, startOfWeek, shortDate } = await import('../src/data/time.js')
  const { weekBounds } = await import('../server/src/week.ts')
  // 18:40 UTC on Sat 24 Oct is already 00:10 on Sunday 25 Oct in India
  const t = Date.UTC(2026, 9, 24, 18, 40)
  assert.equal(dayKey(t), '2026-10-25')
  assert.equal(shortDate(t), 'Sun 25 Oct')
  assert.equal(dayKey(Date.UTC(2026, 9, 24, 18, 29)), '2026-10-24', 'one minute earlier is still Saturday')
  // the week starts Monday 00:00 IST = Sunday 18:30 UTC, on the server and in the app alike
  const start = startOfWeek(t)
  assert.equal(new Date(start).toISOString(), '2026-10-18T18:30:00.000Z')
  assert.equal(weekBounds(new Date(t)).start.toISOString(), '2026-10-18T18:30:00.000Z')
  assert.equal(weekBounds(new Date(t)).end.toISOString(), '2026-10-25T18:30:00.000Z')
})
test('total time steps up from minutes to hours, days, months and years', () => {
  const H = 60
  const D = 24 * H
  assert.deepEqual([0, 45, 59].map(formatTotalTime), ['0m', '45m', '59m'])
  assert.deepEqual([60, 5 * H + 20, 23 * H + 59].map(formatTotalTime), ['1h', '5h 20m', '23h 59m'])
  assert.deepEqual([D, 3 * D + 4 * H, 29 * D + 23 * H].map(formatTotalTime), ['1d', '3d 4h', '29d 23h'])
  assert.deepEqual([30 * D, 65 * D, 364 * D].map(formatTotalTime), ['1mo', '2mo 5d', '12mo 4d'])
  assert.deepEqual([365 * D, 365 * D + 60 * D, 800 * D].map(formatTotalTime), ['1y', '1y 2mo', '2y 2mo'])
  assert.equal(formatTotalTime(-5), '0m')
  assert.equal(formatTotalTime(NaN), '0m')
})

test('focus by hour: sessions are split across the Indian-time hours they cover', () => {
  const MIN = 60000
  const midnight = Date.UTC(2026, 9, 24) - 330 * MIN // 24 Oct 2026, 00:00 IST
  const at = (h, m = 0) => midnight + (h * 60 + m) * MIN
  const now = at(23)
  const log = [
    { t: at(21, 40), kind: 'focus', minutes: 40 }, // 21:00-21:40
    { t: at(22, 20), kind: 'focus', minutes: 40 }, // 21:40-22:20: 20 min in the 9 PM hour, 20 in the 10 PM hour
    { t: at(9), kind: 'focus', minutes: 10 },
    { t: at(10), kind: 'quit' }, // not focus
    { t: at(-24 * 40), kind: 'focus', minutes: 60 }, // 40 days ago: outside the window
  ]
  const r = focusByHour(log, now)
  assert.equal(r.hours[21], 60)
  assert.equal(r.hours[22], 20)
  assert.equal(r.hours[8], 10) // 08:50-09:00
  assert.equal(r.total, 90)
  assert.equal(r.peak, 21)
  assert.deepEqual(focusByHour([], now), { hours: Array(24).fill(0), total: 0, peak: null, days: 30 })
})
test('one study log: the server record, plus what is not uploaded yet, plus the phone-only entries', async () => {
  const { studyLog } = await import('../src/logic/study.js')
  const local = [
    { t: 1000, kind: 'focus', minutes: 1 }, // the phone's own copy of a session (the server's record wins)
    { t: 2000, kind: 'task' },
    { t: 3000, kind: 'quit' },
  ]
  const server = [
    { id: 'a', minutes: 25, endedAt: new Date(500).toISOString() },
    { id: 'b', minutes: 25, endedAt: new Date(1500).toISOString() },
  ]
  const outbox = [
    { id: 'b', minutes: 25, endedAt: new Date(1500).toISOString() }, // already on the server: counted once
    { id: 'c', minutes: 40, endedAt: new Date(4000).toISOString() }, // not uploaded yet: counted
  ]
  const log = studyLog(local, server, outbox)
  assert.deepEqual(log.filter((e) => e.kind === 'focus').map((e) => e.minutes), [25, 25, 40])
  assert.deepEqual(log.map((e) => e.kind), ['focus', 'focus', 'task', 'quit', 'focus'], 'in time order, tasks and quits kept')
  assert.equal(computeAnalytics(log, 5000).totalMinutes, 90)
  assert.equal(studyLog(local, null, outbox), local, 'before the server answers, the phone log stands in')
})

test('streak counts only days with a finished focus session (IST), and matches the dots', async () => {
  const { streakFrom } = await import('../src/data/analytics.js')
  const NOW_FRI = at(2026, 10, 30, 0) // Fri 00:xx IST
  const log = [
    { t: at(2026, 10, 28, 20), kind: 'task' }, // Wednesday: only a task, not a study day
    { t: at(2026, 10, 29, 22), kind: 'focus', minutes: 1 }, // Thursday
    { t: at(2026, 10, 30, 0), kind: 'focus', minutes: 1 }, // Friday just after midnight
  ]
  assert.deepEqual(streakFrom(log, NOW_FRI + 600000), { current: 2, best: 2 })
  // nothing yet today: yesterday's run still counts until midnight
  assert.equal(streakFrom(log.slice(0, 2), at(2026, 10, 30, 18)).current, 1)
  // a missed day breaks it
  assert.equal(streakFrom(log.slice(0, 2), at(2026, 10, 31, 18)).current, 0)
  const longRun = [20, 21, 22, 25].map((d) => ({ t: at(2026, 10, d, 9), kind: 'focus', minutes: 25 }))
  assert.deepEqual(streakFrom(longRun, at(2026, 10, 25, 20)), { current: 1, best: 3 })
  assert.deepEqual(streakFrom([], NOW_FRI), { current: 0, best: 0 })
})

test('minutes in the current Monday-to-Sunday (IST) week', () => {
  const MIN = 60000
  const monday = Date.UTC(2026, 10, 30) - 330 * MIN // Mon 30 Nov 2026, 00:00 IST
  const log = [
    { t: monday - MIN, kind: 'focus', minutes: 40 }, // Sunday 23:59 IST: last week
    { t: monday + MIN, kind: 'focus', minutes: 25 },
    { t: monday + 3 * 86400000, kind: 'focus', minutes: 50 },
    { t: monday + 3 * 86400000, kind: 'task' },
    { t: monday + 7 * 86400000, kind: 'focus', minutes: 30 }, // next Monday: next week
  ]
  assert.equal(minutesInWeek(log, monday + 4 * 86400000), 75)
  assert.equal(minutesInWeek([], monday), 0)
  assert.equal(computeAnalytics(log, monday + 4 * 86400000).thisWeek, 75, 'the profile uses the same number')
})

test('a league promotion is reported only when the league goes up', () => {
  assert.deepEqual(leagueUp(140, 175).from.key, 'bronze')
  assert.deepEqual(leagueUp(140, 175).to.key, 'silver')
  assert.equal(leagueUp(100, 140), null, 'still Bronze')
  assert.equal(leagueUp(400, 120), null, 'a weekly reset is not a promotion')
  assert.deepEqual([leagueUp(100, 700).from.key, leagueUp(100, 700).to.key], ['bronze', 'platinum'], 'a jump of several leagues')
})

test('share text: board, top three with time and league, my place, the reset', () => {
  const rows = [
    { rank: 1, username: 'misty', minutes: 380 },
    { rank: 2, username: 'brock', minutes: 160 },
    { rank: 3, username: 'ash', minutes: 25 },
    { rank: 4, username: 'gary', minutes: 0 },
  ]
  const text = shareText({ scope: 'friends', rows, me: { rank: 3, username: 'ash', minutes: 25 }, total: 4, resets: 'resets in 2d 5h' })
  assert.equal(
    text,
    [
      'PokeFocus · weekly ranks · Friends',
      '1. @misty · 6h 20m · Gold',
      '2. @brock · 2h 40m · Silver',
      '3. @ash · 25m · Bronze',
      'Me: #3 of 4 · 25m · Bronze',
      'The week resets in 2d 5h. Think you can beat me?',
    ].join('\n'),
  )
  const empty = shareText({ scope: 'global', rows: [{ rank: 1, username: 'gary', minutes: 0 }], me: null, total: 1, resets: null })
  assert.equal(empty, ['PokeFocus · weekly ranks · Everyone', 'Nobody has focused yet this week.', 'Think you can beat me?'].join('\n'))
})
