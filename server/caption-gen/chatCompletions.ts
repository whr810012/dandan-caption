import { DEFAULT_ENDPOINT, DEFAULT_MODEL, resolveModelId } from './defaults'
import { resolveSystemPrompt } from './prompts'
import { buildUserText, extractJsonObject, normalizeCaptionResult } from './parse'
import type { CaptionPlatformResult } from './types'

export { DEFAULT_ENDPOINT, DEFAULT_MODEL, resolveModelId }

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

function isVolcesHost(endpoint: string): boolean {
  try {
    const host = new URL(endpoint).hostname
    return host === 'ark.cn-beijing.volces.com' || host.endsWith('.volces.com')
  } catch {
    return false
  }
}

/**
 * 只给豆包 Seed / 方舟接入点补「关掉深度思考」。
 * 其它模型（DeepSeek、Kimi、GLM、OpenAI、通义等）不带这些字段，避免 400。
 * ep- 只带 reasoning_effort：接入点背后多半是 Seed，但型号未知，thinking 字段更容易被拒。
 */
export function providerExtras(model: string, endpoint: string): Record<string, unknown> {
  if (!isVolcesHost(endpoint)) return {}
  if (model.startsWith('doubao-seed')) {
    return {
      reasoning_effort: 'minimal',
      thinking: { type: 'disabled' },
    }
  }
  if (model.startsWith('ep-')) {
    return { reasoning_effort: 'minimal' }
  }
  return {}
}

/** 上游拒绝了某个参数时，去掉对应字段再试一次。没有可删字段则返回 null。 */
export function withoutRejectedFields(
  body: Record<string, unknown>,
  message: string,
): Record<string, unknown> | null {
  const lower = message.toLowerCase()
  const next = { ...body }
  let changed = false
  const mentionsExtra = /reasoning_effort|thinking/.test(lower)
  const genericReject =
    /invalidparameter|invalid_request_error|unsupported parameter|unknown parameter|unrecognized|extra inputs are not permitted/.test(
      lower,
    )
  if ((mentionsExtra || genericReject) && ('reasoning_effort' in next || 'thinking' in next)) {
    delete next.reasoning_effort
    delete next.thinking
    changed = true
  }
  if (/temperature/.test(lower) && 'temperature' in next) {
    delete next.temperature
    changed = true
  }
  return changed ? next : null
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
    ...providerExtras(model, endpoint),
  }

  const payload = await postChat(endpoint, apiKey, body)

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

function errorMessage(payload: Record<string, unknown>, status: number): string {
  const errObj = payload.error as { message?: string } | string | undefined
  if (typeof errObj === 'string' && errObj.trim()) return errObj
  if (errObj && typeof errObj === 'object' && errObj.message) return errObj.message
  if (typeof payload.message === 'string' && payload.message.trim()) return payload.message
  return `模型请求失败（HTTP ${status}）`
}

async function postChat(
  endpoint: string,
  apiKey: string,
  body: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const payload = await postOnce(endpoint, apiKey, body)
  if (payload.ok) return payload.data

  const retryBody = withoutRejectedFields(body, payload.message)
  if (!retryBody) throw new Error(payload.message)

  const retried = await postOnce(endpoint, apiKey, retryBody)
  if (retried.ok) return retried.data
  throw new Error(retried.message)
}

async function postOnce(
  endpoint: string,
  apiKey: string,
  body: Record<string, unknown>,
): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; message: string }> {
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
    return { ok: false, message: `模型服务返回非 JSON（HTTP ${response.status}）` }
  }

  if (!response.ok) {
    return { ok: false, message: errorMessage(payload, response.status) }
  }
  return { ok: true, data: payload }
}

/** @deprecated 使用 callChatCompletionsVision */
export const callArkVision = callChatCompletionsVision
