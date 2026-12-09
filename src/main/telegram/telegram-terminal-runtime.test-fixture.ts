import { vi } from 'vitest'
import {
  setupLayoutOwnerRuntime,
  WORKTREE_ID
} from '../runtime/terminal/layout/orca-runtime-layout-owner-start-fixture'
import { committingSpawn } from '../runtime/terminal/layout/bind-first-pane.test-fixture'
import type { TuiAgent } from '../../shared/agent-launch/catalog/tui-agent'
import type { OrcaRuntimeService } from '../runtime/orca-runtime'

export async function createAgentPromptSubmissionRuntime(
  onWrite: (runtime: OrcaRuntimeService, data: string, index: number) => void,
  launchAgent: TuiAgent = 'codex'
) {
  const { runtime, store } = setupLayoutOwnerRuntime()
  Object.assign(store, { getAllWorktreeMeta: () => ({}), getWorktreeMeta: () => undefined })
  const resolved = { id: WORKTREE_ID, repoId: 'repo-1', path: '/workspace', connectionId: null }
  Object.assign(runtime, { getResolvedWorktreeMap: async () => new Map([[WORKTREE_ID, resolved]]) })
  const writes: string[] = []
  runtime.setPtyController({
    spawn: committingSpawn(runtime, async () => ({ id: 'pty-prompt' })),
    write: (_id, data) => {
      writes.push(data)
      onWrite(runtime, data, writes.length)
      return true
    },
    kill: () => true,
    getForegroundProcess: async () => launchAgent
  })
  const terminal = await runtime.createTerminal(`id:${WORKTREE_ID}`, { launchAgent })
  vi.spyOn(runtime, 'readLaunchedAgentForeground').mockResolvedValue('agent')
  return { runtime, handle: terminal.handle, writes }
}
