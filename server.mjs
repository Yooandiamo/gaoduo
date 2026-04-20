import http from "node:http"
import "./src/env.mjs"
import { readFile } from "node:fs/promises"
import { extname, join, normalize } from "node:path"
import { fileURLToPath } from "node:url"
import { generateForPlatform, generateForPlatformStream } from "./src/ai-client.mjs"
import { PLATFORM_ORDER, isSupportedPlatform } from "./src/platforms.mjs"
import { STYLE_PRESETS } from "./src/prompts.mjs"

const rootDir = fileURLToPath(new URL(".", import.meta.url))
const publicDir = join(rootDir, "public")
const port = Number(process.env.PORT || 3000)

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml"
}

function sendJson(res, status, payload) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" })
  res.end(JSON.stringify(payload))
}

function sendStreamEvent(res, event, payload) {
  res.write(`event: ${event}\n`)
  res.write(`data: ${JSON.stringify(payload)}\n\n`)
}

async function parseJsonBody(req) {
  const chunks = []
  for await (const chunk of req) {
    chunks.push(chunk)
  }
  const raw = Buffer.concat(chunks).toString("utf8")
  return raw ? JSON.parse(raw) : {}
}

function validateGeneratePayload(payload) {
  const content = String(payload.content || "").trim()
  const platforms = Array.isArray(payload.platforms) ? payload.platforms : []
  const stylePreset = payload.stylePreset || null
  const customStyle = payload.customStyle ? String(payload.customStyle).trim() : null

  if (content.length < 10) {
    return { error: "素材太短，建议至少输入 10 个字。" }
  }

  if (content.length > 5000) {
    return { error: "素材太长，建议控制在 5000 字以内。" }
  }

  if (!platforms.length) {
    return { error: "请至少选择一个平台。" }
  }

  const uniquePlatforms = [...new Set(platforms)]
  const invalidPlatform = uniquePlatforms.find((platform) => !isSupportedPlatform(platform))
  if (invalidPlatform) {
    return { error: `不支持的平台：${invalidPlatform}` }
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
      platforms: uniquePlatforms,
      stylePreset,
      customStyle
    }
  }
}

async function runPlatformGeneration({ platform, content, stylePreset, customStyle, onError }) {
  try {
    const result = await generateForPlatform(platform, content, stylePreset, customStyle)
    return [platform, result]
  } catch (error) {
    onError?.(platform, error)
    return [
      platform,
      {
        _error: error.message || "该平台生成失败，请稍后重试。"
      }
    ]
  }
}

async function handleGenerate(req, res) {
  try {
    const payload = await parseJsonBody(req)
    const validation = validateGeneratePayload(payload)
    if (validation.error) {
      sendJson(res, 400, { error: validation.error })
      return
    }

    const { content, platforms, stylePreset, customStyle } = validation.value
    const entries = await Promise.all(
      platforms.map((platform) =>
        runPlatformGeneration({
          platform,
          content,
          stylePreset,
          customStyle,
          onError: (_platform, error) => {
            console.error(`Generation failed for ${platform}:`, error)
          }
        })
      )
    )

    const results = Object.fromEntries(entries)
    const orderedResults = Object.fromEntries(
      PLATFORM_ORDER.filter((platform) => results[platform]).map((platform) => [platform, results[platform]])
    )

    const errorCount = Object.values(orderedResults).filter((result) => result?._error).length

    sendJson(res, 200, {
      results: orderedResults,
      errorCount,
      mode: process.env.ANTHROPIC_API_KEY || process.env.AI_API_KEY ? "model" : "mock"
    })
  } catch (error) {
    console.error(error)
    sendJson(res, 500, { error: error.message || "生成失败，请稍后重试。" })
  }
}

async function handleGenerateStream(req, res) {
  try {
    const payload = await parseJsonBody(req)
    const validation = validateGeneratePayload(payload)
    if (validation.error) {
      sendJson(res, 400, { error: validation.error })
      return
    }

    const { content, platforms, stylePreset, customStyle } = validation.value
    res.writeHead(200, {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
      "x-accel-buffering": "no"
    })

    sendStreamEvent(res, "start", {
      platforms,
      total: platforms.length,
      longInput: content.length > 1500,
      mode: process.env.ANTHROPIC_API_KEY || process.env.AI_API_KEY ? "model" : "mock"
    })

    const entries = []

    for (const platform of platforms) {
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
        entries.push([platform, result])
      } catch (error) {
        console.error(`Streaming generation failed for ${platform}:`, error)
        const result = {
          _error: error.message || "该平台生成失败，请稍后重试。"
        }
        sendStreamEvent(res, "platform_error", {
          platform,
          error: result._error
        })
        entries.push([platform, result])
      }
    }

    const orderedResults = Object.fromEntries(
      PLATFORM_ORDER.filter((platform) => entries.some(([key]) => key === platform)).map((platform) => [
        platform,
        entries.find(([key]) => key === platform)?.[1]
      ])
    )
    const errorCount = Object.values(orderedResults).filter((result) => result?._error).length

    sendStreamEvent(res, "done", {
      results: orderedResults,
      errorCount
    })
    res.end()
  } catch (error) {
    console.error(error)
    if (!res.headersSent) {
      sendJson(res, 500, { error: error.message || "生成失败，请稍后重试。" })
      return
    }
    sendStreamEvent(res, "fatal", {
      error: error.message || "生成失败，请稍后重试。"
    })
    res.end()
  }
}

async function serveStatic(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`)
  const requestedPath = url.pathname === "/" ? "/index.html" : url.pathname
  const safePath = normalize(requestedPath).replace(/^(\.\.[/\\])+/, "")
  const filePath = join(publicDir, safePath)

  if (!filePath.startsWith(publicDir)) {
    res.writeHead(403)
    res.end("Forbidden")
    return
  }

  try {
    const data = await readFile(filePath)
    const type = contentTypes[extname(filePath)] || "application/octet-stream"
    res.writeHead(200, { "content-type": type })
    res.end(data)
  } catch {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" })
    res.end("Not found")
  }
}

const server = http.createServer(async (req, res) => {
  if (req.method === "POST" && req.url === "/api/generate/stream") {
    await handleGenerateStream(req, res)
    return
  }

  if (req.method === "POST" && req.url === "/api/generate") {
    await handleGenerate(req, res)
    return
  }

  if (req.method === "GET") {
    await serveStatic(req, res)
    return
  }

  res.writeHead(405)
  res.end("Method not allowed")
})

server.listen(port, () => {
  console.log(`Demo running at http://localhost:${port}`)
  console.log(process.env.ANTHROPIC_API_KEY || process.env.AI_API_KEY ? "AI mode: model" : "AI mode: mock")
})
