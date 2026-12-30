# Repository notes for AI agents

- This is a local-first Figma MCP bridge. The runtime MCP server is `dist/server.local.mjs`, built from `src/talk_to_figma_mcp/server.ts`.
- Use `npm install`, then `npm run build:local`. Do not replace the build with `bun run build` or another script that removes the privacy-safe logger sanitizer.
- The Figma development plugin is `local/figma-plugin/manifest.json` and its `code.js` / `ui.html`. Saving those files while the plugin is open in Figma can hot-reload the plugin and rotate its random channel code.
- Generic launch entry: `node local/figma-mcp.mjs` (stdio MCP; starts `local/relay.mjs` on demand). The relay binds loopback by default and selects a Windows-reachable host on WSL; it logs connection metadata only, never message payloads, design content or tokens.
- Before changing or deleting existing files or pushing, follow the user's explicit instructions. Never commit `node_modules/`, `dist/`, `local/relay.log`, `.relay-*.pid`, local backups or credentials.
