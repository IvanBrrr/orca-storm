import { lazyZodSchema } from '../schema/lazy-zod-schema'
import { z } from 'zod'
import { PLANE_PRIORITIES } from '../plane-types'
import { OptionalString, requiredString } from './rpc-param-primitives'

// Why: the IPC boundary clamps its limits, so the RPC boundary must too or a
// remote client can send limit: 0 (an empty list reported as truncated) or a
// negative limit (silently drops the last row).
const boundedLimit = (max: number) => z.coerce.number().int().min(1).max(max).optional()

export const WorkspaceScope = lazyZodSchema(() =>
  z.object({ workspaceId: OptionalString }).optional()
)

export const Connect = lazyZodSchema(() =>
  z.object({
    baseUrl: requiredString('Plane URL is required'),
    workspaceSlug: requiredString('Workspace slug is required'),
    apiToken: requiredString('API token is required'),
    appUrl: OptionalString
  })
)

export const SelectWorkspace = lazyZodSchema(() =>
  z.object({
    workspaceId: requiredString('Workspace is required')
  })
)

// The renderer echoes back a project it read from plane.listProjects; the
// identifier and name only feed display keys and links, never authorization.
export const Project = lazyZodSchema(() =>
  z
    .object({
      id: requiredString('Project id is required'),
      identifier: requiredString('Project identifier is required'),
      name: OptionalString
    })
    // Normalized here so handlers receive a complete PlaneProject, matching what
    // the local IPC path builds.
    .transform((value) => {
      const identifier = value.identifier.trim().toUpperCase()
      return { id: value.id.trim(), identifier, name: value.name?.trim() || identifier }
    })
)

export const ProjectScope = lazyZodSchema(() =>
  z.object({
    project: Project,
    workspaceId: OptionalString
  })
)

export const ListWorkItems = lazyZodSchema(() =>
  ProjectScope.extend({
    orderBy: OptionalString,
    limit: boundedLimit(2000),
    filters: z
      .object({
        search: OptionalString,
        stateIds: z.array(z.string()).optional(),
        assigneeIds: z.array(z.string()).optional(),
        priorities: z.array(z.enum(PLANE_PRIORITIES)).optional(),
        stateId: OptionalString,
        assigneeId: OptionalString,
        priority: z.enum(PLANE_PRIORITIES).optional(),
        unassigned: z.boolean().optional(),
        labelIds: z.array(z.string()).optional()
      })
      .optional()
  })
)

export const GetWorkItem = lazyZodSchema(() =>
  z.object({
    key: requiredString('Work item key is required'),
    workspaceId: OptionalString,
    project: Project.optional()
  })
)

export const SearchWorkItems = lazyZodSchema(() =>
  z.object({
    search: requiredString('Missing search text'),
    limit: boundedLimit(100),
    projectId: OptionalString,
    workspaceId: OptionalString
  })
)

export const WorkItemScope = lazyZodSchema(() =>
  ProjectScope.extend({
    workItemId: requiredString('Work item id is required')
  })
)

const NullableStringArray = lazyZodSchema(() => z.union([z.array(z.string()), z.null()]).optional())

export const UpdateWorkItem = lazyZodSchema(() =>
  WorkItemScope.extend({
    updates: z.object({
      title: OptionalString,
      stateId: OptionalString,
      priority: z.enum(PLANE_PRIORITIES).optional(),
      assigneeIds: NullableStringArray,
      labelIds: NullableStringArray,
      targetDate: z.union([z.string(), z.null()]).optional()
    })
  })
)

export const AddComment = lazyZodSchema(() =>
  WorkItemScope.extend({
    body: requiredString('A comment needs some text')
  })
)

export const CreateWorkItem = lazyZodSchema(() =>
  ProjectScope.extend({
    title: requiredString('Title is required'),
    description: OptionalString,
    stateId: OptionalString,
    priority: z.enum(PLANE_PRIORITIES).optional(),
    assigneeIds: z.array(z.string()).optional(),
    labelIds: z.array(z.string()).optional()
  })
)

export const ProjectId = lazyZodSchema(() =>
  z.object({
    projectId: requiredString('Project id is required'),
    workspaceId: OptionalString
  })
)
