// Achievements: practical study habits, each in four phases, and a frame for completing all four.
// The tier says how hard it is and sets the frame's material (data/frames.js): bronze (common),
// silver (rare), gold (elite), epic (purple) and shiny (legendary). Every number comes from what the app
// already records (logic/achievements.js works the values out), so nothing here needs saving except
// how far each achievement has got.
//   metric: the value it is measured on · phases: the four targets, easiest first
//   goal(target): what a phase asks for · show(value): the trainer's current value, short
//   frame: the reward for finishing the last phase · icon: Ionicons glyph, also the frame's crest
import { LEAGUES, leagueFor } from './leagues.js'

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const hours = (v) => `${Math.floor(v)} h`
const league = (min) => LEAGUES.find((l) => l.min === min)?.name ?? leagueFor(min).name

export const ACHIEVEMENTS = [
  {
    id: 'showing-up',
    title: 'Showing Up',
    icon: 'calendar',
    tier: 'bronze',
    metric: 'activeDays',
    phases: [3, 7, 14, 30],
    goal: (n) => `Focus on ${n} different days`,
    show: (v) => plural(v, 'day'),
    frame: { id: 'bronze-trailblazer', name: 'Trailblazer' },
  },
  {
    id: 'task-slayer',
    title: 'Task Slayer',
    icon: 'checkmark-done',
    tier: 'bronze',
    metric: 'tasksDone',
    phases: [10, 25, 60, 120],
    goal: (n) => `Finish ${n} tasks`,
    show: (v) => plural(v, 'task'),
    frame: { id: 'bronze-slayer', name: 'Slayer' },
  },
  {
    id: 'collector',
    title: 'Collector',
    icon: 'albums',
    tier: 'silver',
    metric: 'dexForms',
    phases: [6, 15, 30, 50],
    goal: (n) => `Register ${n} forms in the Pokédex`,
    show: (v) => plural(v, 'form'),
    frame: { id: 'silver-collector', name: 'Collector' },
  },
  {
    id: 'unbroken',
    title: 'Unbroken',
    icon: 'flame',
    tier: 'silver',
    metric: 'bestStreak',
    phases: [3, 7, 14, 30],
    goal: (n) => `Keep a ${n}-day streak`,
    show: (v) => `best ${plural(v, 'day')}`,
    frame: { id: 'silver-unbroken', name: 'Unbroken' },
  },
  {
    id: 'marathon',
    title: 'Marathon',
    icon: 'time',
    tier: 'gold',
    metric: 'focusHours',
    phases: [10, 25, 50, 100],
    goal: (n) => `Focus for ${n} hours in total`,
    show: hours,
    frame: { id: 'gold-marathon', name: 'Marathon' },
  },
  {
    id: 'deep-diver',
    title: 'Deep Diver',
    icon: 'water',
    tier: 'gold',
    metric: 'deepSessions',
    phases: [1, 5, 15, 40],
    goal: (n) => `Finish ${plural(n, 'session')} of 50+ minutes`,
    show: (v) => plural(v, 'deep session'),
    frame: { id: 'gold-deep', name: 'Abyss' },
  },
  {
    id: 'evolution-master',
    title: 'Evolution Master',
    icon: 'git-branch',
    tier: 'epic',
    metric: 'linesEvolved',
    phases: [1, 3, 6, 10],
    goal: (n) => `Fully evolve ${plural(n, 'partner')}`,
    show: (v) => plural(v, 'line'),
    frame: { id: 'epic-evolution', name: 'Evolution' },
  },
  {
    id: 'league-climber',
    title: 'League Climber',
    icon: 'shield-half',
    tier: 'epic',
    metric: 'bestWeek',
    phases: [150, 360, 600, 900], // the Silver, Gold, Platinum and Diamond leagues (data/leagues.js)
    goal: (n) => `Reach ${league(n)} in one week`,
    show: (v) => `best ${leagueFor(v).name}`,
    frame: { id: 'epic-climber', name: 'Ascendant' },
  },
  {
    id: 'mega-master',
    title: 'Mega Master',
    icon: 'diamond',
    tier: 'shiny',
    metric: 'megaForms',
    phases: [1, 2, 4, 6],
    goal: (n) => `Mega Evolve ${plural(n, 'partner')}`,
    show: (v) => plural(v, 'Mega', 'Megas'),
    frame: { id: 'shiny-mega', name: 'Keystone' },
  },
  {
    id: 'focus-legend',
    title: 'Focus Legend',
    icon: 'infinite',
    tier: 'shiny',
    metric: 'focusHours',
    phases: [150, 250, 400, 600],
    goal: (n) => `Focus for ${n} hours in total`,
    show: hours,
    frame: { id: 'shiny-legend', name: 'Legend' },
  },
]

export const achievementById = (id) => ACHIEVEMENTS.find((a) => a.id === id) ?? null
