import { useEffect, useMemo, useState } from 'react'
import { createNonSecureContextUuid as createBrowserUuid } from '../../../../shared/identifiers/non-secure-context-uuid'
import {
  planeGetWorkItem,
  planeSearchWorkItems,
  planeStatus,
  planeCancelSearchWorkItems
} from '@/runtime/runtime-plane-client'
import { buildTaskSourceContextFromRepo } from '../../../../shared/work-items/task-source-context'
import { parsePlaneWorkItemKey } from '../../../../shared/plane-work-item-key-search'
import { buildPlaneWorkItemUrl } from '../../../../shared/plane-work-item-url'
import {
  isSmartWorkspaceSourceQueryWithinLimit,
  type SmartWorkspaceSourceRow
} from '../../../../shared/new-workspace/smart-workspace-source-results'
import type { RepoOption } from './name-field/smart-workspace-name-field-model'

type PlaneRow = Extract<SmartWorkspaceSourceRow, { kind: 'plane' }>

export function useSmartWorkspacePlaneSearch(args: {
  repo: RepoOption | null
  query: string
  enabled: boolean
}) {
  const context = useMemo(
    () =>
      args.repo
        ? buildTaskSourceContextFromRepo({
            provider: 'plane',
            projectId: args.repo.id,
            repo: args.repo
          })
        : null,
    [args.repo]
  )
  const [state, setState] = useState<{
    context: typeof context
    query: string
    rows: PlaneRow[]
    loading: boolean
  }>({ context: null, query: '', rows: [], loading: false })
  const query = args.query.trim()
  useEffect(() => {
    if (!args.enabled || !context || !query || !isSmartWorkspaceSourceQueryWithinLimit(query)) {
      return
    }
    let stale = false
    const requestIds: string[] = []
    setState({ context, query, rows: [], loading: true })
    void (async () => {
      const status = await planeStatus(context)
      if (stale || !status.connected) {
        return []
      }
      const selection = status.selectedWorkspaceId ?? status.activeWorkspaceId
      const workspaces = (status.workspaces ?? []).filter(
        (workspace) => selection === 'all' || workspace.id === selection
      )
      const results = await Promise.allSettled(
        workspaces.map(async (workspace) => {
          const key = parsePlaneWorkItemKey(query)
          const requestId = createBrowserUuid()
          requestIds.push(requestId)
          const items = key
            ? await planeGetWorkItem(context, {
                key: query.toUpperCase(),
                workspaceId: workspace.id
              }).then((item) =>
                item
                  ? [
                      {
                        ...item,
                        projectId: item.project.id,
                        projectIdentifier: item.project.identifier
                      }
                    ]
                  : []
              )
            : await planeSearchWorkItems(context, {
                search: query,
                limit: 12,
                workspaceId: workspace.id,
                requestId
              })
          return items.map((item): PlaneRow => ({
            kind: 'plane',
            value: `plane-${workspace.id}-${item.id}`,
            issue: {
              key: item.key,
              title: item.title,
              url: buildPlaneWorkItemUrl(workspace, item.key)
            },
            sourceContext: {
              ...context,
              providerIdentity: {
                provider: 'plane',
                workspaceId: workspace.id,
                workspaceSlug: workspace.slug,
                projectId: item.projectId,
                projectIdentifier: item.projectIdentifier
              }
            }
          }))
        })
      )
      return results
        .flatMap((result) => (result.status === 'fulfilled' ? result.value : []))
        .slice(0, 12)
    })()
      .then((rows) => {
        if (!stale) {
          setState({ context, query, rows, loading: false })
        }
      })
      .catch(() => {
        if (!stale) {
          setState({ context, query, rows: [], loading: false })
        }
      })
    return () => {
      stale = true
      for (const requestId of requestIds) {
        void planeCancelSearchWorkItems(context, requestId).catch(() => {})
      }
    }
  }, [args.enabled, context, query])
  const current = args.enabled && state.context === context && state.query === query
  return { planeRows: current ? state.rows : [], planeLoading: current && state.loading }
}
