import type { OrcaRuntimeRpcServer } from '../../runtime/rpc/server/runtime-rpc'
import { mainProcessState as state } from '../main-process-state'
import { startDesktopRelayService } from '../cloud-startup/main-process-relay-startup'
import { connectDesktopConnectorCloud } from '../cloud-startup/main-process-connector-startup'
import { startDesktopPushService } from '../cloud-startup/main-process-push-startup'
import { startTelegramIntegration } from '../telegram-startup'

export async function startDesktopIntegrations(runtimeRpc: OrcaRuntimeRpcServer): Promise<void> {
  startDesktopRelayService(runtimeRpc)
  connectDesktopConnectorCloud()
  await state.initialProxyApplicationReady
  startDesktopPushService(runtimeRpc)
  if (state.runtime) {
    startTelegramIntegration(state.runtime)
  }
}
