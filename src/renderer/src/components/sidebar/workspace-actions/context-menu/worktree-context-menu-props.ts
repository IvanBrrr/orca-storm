import type { WorktreeCardPrDisplay } from '../../workspace-card/review/worktree-card-pr-display'
import type { WorkspaceReferenceDetailsMap } from '../../workspace-card/review/workspace-reference-details'
import type { Worktree } from '../../../../../../shared/worktree/types'

export type WorktreeContextMenuProps = {
  worktree: Worktree
  review?: WorktreeCardPrDisplay | null
  referenceDetails?: WorkspaceReferenceDetailsMap
  children: React.ReactNode
  contentClassName?: string
  selectedWorktrees?: readonly Worktree[]
  onContextMenuSelect?: (event: React.MouseEvent<HTMLElement>) => readonly Worktree[]
  onAssignWorkspaceStatus?: (worktreeIds: readonly string[], status: string) => void
  onOpenChange?: (open: boolean) => void
  onLifecycleComplete?: () => void
}
