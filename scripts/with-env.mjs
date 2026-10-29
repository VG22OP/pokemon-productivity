// node scripts/with-env.mjs <envfile> <command...>
// Runs a command with an env file loaded into the environment. Safe with Windows line endings and quoted
// values, which `neon deploy --env` and shell `source` trip over (neon.ts reads INVITE_SECRET at load time).
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

const [file, ...cmd] = process.argv.slice(2)
const env = { ...process.env }
for (const raw of readFileSync(file, 'utf8').split(/\r?\n/)) {
  const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(raw)
  if (m) env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2')
}
const result = spawnSync(cmd.join(' '), { stdio: 'inherit', env, shell: true })
process.exit(result.status ?? 1)
