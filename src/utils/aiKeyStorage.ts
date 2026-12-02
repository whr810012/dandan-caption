import {
  DEFAULT_ENDPOINT,
  DEFAULT_MODEL,
  MODEL_ALIASES,
  RETIRED_MODELS,
  resolveModelId,
} from '../../server/caption-gen/defaults'
import { DEFAULT_SYSTEM_PROMPT } from '../../server/caption-gen/prompts'

const KEY_STORAGE = 'dandan.caption.arkApiKey'
const MODEL_STORAGE = 'dandan.caption.arkModel'
const ENDPOINT_STORAGE = 'dandan.caption.endpoint'
const PROMPT_STORAGE = 'dandan.caption.systemPrompt'

/** 默认模型（方舟 Seed-2.1-pro 260915，可看图） */
export const DEFAULT_ARK_MODEL = DEFAULT_MODEL
export const DEFAULT_CHAT_ENDPOINT = DEFAULT_ENDPOINT
export const MODEL_PLACEHOLDER = DEFAULT_MODEL
export { DEFAULT_SYSTEM_PROMPT }

export const ARK_API_KEY_URL = 'https://console.volcengine.com/ark/region:ark+cn-beijing/apiKey'
export const ARK_ENDPOINT_URL =
  'https://console.volcengine.com/ark/region:ark+cn-beijing/endpoint'
export const ARK_VISION_DOC_URL = 'https://www.volcengine.com/docs/82379/1399008?lang=zh'
export const ARK_SEED21_MODEL_URL =
  'https://console.volcengine.com/ark/region:cn-beijing/model/detail?name=doubao-seed-2-1-pro&agentMode=close'
export const DEEPSEEK_DOCS_URL = 'https://api-docs.deepseek.com/'

export function normalizeArkApiKey(raw: string): string {
  return raw
    .trim()
    .replace(/^Bearer\s+/i, '')
    .replace(/^["']|["']$/g, '')
    .trim()
}

/** 统一解析：别名升到当前默认，下线型号回退，空则用默认 */
export function resolveArkModel(model?: string | null): string {
  return resolveModelId(model)
}

/** 返回校验错误；空字符串表示可用。别名允许保存，保存时会升到当前默认。 */
export function validateArkModel(model: string): string {
  const value = model.trim()
  if (!value || MODEL_ALIASES[value]) return ''
  if (RETIRED_MODELS.has(value)) {
    return `「${value}」已不可用，请改用 ${DEFAULT_ARK_MODEL} 或其它可用 Model ID`
  }
  return ''
}

export function getArkApiKey(): string {
  try {
    return normalizeArkApiKey(localStorage.getItem(KEY_STORAGE) ?? '')
  } catch {
    return ''
  }
}

export function setArkApiKey(key: string): void {
  localStorage.setItem(KEY_STORAGE, normalizeArkApiKey(key))
}

export function clearArkApiKey(): void {
  localStorage.removeItem(KEY_STORAGE)
}

export function hasArkApiKey(): boolean {
  return getArkApiKey().length > 0
}

export function getArkModel(): string {
  try {
    const resolved = resolveArkModel(localStorage.getItem(MODEL_STORAGE))
    localStorage.setItem(MODEL_STORAGE, resolved)
    return resolved
  } catch {
    return DEFAULT_ARK_MODEL
  }
}

export function setArkModel(model: string): void {
  localStorage.setItem(MODEL_STORAGE, resolveArkModel(model))
}

export function getChatEndpoint(): string {
  try {
    const stored = localStorage.getItem(ENDPOINT_STORAGE)?.trim()
    return stored || DEFAULT_CHAT_ENDPOINT
  } catch {
    return DEFAULT_CHAT_ENDPOINT
  }
}

export function setChatEndpoint(endpoint: string): void {
  const value = endpoint.trim()
  if (!value || value === DEFAULT_CHAT_ENDPOINT) {
    localStorage.removeItem(ENDPOINT_STORAGE)
    return
  }
  localStorage.setItem(ENDPOINT_STORAGE, value)
}

export function getSystemPrompt(): string {
  try {
    const stored = localStorage.getItem(PROMPT_STORAGE)
    if (stored == null) return DEFAULT_SYSTEM_PROMPT
    return stored
  } catch {
    return DEFAULT_SYSTEM_PROMPT
  }
}

export function setSystemPrompt(prompt: string): void {
  const value = prompt.trim()
  if (!value || value === DEFAULT_SYSTEM_PROMPT.trim()) {
    localStorage.removeItem(PROMPT_STORAGE)
    return
  }
  localStorage.setItem(PROMPT_STORAGE, prompt)
}

export function resetSystemPrompt(): void {
  localStorage.removeItem(PROMPT_STORAGE)
}

export function isCustomSystemPrompt(): boolean {
  try {
    return localStorage.getItem(PROMPT_STORAGE) != null
  } catch {
    return false
  }
}
