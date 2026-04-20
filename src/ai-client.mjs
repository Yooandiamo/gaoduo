import { buildPrompt } from "./prompts.mjs"
import { mockGenerate } from "./mock-generator.mjs"

const DEFAULT_TIMEOUT_MS = 45000
const DEFAULT_RETRY_COUNT = 0
const RESULT_TEMPLATES = {
  xiaohongshu: {
    title1: "",
    title2: "",
    body: "",
    tags: [],
    cta: ""
  },
  weixin_article: {
    title: "",
    summary: "",
    outline: [],
    intro: "",
    cta: ""
  },
  video_account: {
    hook: "",
    script: "",
    cover_title: "",
    description: "",
    topics: []
  },
  douyin: {
    hook: "",
    script: "",
    cover_title: "",
    caption: "",
    bgm_hint: ""
  },
  bilibili: {
    title: "",
    intro: "",
    chapters: [],
    script_notes: "",
    description: "",
    tags: []
  }
}

async function fetchWithTimeout(url, options = {}) {
  const timeoutMs = Number(process.env.AI_TIMEOUT_MS || DEFAULT_TIMEOUT_MS)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal
    })
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error(`模型请求超时，已超过 ${Math.round(timeoutMs / 1000)} 秒。`)
    }
    throw error
  } finally {
    clearTimeout(timer)
  }
}

function getRetryCount() {
  return Math.max(0, Number(process.env.AI_RETRY_COUNT ?? DEFAULT_RETRY_COUNT))
}

function extractJson(text) {
  const trimmed = String(text).trim()
  if (!trimmed) {
    throw new Error("Empty model response")
  }

  try {
    return JSON.parse(trimmed)
  } catch {
    const match = trimmed.match(/\{[\s\S]*\}/)
    if (!match) {
      throw new Error("Model response did not contain JSON")
    }
    return JSON.parse(match[0])
  }
}

function normalizeResult(platform, result) {
  if (!result || typeof result !== "object" || Array.isArray(result)) {
    throw new Error("Model response JSON was not an object")
  }

  const template = RESULT_TEMPLATES[platform]
  if (!template) return result

  return {
    ...template,
    ...result
  }
}

function shouldFallbackToNonStream(error) {
  return error?.message === "Empty model response"
}

function buildOpenAICompatibleRequest({ system, user }, { stream = false } = {}) {
  const guardedUser = `${user}

输出格式硬性要求：
- 必须返回一个可以被 JSON.parse 解析的 JSON 对象
- 不要使用 Markdown 代码块
- 不要输出解释、前言、后记
- 不要输出 JSON 之外的任何文字
- 严禁输出思考过程，严禁输出 <think> 标签

快速草稿模式：
- 优先在 10 秒内返回可用初稿，不追求一次写满
- 正文和脚本只写核心内容，不要铺垫
- 小红书正文 120-220 字
- 公众号开头 80-120 字，大纲 3 项
- 视频号脚本 120-200 字
- 抖音脚本 100-160 字
- B站 script_notes 180-300 字，章节 3 项
- 标签数量取下限`
  const requestBody = {
    model: process.env.AI_MODEL || "gpt-4o-mini",
    max_tokens: Number(process.env.AI_MAX_TOKENS || 1800),
    temperature: Number(process.env.AI_TEMPERATURE || 0.45),
    messages: [
      { role: "system", content: system },
      { role: "user", content: guardedUser }
    ]
  }

  if (stream) {
    requestBody.stream = true
  }

  if (process.env.AI_RESPONSE_FORMAT !== "off") {
    requestBody.response_format = { type: "json_object" }
  }

  return requestBody
}

async function postOpenAICompatible(requestBody) {
  const baseUrl = process.env.AI_BASE_URL || "https://api.openai.com/v1"
  const url = `${baseUrl.replace(/\/$/, "")}/chat/completions`
  let response = await fetchWithTimeout(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${process.env.AI_API_KEY}`
    },
    body: JSON.stringify(requestBody)
  })

  if (!response.ok && requestBody.response_format && response.status >= 400) {
    const fallbackBody = { ...requestBody }
    delete fallbackBody.response_format
    response = await fetchWithTimeout(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${process.env.AI_API_KEY}`
      },
      body: JSON.stringify(fallbackBody)
    })
  }

  return response
}

async function callAnthropic({ system, user }) {
  const response = await fetchWithTimeout("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01"
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || "claude-3-5-sonnet-latest",
      max_tokens: 1800,
      temperature: 0.7,
      system,
      messages: [{ role: "user", content: user }]
    })
  })

  if (!response.ok) {
    const details = await response.text()
    throw new Error(`Anthropic request failed: ${response.status} ${details}`)
  }

  const data = await response.json()
  const text = data.content?.map((part) => part.text || "").join("\n") || ""
  return extractJson(text)
}

async function callOpenAICompatible({ system, user }) {
  const requestBody = buildOpenAICompatibleRequest({ system, user })
  const response = await postOpenAICompatible(requestBody)

  if (!response.ok) {
    const details = await response.text()
    throw new Error(`OpenAI-compatible request failed: ${response.status} ${details}`)
  }

  const data = await response.json()
  return extractJson(data.choices?.[0]?.message?.content || "")
}

async function readOpenAICompatibleStream(response, onDelta) {
  if (!response.body) {
    throw new Error("Streaming response did not include a readable body")
  }

  const decoder = new TextDecoder()
  let buffer = ""
  let fullText = ""

  for await (const chunk of response.body) {
    buffer += decoder.decode(chunk, { stream: true })
    const parts = buffer.split(/\n\n/)
    buffer = parts.pop() || ""

    for (const part of parts) {
      const dataLines = part
        .split(/\n/)
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trim())

      for (const dataLine of dataLines) {
        if (!dataLine || dataLine === "[DONE]") continue

        const data = JSON.parse(dataLine)
        const delta = data.choices?.[0]?.delta?.content || data.choices?.[0]?.message?.content || ""
        if (!delta) continue

        fullText += delta
        onDelta?.(delta, fullText)
      }
    }
  }

  fullText += decoder.decode()
  return extractJson(fullText)
}

async function callOpenAICompatibleStream(prompt, onDelta) {
  const requestBody = buildOpenAICompatibleRequest(prompt, { stream: true })
  const response = await postOpenAICompatible(requestBody)

  if (!response.ok) {
    const details = await response.text()
    throw new Error(`OpenAI-compatible stream failed: ${response.status} ${details}`)
  }

  return readOpenAICompatibleStream(response, onDelta)
}

async function withRetry(task, onRetry) {
  const retryCount = getRetryCount()
  let lastError = null

  for (let attempt = 0; attempt <= retryCount; attempt += 1) {
    try {
      return await task(attempt)
    } catch (error) {
      lastError = error
      if (attempt >= retryCount) break
      onRetry?.(attempt + 1, error)
    }
  }

  throw lastError
}

export async function generateForPlatform(platform, content, stylePreset, customStyle) {
  const prompt = buildPrompt(platform, content, stylePreset, customStyle)

  return withRetry(async () => {
    if (process.env.ANTHROPIC_API_KEY) {
      return normalizeResult(platform, await callAnthropic(prompt))
    }

    if (process.env.AI_API_KEY) {
      return normalizeResult(platform, await callOpenAICompatible(prompt))
    }

    return mockGenerate(platform, content, stylePreset, customStyle)
  })
}

export async function generateForPlatformStream(platform, content, stylePreset, customStyle, handlers = {}) {
  const prompt = buildPrompt(platform, content, stylePreset, customStyle)

  return withRetry(
    async (attempt) => {
      if (process.env.ANTHROPIC_API_KEY) {
        const result = normalizeResult(platform, await callAnthropic(prompt))
        handlers.onDelta?.(JSON.stringify(result), JSON.stringify(result))
        return result
      }

      if (process.env.AI_API_KEY) {
        let result
        try {
          result = await callOpenAICompatibleStream(prompt, (delta, fullText) => {
            handlers.onDelta?.(delta, fullText)
          })
        } catch (error) {
          if (!shouldFallbackToNonStream(error)) throw error
          handlers.onFallback?.(error)
          result = await callOpenAICompatible(prompt)
        }
        return normalizeResult(platform, result)
      }

      const result = mockGenerate(platform, content, stylePreset, customStyle)
      handlers.onDelta?.(JSON.stringify(result), JSON.stringify(result))
      return result
    },
    (attempt, error) => {
      handlers.onRetry?.(attempt, error)
    }
  )
}
