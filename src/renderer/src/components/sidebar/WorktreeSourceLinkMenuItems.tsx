import { normalizePlaneWorkItemAppUrl } from '../../../../shared/plane-work-item-url'
import { GitMerge, GitPullRequest, SquareKanban } from 'lucide-react'
import { toast } from 'sonner'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'
import { translate } from '@/i18n/i18n'
import { useTranslate } from '@/i18n/use-translate'
import type { Repo } from '../../../../shared/repository/repo-types'
import type { Worktree, WorkspaceAttachment } from '../../../../shared/worktree/types'
import { getWorkspaceLinkedItemRows } from './workspace-card/review/workspace-hover-attachments'
import {
  workspaceAttachmentLabel,
  workspaceAttachmentProviderLabel
} from './workspace-card/metadata/worktree-attachment-editing'
import {
  getWorkspaceReferenceRequest,
  matchWorkspaceReferenceReview,
  type WorkspaceReferenceDetailsMap
} from './workspace-card/review/workspace-reference-details'
import { readWorkspaceReferenceDetails } from './workspace-card/review/workspace-reference-detail-read'
import type { WorktreeCardPrDisplay } from './workspace-card/review/worktree-card-pr-display'

export function WorktreeSourceLinkMenuItems({
  worktree,
  repo,
  review = null,
  referenceDetails,
  disabled
}: {
  worktree: Worktree
  repo?: Repo | null
  review?: WorktreeCardPrDisplay | null
  referenceDetails?: WorkspaceReferenceDetailsMap
  disabled?: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const rows = getWorkspaceLinkedItemRows(worktree, { review }, referenceDetails)
    .filter(({ item }) => item.provider === 'plane' || item.type !== 'issue')
    .map(({ item, url, key }) => ({ item, url, key }))
  if (
    review?.url &&
    review.provider !== 'unsupported' &&
    !rows.some(({ item }) => matchWorkspaceReferenceReview(item, review))
  ) {
    const item: WorkspaceAttachment = {
      provider: review.provider,
      type: review.provider === 'gitlab' ? 'mr' : 'pr',
      number: review.number,
      title: review.title,
      url: review.url
    }
    rows.push({ item, url: review.url, key: `branch-review-${review.provider}-${review.number}` })
  }
  const open = async (item: WorkspaceAttachment, url?: string): Promise<void> => {
    try {
      const target =
        url ||
        (repo
          ? (
              await readWorkspaceReferenceDetails(
                getWorkspaceReferenceRequest(item, worktree, repo)
              )
            )?.url
          : undefined)
      if (!target) {
        showUnavailableSourceLink()
        return
      }
      openAppHttpLink(item.provider === 'plane' ? normalizePlaneWorkItemAppUrl(target) : target, {
        worktreeId: worktree.id
      })
    } catch {
      showUnavailableSourceLink()
    }
  }
  return (
    <>
      {rows.map(({ item, url, key }) => (
        <DropdownMenuItem
          key={key}
          disabled={disabled || (!url && (!repo || item.provider === 'plane'))}
          onSelect={() => {
            void open(item, url)
          }}
        >
          {item.provider === 'plane' ? (
            <SquareKanban className="size-3.5" />
          ) : item.type === 'mr' ? (
            <GitMerge className="size-3.5" />
          ) : (
            <GitPullRequest className="size-3.5" />
          )}
          {item.provider === 'plane'
            ? t('workspace.contextMenu.openPlaneTask', 'Open Plane task {{identifier}}', {
                identifier: item.planeIdentifier ?? item.identifier ?? item.title ?? ''
              })
            : t('workspace.contextMenu.openReview', 'Open {{provider}} {{reference}}', {
                provider: workspaceAttachmentProviderLabel(item),
                reference: workspaceAttachmentLabel(item)
              })}
        </DropdownMenuItem>
      ))}
    </>
  )
}

function showUnavailableSourceLink(): void {
  toast.error(
    translate(
      'workspace.contextMenu.linkUnavailable',
      'Could not open the link. Refresh the workspace and try again.'
    )
  )
}
