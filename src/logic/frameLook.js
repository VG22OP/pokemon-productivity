// The extras a frame of a given tier adds round its base art (data/frames.js holds the tiers). A tier keeps
// every extra of the tiers below it and adds its own, so the ladder can only get richer.
import { TIERS, TIER_ORDER } from '../data/frames.js'

const LADDER = ['classic', ...TIER_ORDER]
const upTo = (tier) => LADDER.slice(0, LADDER.indexOf(tier) + 1)

export const layersFor = (tier) => upTo(tier).flatMap((t) => TIERS[t].adds)
export const movesFor = (tier) => upTo(tier).flatMap((t) => TIERS[t].moves)
