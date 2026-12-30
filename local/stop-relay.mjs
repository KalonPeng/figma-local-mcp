#!/usr/bin/env node
// Cross-platform stop helper for relays started by this version of relay.mjs.
// It verifies the PID file points to relay.mjs before sending SIGTERM.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const localDir = path.dirname(fileURLToPath(import.meta.url))
const PORT = Number(process.env.FIGMA_RELAY_PORT || 3055)
const pidFile = path.join(localDir, `.relay-${PORT}.pid`)

if (!fs.existsSync(pidFile)) {
  console.error(`No relay pid file at ${pidFile}. It may have been started by an older relay version.`)
  process.exit(1)
}
let info
try {
  info = JSON.parse(fs.readFileSync(pidFile, 'utf8'))
} catch {
  console.error(`Invalid relay pid file: ${pidFile}`)
  process.exit(1)
}
const pid = Number(info.pid)
if (!Number.isInteger(pid) || pid <= 1) {
  console.error('Invalid relay PID in pid file')
  process.exit(1)
}
let commandLine = ''
try {
  if (process.platform === 'win32') {
    commandLine = execFileSync(
      'powershell.exe',
      ['-NoProfile', '-Command', `(Get-CimInstance Win32_Process -Filter "ProcessId = ${pid}").CommandLine`],
      { encoding: 'utf8' },
    ) || ''
  } else {
    commandLine = execFileSync('ps', ['-p', String(pid), '-o', 'command='], { encoding: 'utf8' }) || ''
  }
} catch {}
if (!commandLine.includes('relay.mjs')) {
  console.error(`PID ${pid} is not a relay.mjs process; refusing to stop it.`)
  process.exit(1)
}
try {
  process.kill(pid, 'SIGTERM')
  console.log(`Stopped local Figma relay pid ${pid} (port ${PORT})`)
} catch (error) {
  console.error(`Failed to stop relay pid ${pid}: ${error.message}`)
  process.exit(1)
}
