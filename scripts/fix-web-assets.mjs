// After `expo export --platform web`: move assets out of `assets/node_modules/` (fonts and icons that come from
// npm packages) to `assets/vendor/`, and point the bundle at the new place.
//
// Why: Cloudflare Pages never uploads a folder named node_modules, so on the hosted site those files fell through
// to index.html and every font failed to load (the app waits for its fonts, so the page stayed blank).
// Usage: node scripts/fix-web-assets.mjs <export dir>
import { existsSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { createHash } from 'node:crypto'

const root = process.argv[2]
if (!root || !existsSync(root)) {
  console.error('fix-web-assets: give the web export folder, e.g. web-build')
  process.exit(1)
}

const FROM = '/assets/node_modules/'
const TO = '/assets/vendor/'
const source = join(root, 'assets', 'node_modules')

if (existsSync(source)) {
  const target = join(root, 'assets', 'vendor')
  if (existsSync(target)) {
    console.error(`fix-web-assets: ${target} already exists; refusing to merge into it`)
    process.exit(1)
  }
  renameSync(source, target)
}

// rewrite every reference in the code and pages (asset paths are plain strings in the bundle)
const TEXT = /\.(js|html|json|css|map)$/
const files = []
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) walk(path)
    else if (TEXT.test(name)) files.push(path)
  }
}
walk(root)

// A bundle's name carries a hash of its content, and hosting caches those files for a year (public/_headers).
// A rewritten bundle therefore gets a new name from its new content, or browsers would keep the old one.
const HASHED = /^(.+-)([0-9a-f]{16,})(\.js)$/
const renames = []
for (const path of files) {
  const text = readFileSync(path, 'utf8')
  if (!text.includes(FROM)) continue
  const next = text.split(FROM).join(TO)
  writeFileSync(path, next)
  const name = basename(path)
  const m = HASHED.exec(name)
  if (m) {
    const hash = createHash('md5').update(next).digest('hex').slice(0, m[2].length)
    const newName = `${m[1]}${hash}${m[3]}`
    renameSync(path, join(dirname(path), newName))
    renames.push([name, newName])
  }
}
// point the pages (and any other chunk) at the renamed bundles
for (const path of files.map((p) => renames.reduce((q, [from, to]) => (basename(q) === from ? join(dirname(q), to) : q), p))) {
  const text = readFileSync(path, 'utf8')
  const next = renames.reduce((t, [from, to]) => t.split(from).join(to), text)
  if (next !== text) writeFileSync(path, next)
}
console.log(`fix-web-assets: assets/node_modules -> assets/vendor; renamed ${renames.map(([a, b]) => `${a} -> ${b}`).join(', ') || 'nothing'}`)
