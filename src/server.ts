import { createRequire } from 'node:module'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import type { ApiClient } from './apiClient.js'
import { registerWorkspaceTools } from './tools/workspace.js'
import { registerTaskTools } from './tools/tasks.js'
import { registerCostTools } from './tools/costs.js'
import { registerIssueTools } from './tools/issues.js'
import { registerDiaryTools } from './tools/diary.js'
import { registerTimelineTools } from './tools/timeline.js'

export function registerAllTools(server: McpServer, api: ApiClient): void {
  registerWorkspaceTools(server, api)
  registerTaskTools(server, api)
  registerCostTools(server, api)
  registerIssueTools(server, api)
  registerDiaryTools(server, api)
  registerTimelineTools(server, api)
}

// The published package's own version (package.json ships with every npm release), so the two never drift apart.
export const SERVER_VERSION: string = createRequire(import.meta.url)('../package.json').version

export function buildServer(api: ApiClient): McpServer {
  const server = new McpServer({ name: 'planbudowlany', version: SERVER_VERSION })
  registerAllTools(server, api)
  return server
}
