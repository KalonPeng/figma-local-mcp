#!/usr/bin/env node
// Cross-platform local server build (macOS, Linux, Windows, WSL).
// Bundles src/talk_to_figma_mcp/server.ts, removes payload-bearing logger
// output, syntax-checks the result, then replaces dist/server.local.mjs.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const entry = path.join(root, 'src', 'talk_to_figma_mcp', 'server.ts')
const outFile = path.join(root, 'dist', 'server.local.mjs')
const tmpFile = path.join(root, 'dist', `.server.local.tmp-${process.pid}.mjs`)

const result = await build({
  entryPoints: [entry],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  packages: 'external',
  write: false,
  logLevel: 'error',
})
let code = result.outputFiles[0].text
const start = code.indexOf('var logger = {')
const end = code.indexOf('var ws = null;', start)
if (start < 0 || end < 0) throw new Error('Logger marker not found in bundled server; refusing to emit unsanitized build.')
const logger = `var logger = {
  info: () => {},
  debug: () => {},
  warn: (message) => process.stderr.write(\`[WARN] \${String(message).slice(0, 300)}\\n\`),
  error: (message) => process.stderr.write(\`[ERROR] \${String(message).slice(0, 300)}\\n\`),
  log: () => {}
};
`
code = code.slice(0, start) + logger + code.slice(end)
fs.mkdirSync(path.dirname(outFile), { recursive: true })
fs.writeFileSync(tmpFile, code, { mode: 0o755 })
try {
  const check = spawnSync(process.execPath, ['--check', tmpFile], { stdio: 'inherit' })
  if (check.status !== 0) throw new Error('Syntax check failed')
  fs.copyFileSync(tmpFile, outFile)
  try { fs.chmodSync(outFile, 0o755) } catch {}
  console.log(`tools=${(code.match(/server\.tool\(/g) || []).length} -> ${outFile}`)
} finally {
  try { fs.rmSync(tmpFile, { force: true }) } catch {}
}
