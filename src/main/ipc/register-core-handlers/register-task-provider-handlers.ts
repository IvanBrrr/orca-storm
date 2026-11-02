import type { Store } from '../../persistence/loading-store/store'
import type { StatsCollector } from '../../stats/collector'
import type { CommitMessageAgentEnvironmentResolvers } from '../../text-generation/commit-message-agent-environment'
import { registerGitHubHandlers } from '../github'
import { registerGitLabHandlers } from '../gitlab'
import { registerHostedReviewHandlers } from '../hosted-review'
import { registerLinearHandlers } from '../linear/register-handlers'
import { registerJiraHandlers } from '../jira/register-handlers'
import { registerJiraIssueSummaryGenerationHandlers } from '../jira/issue-summary-generation'
import { registerPlaneHandlers } from '../plane'
import { registerBitbucketHandlers } from '../bitbucket'

export function registerTaskProviderHandlers(
  store: Store,
  stats: StatsCollector,
  commitMessageAgentEnv?: CommitMessageAgentEnvironmentResolvers
): void {
  registerGitHubHandlers(store, stats)
  registerGitLabHandlers(store)
  registerHostedReviewHandlers(store, stats)
  registerLinearHandlers()
  registerJiraHandlers()
  registerJiraIssueSummaryGenerationHandlers(store, commitMessageAgentEnv)
  registerPlaneHandlers()
  registerBitbucketHandlers()
}
