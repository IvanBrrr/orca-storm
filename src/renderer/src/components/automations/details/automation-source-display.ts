import { translate } from '@/i18n/i18n'
import { getTaskProviderIdentityLabel, getTaskProviderLabel } from '../../task-provider-labels'
import type { Translate } from '@/i18n/use-translate'
import { getExecutionHostLabel } from '../../../../../shared/execution-host/execution-host'
import type { TaskSourceContext } from '../../../../../shared/work-items/task-source-context'

export type AutomationSourceDisplay = {
  label: string
  title: string
}

export function getAutomationSourceDisplay(
  sourceContext: TaskSourceContext | null | undefined,
  hostLabelById?: ReadonlyMap<string, string>,
  t: Translate = translate
): AutomationSourceDisplay | null {
  if (!sourceContext) {
    return null
  }
  const providerLabel = getTaskProviderLabel(sourceContext.provider)
  const hostLabel =
    hostLabelById?.get(sourceContext.hostId) ?? getExecutionHostLabel(sourceContext.hostId)
  const identityLabel = getSourceIdentityLabel(sourceContext)
  const label = [providerLabel, hostLabel, identityLabel]
    .filter((part): part is string => Boolean(part))
    .join(' · ')
  const title = [
    t('auto.components.taskSourceContextSummary.providerSourceTitle', '{{provider}} source', {
      provider: providerLabel
    }),
    t('auto.components.taskSourceContextSummary.hostTitle', 'Host: {{hosts}}', {
      hosts: hostLabel
    }),
    sourceContext.accountLabel
      ? t('auto.components.taskSourceContextSummary.accountTitle', 'Account: {{accounts}}', {
          accounts: sourceContext.accountLabel
        })
      : null,
    identityLabel
      ? t('auto.components.taskSourceContextSummary.sourceTitle', 'Source: {{source}}', {
          source: identityLabel
        })
      : null
  ]
    .filter((part): part is string => Boolean(part))
    .join(' · ')
  return { label, title }
}

function getSourceIdentityLabel(sourceContext: TaskSourceContext): string | null {
  // A stored identity is authoritative even when it yields no label: falling
  // back to accountLabel here would append a second source to the row.
  if (sourceContext.providerIdentity) {
    return getTaskProviderIdentityLabel(sourceContext.providerIdentity)
  }
  return sourceContext.accountLabel ?? sourceContext.repoId ?? null
}
