// Profile frames: the rounded-rectangle border around a trainer's picture, on their profile, the
// leaderboard and friends' lists. Classic is everyone's; every other frame is the reward for completing
// an achievement (data/achievements.js), and its tier, the achievement's difficulty, sets the material.
// Tiers climb Bronze → Silver → Gold → Purple → Shiny, and each one up adds ornament (components/ui/FrameArt.js):
//   rim: the outer edge · stops: the metal band's colours, swept round the frame · light: the inner hairline
//   ornament: studs, filigree and crest · gem / glow: the top tiers' accents · ink: the tier's colour in text
// On top of that base art, each tier adds extras of its own and keeps those below it (logic/frameLook.js):
//   bleed: how far the extras reach past the tile (of 100) · adds: the extra layers · moves: extra animation
import { ACHIEVEMENTS } from './achievements.js'

export const TIERS = {
  classic: { rank: 0, label: 'Classic', rarity: 'Starter', bleed: 0, adds: [], moves: [] },
  bronze: {
    rank: 1,
    label: 'Bronze',
    rarity: 'Common',
    bleed: 0, adds: [], moves: [],
    rim: '#3B2010',
    stops: ['#7A4520', '#D9955A', '#8C5426', '#F2C08F', '#9A5B2B'],
    light: '#FFD9B3',
    ornament: '#F2C08F',
    ink: '#E7A770',
  },
  silver: {
    rank: 2,
    label: 'Silver',
    rarity: 'Rare',
    bleed: 3, adds: ['tips'], moves: [],
    rim: '#20252E',
    stops: ['#6B7380', '#E6EAF0', '#8D96A4', '#FFFFFF', '#7C8594'],
    light: '#FFFFFF',
    ornament: '#EEF2F7',
    ink: '#C9D1DC',
  },
  gold: {
    rank: 3,
    label: 'Gold',
    rarity: 'Elite',
    bleed: 4, adds: ['caps', 'topGem'], moves: ['sheen'],
    rim: '#3D2A04',
    stops: ['#9A6B0A', '#FFE58A', '#C48A12', '#FFF3C4', '#B07B0E'],
    light: '#FFF6CF',
    ornament: '#FFE58A',
    gem: '#E8452C',
    ink: '#F2C744',
  },
  epic: {
    rank: 4,
    label: 'Purple',
    rarity: 'Epic',
    bleed: 7, adds: ['wings', 'pendant'], moves: ['gemSparks'],
    rim: '#1E0B38',
    stops: ['#5B21B6', '#C08BFF', '#7C3AED', '#EBD9FF', '#6D28D9'],
    light: '#F3E8FF',
    ornament: '#D9B8FF',
    gem: '#F472D0',
    glow: 'rgba(178, 107, 255, 0.35)',
    ink: '#C9A0FF',
  },
  shiny: {
    rank: 5,
    label: 'Shiny',
    rarity: 'Legendary',
    bleed: 10, adds: ['halo', 'points', 'crown'], moves: ['orbit', 'crownSpark'],
    rim: '#10131C',
    stops: ['#5EF2E6', '#7C8CFF', '#E07BFF', '#FFD36E', '#6FFFB0', '#5EF2E6'],
    light: '#FFFFFF',
    ornament: '#FFFFFF',
    gem: '#7CF5E9',
    glow: 'rgba(124, 245, 233, 0.35)',
    ink: '#8FF5EC',
  },
}

// The achievement tiers, easiest first.
export const TIER_ORDER = ['bronze', 'silver', 'gold', 'epic', 'shiny']

export const CLASSIC = { id: 'classic', name: 'Classic', tier: 'classic', icon: null, achievement: null }

export const FRAMES = [CLASSIC, ...ACHIEVEMENTS.map((a) => ({ id: a.frame.id, name: a.frame.name, tier: a.tier, icon: a.icon, achievement: a.id }))]

export const frameById = (id) => FRAMES.find((f) => f.id === id) ?? null
export const isFrameId = (id) => typeof id === 'string' && FRAMES.some((f) => f.id === id)
