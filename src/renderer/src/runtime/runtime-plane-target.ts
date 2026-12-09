import type { GlobalSettings } from '../../../shared/settings/global-settings-types'
import type { TaskSourceContext } from '../../../shared/work-items/task-source-context'
import type { RuntimeClientTarget } from '../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { defaultScopeHost } from '@/runtime/hosts/selection/default-creation-host'
import { taskSourceRuntimeTarget } from '@/lib/work-items/task-source-runtime-target'

export type RuntimePlaneSettings =
  | Pick<GlobalSettings, 'activeRuntimeEnvironmentId'>
  | TaskSourceContext
  | null
  | undefined

function isTaskSourceRuntimeSettings(
  settings: RuntimePlaneSettings
): settings is TaskSourceContext {
  return settings !== null && settings !== undefined && 'kind' in settings
}

export function getPlaneRuntimeTarget(settings: RuntimePlaneSettings): RuntimeClientTarget {
  return isTaskSourceRuntimeSettings(settings)
    ? taskSourceRuntimeTarget(settings)
    : defaultScopeHost(settings)
}
