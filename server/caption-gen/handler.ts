import { callChatCompletionsVision, resolveModelId } from './chatCompletions'
import { estimateBase64Bytes } from './parse'
import { MAX_SYSTEM_PROMPT_CHARS } from './prompts'
import type { CaptionGenRequest, CaptionGenResponse, CaptionPlatformResult, HandlerEnv } from './types'

const DEFAULT_MAX_PAYLOAD = 5.5 * 1024 * 1024
const MAX_IMAGES = 9

export function corsHeaders(origin = '*', contentType = 'application/json'): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Content-Type': contentType,
  }
}

function mockResult(tone?: string): CaptionPlatformResult {
  const mood = tone?.trim()
  const shortMood = mood ? mood.slice(0, 6) : ''
  return {
    xhs: {
      title: shortMood ? `${shortMood}，就这一杯` : '拉花散了，咖啡还热',
      body: [
        '窗边一杯美式，拉花已经糊成一圈。光打在杯壁上，桌子是木色的。',
        mood
          ? `按「${mood}」来说，就写看得见的。没有店名，就不编。你要是在，会先拍还是先喝？`
          : '没有店名，就不编。你要是在，会先拍还是先喝？',
      ].join('\n\n'),
      tags: ['美式', '窗边', '手冲咖啡'],
    },
    douyin: {
      title: shortMood ? `${shortMood}看这杯` : '三秒，拉花没了',
      script: '先看杯子。拉花还在的时候没拍上，散开才按的快门。热气还在。你是会等它好看，还是先喝掉？',
      tags: ['咖啡', '随手拍'],
    },
    moments: {
      text: mood ? `${shortMood}。拉花散了，咖啡还是热的。` : '拉花散了，咖啡还是热的。',
    },
  }
}

export async function handleCaptionGen(
  body: CaptionGenRequest,
  env: HandlerEnv = {},
): Promise<{ status: number; body: CaptionGenResponse }> {
  const images = Array.isArray(body.images) ? body.images.filter((item) => typeof item === 'string' && item) : []
  const tone = typeof body.tone === 'string' ? body.tone : ''
  const mediaHint = typeof body.mediaHint === 'string' ? body.mediaHint : ''
  const systemPrompt =
    typeof body.systemPrompt === 'string' ? body.systemPrompt.slice(0, MAX_SYSTEM_PROMPT_CHARS) : ''
  const maxBytes = env.maxPayloadBytes ?? DEFAULT_MAX_PAYLOAD

  if (images.length === 0) {
    return { status: 400, body: { error: '请至少上传一张图片或视频关键帧' } }
  }
  if (images.length > MAX_IMAGES) {
    return { status: 400, body: { error: `最多支持 ${MAX_IMAGES} 张图片/帧` } }
  }

  let totalBytes = 0
  for (const image of images) {
    if (!image.startsWith('data:image/')) {
      return { status: 400, body: { error: '图片须为 data URL（data:image/...）' } }
    }
    totalBytes += estimateBase64Bytes(image)
  }
  if (totalBytes > maxBytes) {
    return { status: 413, body: { error: '素材过大，请减少图片数量或改用更短视频后重试' } }
  }

  const apiKey = (body.apiKey || env.arkApiKey || '').trim()
  if (!apiKey) {
    return { status: 400, body: { error: '请先填写 API Key' } }
  }

  if (apiKey === 'mock') {
    return { status: 200, body: { result: mockResult(tone), mock: true } }
  }

  const model = resolveModelId(body.model || env.arkModel)
  const endpoint = typeof body.endpoint === 'string' && body.endpoint.trim()
    ? body.endpoint.trim()
    : env.arkEndpoint

  try {
    const result = await callChatCompletionsVision({
      apiKey,
      images,
      tone,
      mediaHint,
      model,
      endpoint,
      systemPrompt,
    })
    return { status: 200, body: { result } }
  } catch (error) {
    const message = error instanceof Error ? error.message : '生成失败'
    if (message.includes('timeout') || message.includes('aborted') || message.includes('超时')) {
      return { status: 504, body: { error: '生成超时，请减少图片或缩短视频后重试' } }
    }
    return { status: 502, body: { error: message } }
  }
}
