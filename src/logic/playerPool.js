// Keeps a few sound players ready and lets the rest go. On a phone every open player is a full media player that
// wakes the main thread twice a second even when silent, so keeping one per sound for good slows the whole app.
//
// create(key) makes a player; release(player) frees it. When there are more than `max`, the one used longest ago
// goes first, never one that is still playing.
export function createPlayerPool({ max, create, release }) {
  const players = new Map() // oldest use first

  const trim = (keep) => {
    for (const [key, player] of players) {
      if (players.size <= max) return
      if (key === keep || player.playing) continue
      players.delete(key)
      release(player)
    }
  }

  return {
    use(key) {
      const player = players.get(key) ?? create(key)
      players.delete(key)
      players.set(key, player)
      trim(key)
      return player
    },
    peek: (key) => players.get(key),
    get size() {
      return players.size
    },
  }
}
