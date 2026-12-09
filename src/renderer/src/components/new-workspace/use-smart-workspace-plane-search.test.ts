// @vitest-environment happy-dom
import { cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSmartWorkspacePlaneSearch } from './use-smart-workspace-plane-search'
import {
  planeGetWorkItem,
  planeSearchWorkItems,
  planeStatus,
  planeCancelSearchWorkItems
} from '@/runtime/runtime-plane-client'
import type { RepoOption } from './name-field/smart-workspace-name-field-model'

vi.mock('@/runtime/runtime-plane-client', () => ({
  planeStatus: vi.fn(),
  planeGetWorkItem: vi.fn(),
  planeSearchWorkItems: vi.fn(),
  planeCancelSearchWorkItems: vi.fn(async () => {})
}))
const repo: RepoOption = {
  id: 'repo',
  displayName: 'review',
  badgeColor: '',
  addedAt: 0,
  path: '/review',
  executionHostId: 'ssh:box'
}
const workspace = {
  id: 'ws',
  name: 'Storm',
  slug: 'storm',
  baseUrl: 'https://plane.example',
  appUrl: 'https://plane.example'
}
const item = {
  id: 'item',
  key: 'DEV-2087',
  sequenceId: 2087,
  title: 'Task title',
  projectId: 'project',
  projectIdentifier: 'DEV'
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(planeStatus).mockResolvedValue({
    connected: true,
    viewer: null,
    selectedWorkspaceId: 'ws',
    workspaces: [workspace]
  })
  vi.mocked(planeSearchWorkItems).mockResolvedValue([item])
})
afterEach(cleanup)

describe('Smart Plane source search', () => {
  it('searches text on the repository host and binds the workspace and project', async () => {
    const { result } = renderHook(() =>
      useSmartWorkspacePlaneSearch({ repo, query: 'Task', enabled: true })
    )
    await waitFor(() => expect(result.current.planeRows).toHaveLength(1))
    expect(planeSearchWorkItems).toHaveBeenCalledWith(
      expect.objectContaining({ provider: 'plane', hostId: 'ssh:box' }),
      expect.objectContaining({ search: 'Task', workspaceId: 'ws', limit: 12 })
    )
    expect(result.current.planeRows[0]).toMatchObject({
      issue: {
        key: 'DEV-2087',
        title: 'Task title',
        url: 'https://plane.example/storm/browse/DEV-2087/'
      },
      sourceContext: {
        hostId: 'ssh:box',
        providerIdentity: {
          provider: 'plane',
          workspaceId: 'ws',
          projectId: 'project',
          projectIdentifier: 'DEV'
        }
      }
    })
  })
  it('resolves a full key directly without fuzzy search', async () => {
    vi.mocked(planeGetWorkItem).mockResolvedValue({
      ...item,
      project: { id: 'project', identifier: 'DEV', name: 'Development' },
      state: { id: 'open', name: 'Open', group: 'started' },
      labels: [],
      assignees: [],
      priority: 'none',
      createdAt: '',
      updatedAt: '',
      url: 'https://plane.example/task'
    })
    const { result } = renderHook(() =>
      useSmartWorkspacePlaneSearch({ repo, query: 'dev-2087', enabled: true })
    )
    await waitFor(() => expect(result.current.planeRows).toHaveLength(1))
    expect(planeGetWorkItem).toHaveBeenCalledWith(expect.anything(), {
      key: 'DEV-2087',
      workspaceId: 'ws'
    })
    expect(planeSearchWorkItems).not.toHaveBeenCalled()
  })
  it('keeps healthy workspaces when another workspace is inaccessible', async () => {
    vi.mocked(planeStatus).mockResolvedValue({
      connected: true,
      viewer: null,
      selectedWorkspaceId: 'all',
      workspaces: [workspace, { ...workspace, id: 'denied' }]
    })
    vi.mocked(planeSearchWorkItems).mockImplementation(async (_, args) => {
      if (args.workspaceId === 'denied') {
        throw new Error('Forbidden')
      }
      return [item]
    })
    const { result } = renderHook(() =>
      useSmartWorkspacePlaneSearch({ repo, query: 'Task', enabled: true })
    )
    await waitFor(() => expect(result.current.planeRows).toHaveLength(1))
    expect(result.current.planeLoading).toBe(false)
  })
  it('hides old results and cancels search when disabled', async () => {
    const { result, rerender } = renderHook(
      ({ enabled }) => useSmartWorkspacePlaneSearch({ repo, query: 'Task', enabled }),
      { initialProps: { enabled: true } }
    )
    await waitFor(() => expect(result.current.planeRows).toHaveLength(1))
    rerender({ enabled: false })
    expect(result.current.planeRows).toEqual([])
    expect(planeCancelSearchWorkItems).toHaveBeenCalled()
  })
  it('does not search empty input or an unavailable source', () => {
    renderHook(() => useSmartWorkspacePlaneSearch({ repo, query: '', enabled: true }))
    renderHook(() => useSmartWorkspacePlaneSearch({ repo, query: 'DEV-2087', enabled: false }))
    expect(planeStatus).not.toHaveBeenCalled()
  })
  it('does not replace a newer query with a late response', async () => {
    let finish: ((value: (typeof item)[]) => void) | undefined
    vi.mocked(planeSearchWorkItems).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve
        })
    )
    const { result, rerender } = renderHook(
      ({ query }) => useSmartWorkspacePlaneSearch({ repo, query, enabled: true }),
      { initialProps: { query: 'old' } }
    )
    await waitFor(() => expect(finish).toBeDefined())
    rerender({ query: 'new' })
    await waitFor(() => expect(result.current.planeRows).toHaveLength(1))
    finish?.([])
    await waitFor(() => expect(result.current.planeLoading).toBe(false))
    expect(result.current.planeRows).toHaveLength(1)
  })
})
