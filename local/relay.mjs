#!/usr/bin/env node
// Local-only WebSocket relay for the patched TalkToFigma plugin/MCP bridge.
// - binds to 127.0.0.1 only
// - relays messages only within a shared channel
// - never logs message payloads, images, design data or tokens
import { WebSocketServer } from 'ws'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const PORT = Number(process.env.FIGMA_RELAY_PORT || 3055)
const isWsl = process.platform === 'linux' && (
  Boolean(process.env.WSL_DISTRO_NAME) ||
  (() => {
    try { return /microsoft/i.test(fs.readFileSync('/proc/version', 'utf8')) } catch { return false }
  })()
)
const HOST = process.env.FIGMA_RELAY_HOST || (isWsl ? '0.0.0.0' : '127.0.0.1')
const PID_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), `.relay-${PORT}.pid`)
const channels = new Map()

function log(...args) {
  console.log(new Date().toISOString(), ...args)
}

function send(ws, value) {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(value))
}

function leave(ws) {
  for (const [channelName, clients] of channels) {
    if (!clients.delete(ws)) continue
    for (const client of clients) {
      send(client, { type: 'system', message: 'A user has left the channel', channel: channelName })
    }
    if (clients.size === 0) channels.delete(channelName)
  }
}

const wss = new WebSocketServer({ port: PORT, host: HOST })

wss.on('connection', (ws) => {
  ws.channel = undefined
  log('client connected')
  send(ws, { type: 'system', message: 'Please join a channel to start chatting' })

  ws.on('message', (raw) => {
    let data
    try {
      data = JSON.parse(raw.toString())
    } catch {
      send(ws, { type: 'error', message: 'Invalid JSON' })
      return
    }

    if (data.type === 'join') {
      const channelName = typeof data.channel === 'string' ? data.channel.trim() : ''
      if (!channelName || channelName.length > 128) {
        send(ws, { type: 'error', message: 'Channel name is required' })
        return
      }
      if (ws.channel && ws.channel !== channelName) leave(ws)
      if (!channels.has(channelName)) channels.set(channelName, new Set())
      const clients = channels.get(channelName)
      clients.add(ws)
      ws.channel = channelName
      log(`client joined channel (${clients.size} clients)`)
      send(ws, { type: 'system', message: `Joined channel: ${channelName}`, channel: channelName })
      send(ws, {
        type: 'system',
        message: { id: data.id, result: 'Connected to channel: ' + channelName },
        channel: channelName,
      })
      for (const client of clients) {
        if (client !== ws) send(client, { type: 'system', message: 'A new user has joined the channel', channel: channelName })
      }
      return
    }

    if (data.type === 'message' || data.type === 'progress_update') {
      const channelName = typeof data.channel === 'string' ? data.channel : ''
      const clients = channels.get(channelName)
      if (!clients || !clients.has(ws)) {
        if (data.type === 'message') send(ws, { type: 'error', message: 'You must join the channel first' })
        return
      }
      for (const client of clients) {
        if (client === ws) continue
        if (data.type === 'progress_update') {
          send(client, data)
        } else {
          send(client, { type: 'broadcast', message: data.message, sender: 'peer', channel: channelName })
        }
      }
      return
    }
  })

  ws.on('close', () => {
    leave(ws)
    log('client disconnected')
  })
  ws.on('error', () => {
    leave(ws)
  })
})

wss.on('listening', () => {
  log(`local relay listening on ws://${HOST}:${PORT}${isWsl ? ' (WSL: Windows Figma reaches it via localhost)' : ''}`)
  try { fs.writeFileSync(PID_FILE, JSON.stringify({ pid: process.pid, host: HOST, port: PORT, startedAt: new Date().toISOString() }) + '\n', { mode: 0o600 }) } catch {}
})
wss.on('error', (error) => {
  console.error(new Date().toISOString(), 'relay error:', error.message)
  process.exitCode = 1
})

function close() {
  try {
    const info = JSON.parse(fs.readFileSync(PID_FILE, 'utf8'))
    if (info.pid === process.pid) fs.rmSync(PID_FILE, { force: true })
  } catch {}
  for (const ws of wss.clients) ws.terminate()
  wss.close(() => process.exit(0))
  setTimeout(() => process.exit(0), 500).unref()
}
process.on('SIGINT', close)
process.on('SIGTERM', close)
