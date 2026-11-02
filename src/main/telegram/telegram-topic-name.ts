import type { TelegramSession } from './telegram-session-port'

export function telegramTopicName(session: TelegramSession): string {
  const workspace = Array.from(session.workspaceName?.trim() ?? '')
    .slice(0, 64)
    .join('')
  const conversation = session.name.trim() || `Новая сессия ${session.agent}`
  const name = workspace ? `${workspace} · ${conversation}` : conversation
  return Array.from(name).slice(0, 128).join('')
}
