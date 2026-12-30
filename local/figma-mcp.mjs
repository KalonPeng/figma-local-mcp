#!/usr/bin/env node
// Cross-platform MCP stdio launcher for macOS, Linux, Windows and WSL.
// Starts the local relay on demand (detached), then runs the stdio MCP server.
// stdout is reserved for MCP messages; diagnostics go to stderr or relay.log.
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const localDir = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(localDir, '..')
const relayPath = path.join(localDir, 'relay.mjs')
const serverPath = path.join(root, 'dist', 'server.local.mjs')
const logPath = path.join(localDir, 'relay.log')
const PORT = Number(process.env.FIGMA_RELAY_PORT || 3055)
const PROBE_HOST = '127.0.0.1'

function canConnect(timeoutMs = 350) {
  return new Promise(resolve => {
    const socket = net.createConnection({ host: PROBE_HOST, port: PORT })
    let done = false
    const finish = value => {
      if (done) return
      done = true
      socket.destroy()
      resolve(value)
    }
    socket.setTimeout(timeoutMs, () => finish(false))
    socket.once('connect', () => finish(true))
    socket.once('error', () => finish(false))
  })
}

const delay = ms => new Promise(resolve => setTimeout(resolve, ms))

async function ensureRelay() {
  if (await canConnect()) return
  const out = fs.openSync(logPath, 'a')
  try {
    const relay = spawn(process.execPath, [relayPath], {
      cwd: root,
      detached: true,
      windowsHide: true,
      stdio: ['ignore', out, out],
      env: { ...process.env, FIGMA_RELAY_PORT: String(PORT) },
    })
    relay.unref()
  } finally {
    fs.closeSync(out)
  }
  for (let i = 0; i < 40; i++) {
    if (await canConnect()) return
    await delay(100)
  }
  throw new Error(`Local Figma relay did not start on ${PROBE_HOST}:${PORT}. Check ${logPath}`)
}

async function main() {
  if (!fs.existsSync(serverPath)) {
    throw new Error(`Missing MCP server build: ${serverPath}. Run "npm run build:local" first.`)
  }
  await ensureRelay()
  const child = spawn(process.execPath, [serverPath], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, FIGMA_RELAY_PORT: String(PORT) },
  })
  const forward = signal => {
    if (!child.killed) {
      try { child.kill(signal) } catch {}
    }
  }
  process.on('SIGINT', () => forward('SIGINT'))
  process.on('SIGTERM', () => forward('SIGTERM'))
  child.on('error', error => {
    console.error(`[figma-mcp] failed to start server: ${error.message}`)
    process.exit(1)
  })
  child.on('exit', (code, signal) => {
    process.exit(code ?? (signal ? 1 : 0))
  })
}

main().catch(error => {
  console.error(`[figma-mcp] ${error.message}`)
  process.exit(1)
})
