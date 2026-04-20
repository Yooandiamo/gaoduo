import "../../src/env.mjs"
import { generateForPlatformStream } from "../../src/ai-client.mjs"
import { isSupportedPlatform } from "../../src/platforms.mjs"
import { STYLE_PRESETS } from "../../src/prompts.mjs"

function sendJson(res, status, payload) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" })
  res.end(JSON.stringify(payload))
}

function sendStreamEvent(res, event, payload) {
  res.write(`event: ${event}\n`)
  res.write(`data: ${JSON.stringify(payload)}\n\n`)
}

function validatePayload(payload) {
  const content = String(payload.content || "").trim()
  const platforms = Array.isArray(payload.platforms) ? payload.platforms : []
  const platform = String(payload.platform || platforms[0] || "").trim()
  const stylePreset = payload.stylePreset || null
  const customStyle = payload.customStyle ? String(payload.customStyle).trim() : null

  if (content.length < 10) {
    return { error: "素材太短，建议至少输入 10 个字。" }
  }

  if (content.length > 5000) {
    return { error: "素材太长，建议控制在 5000 字以内。" }
  }

  if (!platform) {
    return { error: "请至少选择一个平台。" }
  }

  if (!isSupportedPlatform(platform)) {
    return { error: `不支持的平台：${platform}` }
  }

  if (stylePreset && !STYLE_PRESETS[stylePreset]) {
    return { error: `不支持的风格预设：${stylePreset}` }
  }

  if (customStyle && customStyle.length > 50) {
    return { error: "风格备注建议控制在 50 字以内。" }
  }

  return {
    value: {
      content,
      platform,
      stylePreset,
      customStyle
    }
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.writeHead(405)
    res.end("Method not allowed")
    return
  }

  const validation = validatePayload(req.body || {})
  if (validation.error) {
    sendJson(res, 400, { error: validation.error })
    return
  }

  const { content, platform, stylePreset, customStyle } = validation.value

  res.writeHead(200, {
    "content-type": "text/event-stream; charset=utf-8",
    "cache-control": "no-cache, no-transform",
    connection: "keep-alive",
    "x-accel-buffering": "no"
  })

  sendStreamEvent(res, "start", {
    platforms: [platform],
    total: 1,
    longInput: content.length > 1500,
    mode: process.env.ANTHROPIC_API_KEY || process.env.AI_API_KEY ? "model" : "mock"
  })

  sendStreamEvent(res, "platform_start", {
    platform,
    message: `正在生成${platform}草稿`
  })

  try {
    const result = await generateForPlatformStream(platform, content, stylePreset, customStyle, {
      onDelta: (delta, fullText) => {
        sendStreamEvent(res, "token", {
          platform,
          delta,
          totalChars: fullText.length
        })
      },
      onRetry: (attempt, error) => {
        sendStreamEvent(res, "retry", {
          platform,
          attempt,
          message: "首次生成较慢，正在自动重试",
          error: error.message || "生成失败"
        })
      },
      onFallback: (error) => {
        sendStreamEvent(res, "fallback", {
          platform,
          message: "流式响应为空，正在切换稳定模式",
          error: error.message || "流式响应为空"
        })
      }
    })

    sendStreamEvent(res, "platform_result", {
      platform,
      result
    })
    sendStreamEvent(res, "done", {
      results: {
        [platform]: result
      },
      errorCount: 0
    })
  } catch (error) {
    console.error(`Streaming generation failed for ${platform}:`, error)
    const message = error.message || "该平台生成失败，请稍后重试。"
    sendStreamEvent(res, "platform_error", {
      platform,
      error: message
    })
    sendStreamEvent(res, "done", {
      results: {
        [platform]: {
          _error: message
        }
      },
      errorCount: 1
    })
  } finally {
    res.end()
  }
}
