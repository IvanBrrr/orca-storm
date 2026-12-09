import { assertIntegrationCredentialCaller } from '../callers/integration-credential-caller'
import { defineMethod, notShared } from '../core'
import {
  AddComment,
  Connect,
  CreateWorkItem,
  GetWorkItem,
  ListWorkItems,
  ProjectId,
  SearchWorkItems,
  SelectWorkspace,
  UpdateWorkItem,
  WorkItemScope,
  WorkspaceScope
} from '../../../../shared/rpc-contract/plane-params'

/**
 * Registered unconditionally for every build, so `plane.provider.v1` is a
 * STATIC capability advertised by getStatus() automatically — clients gate on
 * it to avoid calling a host that predates the Plane provider.
 */
export const PLANE_METHODS = [
  defineMethod({
    name: 'plane.connect',
    ...notShared('accounts-admin'),
    params: Connect,
    handler: async (params, context) => {
      assertIntegrationCredentialCaller(
        context,
        'Change Plane access in Storca Settings > Integrations.'
      )
      return context.runtime.planeConnect({
        baseUrl: params.baseUrl.trim(),
        workspaceSlug: params.workspaceSlug.trim(),
        apiToken: params.apiToken.trim(),
        ...(params.appUrl ? { appUrl: params.appUrl.trim() } : {})
      })
    }
  }),
  defineMethod({
    name: 'plane.disconnect',
    ...notShared('accounts-admin'),
    params: WorkspaceScope,
    handler: async (params, context) => {
      assertIntegrationCredentialCaller(
        context,
        'Change Plane access in Storca Settings > Integrations.'
      )
      return context.runtime.planeDisconnect(params?.workspaceId)
    }
  }),
  defineMethod({
    name: 'plane.status',
    ...notShared('workspace'),
    params: null,
    handler: async (_params, { runtime }) => runtime.planeStatus()
  }),
  defineMethod({
    name: 'plane.selectWorkspace',
    ...notShared('accounts-admin'),
    params: SelectWorkspace,
    handler: async (params, context) => {
      assertIntegrationCredentialCaller(
        context,
        'Change Plane access in Storca Settings > Integrations.'
      )
      return context.runtime.planeSelectWorkspace(params.workspaceId)
    }
  }),
  defineMethod({
    name: 'plane.testConnection',
    ...notShared('workspace'),
    params: WorkspaceScope,
    handler: async (params, { runtime }) => runtime.planeTestConnection(params?.workspaceId)
  }),
  defineMethod({
    name: 'plane.listProjects',
    ...notShared('workspace'),
    params: WorkspaceScope,
    handler: async (params, { runtime }) => runtime.planeListProjects(params?.workspaceId)
  }),
  defineMethod({
    name: 'plane.listStates',
    ...notShared('workspace'),
    params: ProjectId,
    handler: async (params, { runtime }) =>
      runtime.planeListStates(params.projectId, params.workspaceId)
  }),
  defineMethod({
    name: 'plane.listLabels',
    ...notShared('workspace'),
    params: ProjectId,
    handler: async (params, { runtime }) =>
      runtime.planeListLabels(params.projectId, params.workspaceId)
  }),
  defineMethod({
    name: 'plane.listMembers',
    ...notShared('workspace'),
    params: WorkspaceScope,
    handler: async (params, { runtime }) => runtime.planeListMembers(params?.workspaceId)
  }),
  defineMethod({
    name: 'plane.listWorkItems',
    ...notShared('workspace'),
    params: ListWorkItems,
    handler: async (params, { runtime }) => runtime.planeListWorkItems(params)
  }),
  defineMethod({
    name: 'plane.getWorkItem',
    ...notShared('workspace'),
    params: GetWorkItem,
    handler: async (params, { runtime }) => runtime.planeGetWorkItem(params)
  }),
  defineMethod({
    name: 'plane.searchWorkItems',
    ...notShared('workspace'),
    params: SearchWorkItems,
    // Why: search is hit per keystroke. Forwarding the transport signal lets a
    // disconnecting client release the request instead of running it to
    // completion against Plane's 60/minute budget.
    handler: async (params, { runtime, signal }) =>
      runtime.planeSearchWorkItems({ ...params, ...(signal ? { signal } : {}) })
  }),
  defineMethod({
    name: 'plane.workItemComments',
    ...notShared('workspace'),
    params: WorkItemScope,
    handler: async (params, { runtime }) => runtime.planeWorkItemComments(params)
  }),
  defineMethod({
    name: 'plane.updateWorkItem',
    ...notShared('workspace'),
    params: UpdateWorkItem,
    handler: async (params, { runtime }) => runtime.planeUpdateWorkItem(params)
  }),
  defineMethod({
    name: 'plane.addComment',
    ...notShared('workspace'),
    params: AddComment,
    handler: async (params, { runtime }) => runtime.planeAddComment(params)
  }),
  defineMethod({
    name: 'plane.createWorkItem',
    ...notShared('workspace'),
    params: CreateWorkItem,
    handler: async (params, { runtime }) => runtime.planeCreateWorkItem(params)
  })
]
