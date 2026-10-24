import { Beam, Orbs, Ball, Arc, Pulse } from './attackShots'
import { Erupt, Zap, Strike } from './attackSky'
import { Whip, Leaves, Bubbles, Swirl } from './attackNature'
import { LungeMark } from './attackMarks'

// The attack effects by kind (see data/moves.js for which move uses which). Anything a move can ask
// for must have an entry here; tests/profile.test.mjs checks the move table against ATTACK_KINDS and
// AttackEffect.js warns in development if a kind is missing.
export const KINDS = {
  beam: (p) => <Beam {...p} />,
  stream: (p) => <Beam {...p} thin={10} particle={p.type === 'water' ? 'ring' : 'orb'} />,
  orbs: (p) => <Orbs {...p} />,
  ball: (p) => <Ball {...p} />,
  arc: (p) => <Arc {...p} />,
  erupt: (p) => <Erupt {...p} />,
  zap: (p) => <Zap {...p} />,
  strike: (p) => <Strike {...p} />,
  whip: (p) => <Whip {...p} />,
  leaves: (p) => <Leaves {...p} />,
  bubbles: (p) => <Bubbles {...p} />,
  swirl: (p) => <Swirl {...p} />,
  pulse: (p) => <Pulse {...p} />,
  lunge: (p) => <LungeMark {...p} />,
}
