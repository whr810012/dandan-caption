/** @deprecated 兼容旧引用，请改用 chatCompletions.ts */
export {
  DEFAULT_ENDPOINT,
  DEFAULT_MODEL,
  callArkVision,
  callChatCompletionsVision,
  normalizeChatCompletionsUrl,
  resolveModelId,
} from './chatCompletions'
export type { ChatVisionOptions as ArkCallOptions } from './chatCompletions'
