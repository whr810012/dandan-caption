import { DEFAULT_ENDPOINT, DEFAULT_MODEL } from './defaults'
import { resolveSystemPrompt } from './prompts'
import { buildUserText, extractJsonObject, normalizeCaptionResult } from './parse'
import type { CaptionPlatformResult } from './types'

export { DEFAULT_ENDPOINT, DEFAULT_MODEL }

const MODEL_ALIASES: Record<string, string> = {
  'doubao-seed-2-1-pro': DEFAULT_MODEL,
}

const INVALID_MODELS = new Set([
  'doubao-1.5-vision-pro-32k-250115',
  'doubao-1.5-vision-pro',
  'doubao-1-5-vision-pro-32k-250115',
  'doubao-seed-1-6-vision-250815',
])

export function resolveModelId(model?: string): string {
  const value = model?.trim() || ''
  if (!value || INVALID_MODELS.has(value)) return DEFAULT_MODEL
  if (MODEL_ALIASES[value]) return MODEL_ALIASES[value]
  return value
}

/**
 * 把用户填写的 Base URL 规范成 …/chat/completions。
 * 支持完整路径、/v1、厂商根域名（如 https://api.deepseek.com）。
 */
export function normalizeChatCompletionsUrl(raw?: string | null): string {
  const fallback = DEFAULT_ENDPOINT
  let value = (raw ?? '').trim()
  if (!value) return fallback

  try {
    // 允许无协议时补 https
    if (!/^https?:\/\//i.test(value)) {
      value = `https://${value}`
    }
    const url = new URL(value)
    if (!/^https?:$/i.test(url.protocol)) {
      throw new Error('仅支持 http(s) 协议')
    }
    let path = url.pathname.replace(/\/+$/, '') || ''
    if (path.endsWith('/chat/completions')) {
      url.pathname = path
      return url.toString().replace(/\/$/, '')
    }
    if (
      path.endsWith('/v1') ||
      path.endsWith('/api/v3') ||
      path.endsWith('/compatible-mode/v1')
    ) {
      url.pathname = `${path}/chat/completions`
      return url.toString().replace(/\/$/, '')
    }
    if (!path || path === '/') {
      url.pathname = '/chat/completions'
      return url.toString().replace(/\/$/, '')
    }
    url.pathname = `${path}/chat/completions`
    return url.toString().replace(/\/$/, '')
  } catch {
    throw new Error('API Base URL 无效，请填写可访问的 OpenAI 兼容地址')
  }
}

function shouldSendReasoningEffort(endpoint: string): boolean {
  try {
    const host = new URL(endpoint).hostname
    return host === 'ark.cn-beijing.volces.com' || host.endsWith('.volces.com')
  } catch {
    return false
  }
}

export type ChatVisionOptions = {
  apiKey: string
  images: string[]
  tone?: string
  mediaHint?: string
  model?: string
  endpoint?: string
  systemPrompt?: string
}

type ContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } }

/**
 * 调用任意 OpenAI 兼容 Chat Completions（多模态 image_url）。
 * 看图能力取决于用户所选模型；不支持视觉时由上游返回错误。
 */
export async function callChatCompletionsVision(
  options: ChatVisionOptions,
): Promise<CaptionPlatformResult> {
  const model = resolveModelId(options.model)
  const endpoint = normalizeChatCompletionsUrl(options.endpoint)
  const systemPrompt = resolveSystemPrompt(options.systemPrompt)
  const apiKey = options.apiKey
    .trim()
    .replace(/^Bearer\s+/i, '')
    .replace(/^["']|["']$/g, '')
    .trim()
  if (!apiKey) {
    throw new Error('API Key 为空')
  }

  const content: ContentPart[] = options.images.map((url) => ({
    type: 'image_url',
    image_url: { url },
  }))
  content.push({ type: 'text', text: buildUserText(options.tone, options.mediaHint) })

  const body: Record<string, unknown> = {
    model,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content },
    ],
    temperature: 0.7,
  }

  // 方舟 Seed 专用；其它厂商（DeepSeek / OpenAI 等）勿带，避免 400
  if (shouldSendReasoningEffort(endpoint)) {
    body.reasoning_effort = 'minimal'
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(55_000),
  })

  const rawText = await response.text()
  let payload: Record<string, unknown> = {}
  try {
    payload = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {}
  } catch {
    throw new Error(`模型服务返回非 JSON（HTTP ${response.status}）`)
  }

  if (!response.ok) {
    const errObj = payload.error as { message?: string } | string | undefined
    const message =
      typeof errObj === 'string'
        ? errObj
        : errObj?.message || (payload.message as string) || `模型请求失败（HTTP ${response.status}）`
    throw new Error(message)
  }

  const choices = payload.choices as Array<{ message?: { content?: string | ContentPart[] } }> | undefined
  const rawContent = choices?.[0]?.message?.content
  let contentText = ''
  if (typeof rawContent === 'string') {
    contentText = rawContent
  } else if (Array.isArray(rawContent)) {
    contentText = rawContent
      .map((part) => {
        if (part && typeof part === 'object' && 'text' in part) {
          return String(part.text ?? '')
        }
        return ''
      })
      .join('')
  }
  if (!contentText) {
    throw new Error('模型未返回文案内容')
  }

  return normalizeCaptionResult(extractJsonObject(contentText))
}

/** @deprecated 使用 callChatCompletionsVision */
export const callArkVision = callChatCompletionsVision
