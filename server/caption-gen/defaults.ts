/** 默认：火山方舟 Chat Completions（OpenAI 兼容） */
export const DEFAULT_ENDPOINT = 'https://ark.cn-beijing.volces.com/api/v3/chat/completions'

/**
 * 官方 Model ID。Seed-2.1-pro 260915（2026-09-15），支持图/视频理解。
 * 文档更新于 2026-11-27，该版本为视觉理解推荐模型。平台上的 260628 仍可调用，本应用会把它升到 260915。
 */
export const DEFAULT_MODEL = 'doubao-seed-2-1-pro-260915'

/** 省略版本号，或本应用曾经写死的旧默认，升到当前默认 */
export const MODEL_ALIASES: Record<string, string> = {
  'doubao-seed-2-1-pro': DEFAULT_MODEL,
  'doubao-seed-2-1-pro-260628': DEFAULT_MODEL,
}

/** 已下线 / 无效，需换掉 */
export const RETIRED_MODELS = new Set([
  'doubao-1.5-vision-pro-32k-250115',
  'doubao-1.5-vision-pro',
  'doubao-1-5-vision-pro-32k-250115',
  'doubao-seed-1-6-vision-250815',
])

/** 统一解析：别名升到当前默认，下线型号回退，空则用默认 */
export function resolveModelId(model?: string | null): string {
  const value = model?.trim() || ''
  if (!value || RETIRED_MODELS.has(value)) return DEFAULT_MODEL
  return MODEL_ALIASES[value] ?? value
}
