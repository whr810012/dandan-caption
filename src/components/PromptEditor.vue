<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  DEFAULT_SYSTEM_PROMPT,
  getSystemPrompt,
  isCustomSystemPrompt,
  resetSystemPrompt,
  setSystemPrompt,
} from '../utils/aiKeyStorage'

const props = defineProps<{ modelValue: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const expanded = ref(false)
const custom = ref(isCustomSystemPrompt())

watch(
  () => props.modelValue,
  (value) => {
    custom.value = value.trim() !== DEFAULT_SYSTEM_PROMPT.trim()
  },
)

const charCount = computed(() => props.modelValue.length)
const statusLabel = computed(() => (custom.value ? '已自定义' : '系统默认'))

function onInput(event: Event) {
  const value = (event.target as HTMLTextAreaElement).value
  emit('update:modelValue', value)
  setSystemPrompt(value)
  custom.value = value.trim() !== DEFAULT_SYSTEM_PROMPT.trim()
}

function restoreDefault() {
  resetSystemPrompt()
  const next = getSystemPrompt()
  emit('update:modelValue', next)
  custom.value = false
}
</script>

<template>
  <div class="prompt">
    <button class="prompt__toggle" type="button" :aria-expanded="expanded" @click="expanded = !expanded">
      <span>
        <strong>提示词</strong>
        <small>{{ statusLabel }} · 可选</small>
      </span>
      <span class="prompt__chevron" :class="{ 'prompt__chevron--open': expanded }" aria-hidden="true">▾</span>
    </button>

    <div v-show="expanded" class="prompt__body">
      <p class="prompt__hint">
        默认已带三平台 JSON 结构。自定义时若删掉结构说明，服务端会自动补回输出契约，避免解析失败。
      </p>
      <textarea
        class="prompt__area"
        :value="modelValue"
        rows="10"
        spellcheck="false"
        aria-label="系统提示词"
        @input="onInput"
      />
      <div class="prompt__bar">
        <span class="mono">{{ charCount }} 字</span>
        <button class="btn btn--ghost btn--sm" type="button" @click="restoreDefault">恢复默认</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.prompt {
  margin-top: 16px;
  border: 1px solid var(--color-line);
  border-radius: 16px;
  background: #fff;
  overflow: hidden;
}

.prompt__toggle {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
  text-align: left;
}

.prompt__toggle strong {
  display: block;
  font-size: 0.88rem;
  font-weight: 700;
}

.prompt__toggle small {
  color: var(--color-muted);
  font-size: 0.78rem;
  font-weight: 500;
}

.prompt__toggle:focus-visible {
  outline: 3px solid var(--color-accent-2);
  outline-offset: -3px;
}

.prompt__chevron {
  color: var(--color-muted);
  transition: transform 160ms var(--ease-press);
}

.prompt__chevron--open {
  transform: rotate(180deg);
}

.prompt__body {
  display: grid;
  gap: 10px;
  padding: 0 14px 14px;
}

.prompt__hint {
  margin: 0;
  color: var(--color-muted);
  font-size: 0.78rem;
  line-height: 1.45;
}

.prompt__area {
  width: 100%;
  min-height: 180px;
  padding: 0.85rem 0.95rem;
  border: 1px solid var(--color-line);
  border-radius: 12px;
  background: color-mix(in oklab, var(--color-paper) 70%, white);
  color: var(--color-ink);
  font-family: var(--font-mono);
  font-size: 0.78rem;
  line-height: 1.5;
  resize: vertical;
}

.prompt__area:focus-visible {
  outline: 3px solid var(--color-accent-2);
  outline-offset: 2px;
}

.prompt__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.mono {
  color: var(--color-muted);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
}
</style>
