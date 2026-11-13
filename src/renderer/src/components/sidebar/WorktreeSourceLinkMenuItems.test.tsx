// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DropdownMenu, DropdownMenuContent } from '@/components/ui/dropdown-menu'
import { WorktreeSourceLinkMenuItems } from './WorktreeSourceLinkMenuItems'
import {
  referenceRepo,
  referenceReview,
  referenceWorkspace
} from './workspace-card/review/workspace-reference-fixtures.test-support'
import type { Worktree } from '../../../../shared/worktree/types'
import type { WorktreeCardPrDisplay } from './workspace-card/review/worktree-card-pr-display'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'
import { readWorkspaceReferenceDetails } from './workspace-card/review/workspace-reference-detail-read'
import { getWorkspaceReferenceRequest } from './workspace-card/review/workspace-reference-details'
import type * as WorkspaceReferenceDetailsModule from './workspace-card/review/workspace-reference-details'

vi.mock('@/lib/browser/navigation/app-http-link-open', () => ({ openAppHttpLink: vi.fn() }))
vi.mock('./workspace-card/review/workspace-reference-detail-read', () => ({
  readWorkspaceReferenceDetails: vi.fn()
}))
vi.mock('./workspace-card/review/workspace-reference-details', async (importOriginal) => {
  const actual = await importOriginal<typeof WorkspaceReferenceDetailsModule>()
  return { ...actual, getWorkspaceReferenceRequest: vi.fn() }
})
const planeUrl = 'https://artifacts.stormbpmn.com/#tasks/DEV-2087'
const plane = {
  provider: 'plane' as const,
  type: 'issue' as const,
  number: 0,
  title: 'Fix export',
  url: planeUrl,
  planeIdentifier: 'DEV-2087'
}
const prUrl = 'https://github.example/team/repo/pull/42'
function menu(worktree: Worktree, review?: WorktreeCardPrDisplay) {
  return render(
    <DropdownMenu open>
      <DropdownMenuContent>
        <WorktreeSourceLinkMenuItems worktree={worktree} repo={referenceRepo} review={review} />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('worktree source links', () => {
  it('opens the legacy Plane task in the clicked remote workspace', () => {
    const worktree = {
      ...referenceWorkspace,
      hostId: 'runtime:remote' as const,
      linkedPR: null,
      linkedWorkItem: plane
    }
    menu(worktree)
    fireEvent.click(screen.getByRole('menuitem', { name: 'Open Plane task DEV-2087' }))
    expect(openAppHttpLink).toHaveBeenCalledWith(planeUrl, { worktreeId: worktree.id })
    expect(readWorkspaceReferenceDetails).not.toHaveBeenCalled()
  })
  it('keeps Plane and a PR attached to the same workspace independently openable', () => {
    menu({
      ...referenceWorkspace,
      linkedPR: null,
      linkedItems: [plane, { provider: 'github', type: 'pr', number: 42, url: prUrl }]
    })
    expect(screen.getByRole('menuitem', { name: 'Open Plane task DEV-2087' })).toBeTruthy()
    fireEvent.click(screen.getByRole('menuitem', { name: 'Open GitHub PR #42' }))
    expect(openAppHttpLink).toHaveBeenCalledWith(prUrl, { worktreeId: referenceWorkspace.id })
  })
  it('includes a discovered branch PR without requiring a saved PR attachment', () => {
    const review = referenceReview(42, { url: prUrl })
    menu({ ...referenceWorkspace, linkedPR: null }, review)
    fireEvent.click(screen.getByRole('menuitem', { name: 'Open GitHub PR #42' }))
    expect(openAppHttpLink).toHaveBeenCalledWith(prUrl, { worktreeId: referenceWorkspace.id })
  })
  it('does not duplicate the active review from legacy metadata and the live cache', () => {
    menu(referenceWorkspace, referenceReview())
    expect(screen.getAllByRole('menuitem', { name: 'Open GitHub PR #7' })).toHaveLength(1)
  })
  it('resolves a legacy PR number through the existing provider lookup on selection', async () => {
    vi.mocked(readWorkspaceReferenceDetails).mockResolvedValue({ title: 'PR', url: prUrl })
    menu(referenceWorkspace)
    expect(readWorkspaceReferenceDetails).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('menuitem', { name: 'Open GitHub PR #7' }))
    await waitFor(() =>
      expect(openAppHttpLink).toHaveBeenCalledWith(prUrl, { worktreeId: referenceWorkspace.id })
    )
    expect(getWorkspaceReferenceRequest).toHaveBeenCalledWith(
      expect.objectContaining({ provider: 'github', number: 7 }),
      referenceWorkspace,
      referenceRepo
    )
  })
  it('shows no source action when the workspace has no task or PR', () => {
    menu({ ...referenceWorkspace, linkedPR: null })
    expect(screen.queryByRole('menuitem')).toBeNull()
  })
  it('keeps GitLab merge requests labelled as GitLab', () => {
    menu({
      ...referenceWorkspace,
      linkedPR: null,
      linkedItems: [
        {
          provider: 'gitlab',
          type: 'mr',
          number: 12,
          url: 'https://gitlab.example/team/repo/-/merge_requests/12'
        }
      ]
    })
    expect(screen.getByRole('menuitem', { name: 'Open GitLab MR !12' })).toBeTruthy()
  })
})

it('opens saved Plane compatibility links in the artifacts task UI', () => {
  menu({
    ...referenceWorkspace,
    linkedPR: null,
    linkedWorkItem: {
      ...plane,
      url: 'https://artifacts.stormbpmn.com/_c/plane/stormbpmn/browse/DEV-2087/'
    }
  })
  fireEvent.click(screen.getByRole('menuitem', { name: 'Open Plane task DEV-2087' }))
  expect(openAppHttpLink).toHaveBeenCalledWith(planeUrl, { worktreeId: referenceWorkspace.id })
})
