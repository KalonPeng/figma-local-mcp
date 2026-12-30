# Figma Local MCP

一个本地优先的 Figma MCP 桥接：让任意支持 **MCP stdio** 的 AI Agent 读取和修改 Figma Desktop 当前文件。

本项目 fork 自 MIT 开源项目 [`grab/cursor-talk-to-figma-mcp`](https://github.com/grab/cursor-talk-to-figma-mcp)（基础提交 `ddd90f3`），保留上游全部工具，并做了本地隐私与可用性改造。

## 特点

- **标准 MCP stdio**：不绑定某个 Agent；Cursor、Claude Desktop、Codex、Windsurf、Cline 或其他支持 stdio MCP 的客户端都可接入。
- **只在本机通信**：中继仅监听回环地址（WSL 模式下按需监听局域网可达地址，见下文）；Figma 插件网络权限只允许 `ws://localhost:3055`。
- **无遥测**：移除了上游 Google Analytics，不记录设计内容、图片、token 或消息 payload；中继日志只保留连接/断开元数据。
- **极简 Figma 浮窗**：一行状态指示器，五色状态灯（已连接 / 执行中 / 连接中 / 暂停 / 异常），支持内联复制频道码、启动/暂停/展开详情。
- **字体增强**：新增 `list_fonts`、`replace_fonts`，新建文本默认 `PingFang SC`（缺失时回退 `Noto Sans SC` → `Inter`）；插件内可直接批量替换字体，支持搜索目标/来源字体和「仅选中画板」。
- **跨平台**：macOS、Linux、Windows 原生以及 WSL 均可启动 MCP 服务与本地中继。

## 快速开始

要求：Node.js **>= 22.12.0**，Figma Desktop。

```bash
git clone <your-repo-url> figma-talk
cd figma-talk
npm install
npm run build:local
```

### 1. 在 Figma Desktop 运行插件

1. 打开目标 Figma 文件（建议副本）。
2. Plugins → Development → Import plugin from manifest…（或 Link existing plugin），选择：
   `local/figma-plugin/manifest.json`
3. 运行 **Figma MCP · 本地**。浮窗会自动连接 `ws://localhost:3055` 并显示 8 位频道码。
4. 把频道码交给 Agent，调用 `join_channel` 即可操作**运行插件的那个文件**。

> 在 Figma 中通过 Development 导入即可，无需发布 Figma Community。插件窗口的原生标题栏由 Figma Desktop 控制。

### 2. 接入任意 MCP Agent

把以下 stdio server 加到你的 MCP 客户端配置中（不同客户端字段名/配置文件位置可能不同，核心是 `command` + `args`）：

```json
{
  "mcpServers": {
    "figma": {
      "command": "node",
      "args": ["/absolute/path/to/figma-talk/local/figma-mcp.mjs"]
    }
  }
}
```

仓库附带 [`mcp-config.example.json`](./mcp-config.example.json)。使用绝对路径；如果不想依赖客户端 PATH，可把 `command` 改成 `node` 的绝对路径。配置完成后重启/重新加载对应 MCP 客户端，再让 Agent 调用 `join_channel`（频道码在 Figma 浮窗上）。

- `stdio` 的 stdout 只用于 MCP 协议消息，诊断信息走 stderr 或 `local/relay.log`。
- 可在 `env` 中设置 `FIGMA_RELAY_PORT`（默认 `3055`）；Figma 插件默认连接 `ws://localhost:3055`。
- 服务启动时会按需后台拉起本地中继，无需手动开第二个终端；停止中继使用 `npm run stop:relay`（仅适用于当前版本启动并写入 PID 文件的中继；旧版中继需手动结束）。

### 3. Windows / WSL

**Windows 原生**：用 PowerShell/终端安装 Node 24 LTS，运行 `npm install`、`npm run build:local`。插件和 Agent 都在 Windows 本机时直接使用上面的配置，JSON 路径需转义反斜杠：

```json
"args": ["C:\\Users\\you\\figma-talk\\local\\figma-mcp.mjs"]
```

中继只绑定 `127.0.0.1:3055`。

**WSL（Agent 在 WSL，Figma Desktop 在 Windows）**：

1. 在 WSL 内安装 Node.js >= 22.12 并 `npm install` / `npm run build:local`。
2. Agent 在 WSL 中启动 `node local/figma-mcp.mjs`。当检测到 WSL（`WSL_DISTRO_NAME` 或 `/proc/version` 含 Microsoft）时，中继默认监听 `0.0.0.0:3055`，Windows 上的 Figma 插件通过 `ws://localhost:3055` 即可连接（依赖 WSL2 的 localhost 转发/镜像网络）。
3. 若连接失败：确认 WSL2 为 NAT 或 mirrored 网络、Windows 防火墙允许该端口、`localhostForwarding=true`；也可以在 Windows 原生运行 `local/figma-mcp.mjs`，让中继与 Figma 在同一侧。
4. **安全**：WSL 下 `0.0.0.0` 监听会被同网络可达。只应在可信的本地网络使用；可用 `FIGMA_RELAY_HOST=127.0.0.1` 强制回环（但 Windows 侧 Figma 可能无法连接 WSL）。更严格的替代方案是 Windows 原生运行中继+服务。

停止中继：`npm run stop:relay`（POSIX 也可用 `local/stop-relay.sh` 处理旧版中继；新版会校验 PID 对应 `relay.mjs` 后才终止）。

## 可用工具

保留上游全部 44 个工具 + 6 个 MCP prompt，并额外新增：

| 工具 | 说明 |
|---|---|
| `create_page` | 在当前 Figma 文件新建页面并可切换到它 |
| `list_fonts` | 查询 Figma Desktop 可用字体和字重（含本机安装字体） |
| `replace_fonts` | 批量替换文本字体；支持 `currentPage` / `allPages` / `selectedFrames`、`dryRun`、混排字体分段 |

上游工具覆盖：文档/选区读取、节点信息、批注、Prototype/FigJam 连接线、创建矩形/Frame/Section/文本、文本内容修改、Auto Layout 与间距、填充/描边/圆角/图片填充、移动/缩放/删除/复制/改名/调整父级、样式/组件/实例 overrides、图片导出等。详见 `src/talk_to_figma_mcp/server.ts`。

### 字体能力说明

- 新文本 `create_text` 默认字体顺序：显式 `fontFamily`（若传）→ `PingFang SC` → `Noto Sans SC` → `Inter`；在每个 family 中选择最接近 `fontWeight` 的可用字重。
- `replace_fonts` 对每个文本节点按实际字体区间处理：目标有同名样式直接用；没有时按权重（Thin 100 … Regular 400 … Semibold 600 … Bold 700 … Black 900）选最近可用字重。
- **苹方最高字重是 Semibold**，因此 Inter Bold / Extra Bold / Black 替换到 `PingFang SC` 都会落到 `Semibold`，不会合成假粗体；需要 Bold/Black 请用 `Noto Sans SC`。
- 当前不保留斜体（PingFang/Noto Sans SC 无 italic）；个别字体加载/应用失败的节点会跳过并在 `skippedReasons` 报告，已成功的改动不会整体回滚——建议先 `dryRun:true` 预览。
- 插件展开面板中的 **Aa 字体替换** 可直接使用：目标字体可搜索单选，来源字体可搜索多选（默认 `Inter / Arial / Noto Sans SC`，清空 = 全部字体），范围支持**仅选中画板**；先「扫描」再「替换」。

## 架构

```text
任意 MCP Agent (Cursor / Claude / Codex / ...)
      │ stdio (MCP protocol)
      ▼
local/figma-mcp.mjs ──► dist/server.local.mjs（MCP 服务，47 工具）
                             │ ws://localhost:3055（按 channel 隔离）
                             ▼
                       local/relay.mjs（本地中继，无 payload 日志）
                             │ ws
                             ▼
                 Figma Desktop → Development 插件（local/figma-plugin/）
```

关键文件：

- `local/figma-plugin/{code.js,ui.html,manifest.json}`：运行在 Figma 里的开发插件（非构建产物）。
- `local/figma-mcp.mjs`：跨平台启动器（自动拉起中继 + 运行 stdio 服务）。
- `local/relay.mjs`：本地 WebSocket 中继（仅回环；WSL 自动可达监听）。
- `local/stop-relay.mjs`、`local/.relay-*.pid`：跨平台停止辅助。
- `src/talk_to_figma_mcp/server.ts`：MCP 工具源码；`scripts/build-local.mjs` 用 esbuild 打包到 `dist/server.local.mjs`，同时移除会打印 payload 的 logger 配置。
- `local/figma-mcp.sh` / `local/build-server.sh`：macOS/Linux 兼容 shell 入口（Windows 不需要）。

## 开发与构建

```bash
npm install
npm run build:local      # 生成脱敏的 dist/server.local.mjs 并做 node --check
npm run mcp:local        # 以 stdio 运行（Agent 客户端也会这样启动）
npm run stop:relay       # 停止由当前版本启动的本地中继
```

- **不要**直接用上游 `bun run build` 覆盖本地的 `dist/server.local.mjs`，否则可能丢失 logger 脱敏。
- `local/relay.log` 仅应包含连接/断开/加入人数等元数据，不要提交或公开。
- 修改插件文件后 Figma 开发插件会自动热重载并生成新的随机频道码；旧码失效。
- Figma 插件每次连接的频道码是随机生成的；一个目标窗口只保留一个已连接插件实例。

## 隐私与安全

- Figma 插件 manifest 网络权限仅 `ws://localhost:3055`；不要改回外部域名或重新加入统计 SDK。
- 中继默认只监听 `127.0.0.1`；WSL 自动监听 `0.0.0.0` 时请仅在可信本机/网络使用，或配置 `FIGMA_RELAY_HOST`。
- 不要提交 `node_modules/`、`dist/`、`local/relay.log`、`.pid` 文件、本地备份、测试截图或任何 profile/凭据。
- 本仓库不包含任何 Figma 登录凭据、公司内部资料或创作者私有设计稿；MCP 仅操作当前运行插件的 Figma 文件。

## 许可证与致谢

MIT。上游 [`grab/cursor-talk-to-figma-mcp`](https://github.com/grab/cursor-talk-to-figma-mcp)（原始作者 sonnylazuardi）及其许可证保留在仓库根 `LICENSE`。本地改动同样以 MIT 发布；第三方依赖遵循各自许可证。
