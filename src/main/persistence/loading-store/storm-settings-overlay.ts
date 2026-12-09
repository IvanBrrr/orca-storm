import { createHash } from 'node:crypto'
import type { StoreRuntimeState } from './store-runtime-state'
import {
  PROTECTED_SECRET_SLOT,
  type ProtectedSecretRetentionUpdate
} from '../../credentials/protected-secret-persistence'
import { stripRetiredGlobalSettings } from '../applying-settings/terminal-settings-migrations'
import { LEGACY_OPENCODE_GO_API_KEY_SLOT } from './profile-loading/legacy-opencode-go-api-key-migration'
import type { GlobalSettings } from '../../../shared/settings/global-settings-types'
import { homedir } from 'node:os'
import { getDefaultPersistedState } from '../../../shared/orca-profiles/constants'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { normalizeVisibleTaskProviders } from '../../../shared/work-items/task-providers'
import {
  durableWriteTempPath,
  writeFileDurableIfCurrent,
  writeFileDurableSync
} from '../../filesystem/durable-file-write'

export function stormSettingsPath(dataFile: string): string {
  return join(dirname(dataFile), 'orca-storm-settings.json')
}

export function readStormSettings(dataFile: string): Record<string, unknown> | null {
  const file = stormSettingsPath(dataFile)
  if (!existsSync(file)) {
    return null
  }
  try {
    const value: unknown = JSON.parse(readFileSync(file, 'utf-8'))
    return typeof value === 'object' && value !== null && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value))
      : null
  } catch (error) {
    console.warn('[persistence] Could not read Storca settings:', error)
    return null
  }
}

export function defaultStormTaskProviders(
  canonicalSettings: Record<string, unknown>,
  stormSettings: Record<string, unknown> | null
): Record<string, unknown> {
  if (stormSettings?.visibleTaskProvidersDefaultedForPlane === true) {
    return stormSettings
  }

  const settings = { ...canonicalSettings, ...stormSettings }
  const providers = normalizeVisibleTaskProviders(settings.visibleTaskProviders)
  const visibleTaskProviders = providers.filter((provider) => provider !== 'jira')
  if (!visibleTaskProviders.includes('plane')) {
    visibleTaskProviders.push('plane')
  }

  return {
    ...stormSettings,
    visibleTaskProviders,
    defaultTaskSource: settings.defaultTaskSource === 'jira' ? 'plane' : settings.defaultTaskSource,
    visibleTaskProvidersDefaultedForPlane: true
  }
}

export async function writeStormSettingsIfCurrent(
  dataFile: string,
  payload: Buffer,
  isCurrent: () => boolean
): Promise<boolean> {
  const file = stormSettingsPath(dataFile)
  await mkdir(dirname(file), { recursive: true })
  return writeFileDurableIfCurrent(
    durableWriteTempPath(file),
    file,
    payload.toString('utf-8'),
    isCurrent
  )
}

export function writeStormSettingsSync(dataFile: string, payload: Buffer): void {
  const file = stormSettingsPath(dataFile)
  mkdirSync(dirname(file), { recursive: true })
  writeFileDurableSync(durableWriteTempPath(file), file, payload)
}

export function loadStormSettingsOverlay(
  dataFile: string,
  canonicalSettings: Record<string, unknown>
) {
  const saved = readStormSettings(dataFile)
  return {
    settings: defaultStormTaskProviders(canonicalSettings, saved),
    needsSave: saved?.visibleTaskProvidersDefaultedForPlane !== true
  }
}

export function applyStormSettingsOverlay(
  runtime: {
    stormSettingsOverlay?: boolean
    canonicalSettingsRaw?: GlobalSettings | null
    dataFile: string
    loadNeedsSave: boolean
  },
  settings: GlobalSettings,
  fresh = false
): GlobalSettings {
  if (!runtime.stormSettingsOverlay) {
    return settings
  }
  runtime.canonicalSettingsRaw = structuredClone(settings)
  const overlay = fresh
    ? { settings: defaultStormTaskProviders(settings, null), needsSave: true }
    : loadStormSettingsOverlay(runtime.dataFile, settings)
  runtime.loadNeedsSave ||= overlay.needsSave
  return Object.assign({}, settings, overlay.settings)
}

export function getDefaultEditionState(runtime: Parameters<typeof applyStormSettingsOverlay>[0]) {
  const state = getDefaultPersistedState(homedir())
  state.settings = applyStormSettingsOverlay(runtime, state.settings, true)
  return state
}

type SettingsSerializationRuntime = Pick<
  StoreRuntimeState,
  'state' | 'protectedSecrets' | 'originalExperimentalNativeChat'
> &
  Partial<Pick<StoreRuntimeState, 'stormSettingsOverlay' | 'lastStormSettingsHash'>>

export function serializeProfileSettings(
  runtime: SettingsSerializationRuntime,
  encrypt: (slot: string, plaintext: string) => string
) {
  return {
    ...stripRetiredGlobalSettings(runtime.state.settings),
    ...runtime.originalExperimentalNativeChat,
    opencodeSessionCookie: encrypt(
      PROTECTED_SECRET_SLOT.opencodeSessionCookie,
      runtime.state.settings.opencodeSessionCookie
    ),
    ...(runtime.protectedSecrets.sealedBlob(LEGACY_OPENCODE_GO_API_KEY_SLOT)
      ? { opencodeGoApiKey: encrypt(LEGACY_OPENCODE_GO_API_KEY_SLOT, '') }
      : {}),
    httpProxyUrl: encrypt(
      PROTECTED_SECRET_SLOT.httpProxyUrl,
      runtime.state.settings.httpProxyUrl ?? ''
    )
  }
}
export function buildStormSettingsPayload(runtime: SettingsSerializationRuntime):
  | {
      payload: Buffer
      stateHash: string
      protectedSecretUpdates: ProtectedSecretRetentionUpdate[]
    }
  | undefined {
  if (!runtime.stormSettingsOverlay) {
    return undefined
  }
  const settings = stripRetiredGlobalSettings(runtime.state.settings)
  const stateHash = createHash('sha256').update(JSON.stringify(settings)).digest('hex')
  if (stateHash === runtime.lastStormSettingsHash) {
    return undefined
  }
  const protectedSecretUpdates: ProtectedSecretRetentionUpdate[] = []
  const encrypted = serializeProfileSettings(runtime, (slot, plaintext) => {
    const result = runtime.protectedSecrets.encrypt(slot, plaintext)
    if (result.retentionUpdate) {
      protectedSecretUpdates.push(result.retentionUpdate)
    }
    return result.blob
  })
  return { payload: Buffer.from(JSON.stringify(encrypted)), stateHash, protectedSecretUpdates }
}
