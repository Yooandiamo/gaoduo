const PLATFORMS = [
  {
    key: "xiaohongshu",
    name: "小红书",
    description: "图文笔记 / 标题钩子 / 收藏感"
  },
  {
    key: "weixin_article",
    name: "公众号",
    description: "长文框架 / 摘要 / 结构化大纲"
  },
  {
    key: "video_account",
    name: "视频号",
    description: "微信生态 / 稳重口播 / 信任感"
  },
  {
    key: "douyin",
    name: "抖音",
    description: "快节奏 / 前 3 秒钩子 / 互动"
  },
  {
    key: "bilibili",
    name: "B站",
    description: "中长视频 / 章节 / 干货深度"
  }
]

const STYLE_PRESETS = [
  ["home", "🏠", "家居"],
  ["tech", "📱", "数码"],
  ["food", "🍜", "美食"],
  ["career", "💼", "职场"],
  ["finance", "📊", "财经"],
  ["startup", "🚀", "创业"]
]

const FIELD_LABELS = {
  title1: "标题 1",
  title2: "标题 2",
  title: "标题",
  body: "正文",
  tags: "标签",
  cta: "引导语",
  summary: "摘要",
  outline: "正文大纲",
  intro: "开场白",
  hook: "开场钩子",
  script: "口播脚本",
  cover_title: "封面文字",
  description: "简介",
  topics: "话题标签",
  caption: "发布文案",
  bgm_hint: "背景音乐建议",
  chapters: "章节结构",
  script_notes: "展开提示"
}

const PLATFORM_TIPS = {
  xiaohongshu: "小红书先看标题和收藏理由，所以会优先拆出钩子、正文和标签。",
  weixin_article: "公众号更重视逻辑递进，生成时会先稳定标题、摘要和大纲。",
  video_account: "视频号偏微信生态，语气会比抖音更稳，更强调信任感。",
  douyin: "抖音前 3 秒决定留存，所以开场钩子会单独高亮。",
  bilibili: "B站用户愿意看长内容，但需要章节感和信息密度。"
}

const PLATFORM_PREVIEW_FIELDS = {
  xiaohongshu: ["title1", "title2", "body", "cta"],
  weixin_article: ["title", "summary", "intro", "cta"],
  video_account: ["hook", "script", "cover_title", "description"],
  douyin: ["hook", "script", "cover_title", "caption"],
  bilibili: ["title", "intro", "script_notes", "description"]
}

const EXAMPLE_TEXTS = {
  ai_product:
    "我正在做一个 AI 产品案例库，想通过一个轻量 Demo 帮用户把 AI 产品想法、创业案例和文章片段改写成不同平台的内容草稿。第一版不做完整工作台，只保留粘贴素材、选择平台、填写风格、生成草稿和一键复制。",
  startup:
    "一个县城咖啡店老板发现，附近上班族中午想找安静地方办公，但传统咖啡店只强调饮品和装修。于是他把二楼改成低噪音办公区，提供按小时续杯和插座座位，客单价提升了不少。",
  note:
    "最近装修踩了一个坑：只看样板间的灯光效果，没有在真实居住场景里测试。入住后才发现餐桌上方亮度不够，晚上拍照也偏黄。后来换成可调色温灯具，体验才明显变好。"
}

const PLATFORM_NAMES = Object.fromEntries(PLATFORMS.map((platform) => [platform.key, platform.name]))
const CASE_LIBRARY_URL = "https://t.zsxq.com/QL8uT"
const CASE_REFERENCES = [
  { label: "Kickresume", patterns: [/kickresume/i] },
  { label: "Notion AI", patterns: [/notion ai/i, /\bnotion\b/i] },
  { label: "Monica", patterns: [/\bmonica\b/i] },
  { label: "DeepSeek", patterns: [/deepseek/i] },
  { label: "Cursor", patterns: [/\bcursor\b/i] }
]

const state = {
  platforms: new Set(["xiaohongshu"]),
  stylePreset: null,
  loading: false,
  activeCaseReference: null
}

const els = {
  form: document.querySelector("#generate-form"),
  content: document.querySelector("#content"),
  charCount: document.querySelector("#char-count"),
  platformGrid: document.querySelector("#platform-grid"),
  styleGrid: document.querySelector("#style-grid"),
  customStyle: document.querySelector("#custom-style"),
  inputHint: document.querySelector("#input-hint"),
  clearStyle: document.querySelector("#clear-style"),
  sampleRow: document.querySelector(".sample-row"),
  generateButton: document.querySelector("#generate-button"),
  error: document.querySelector("#error-message"),
  resultGrid: document.querySelector("#result-grid"),
  resultStatus: document.querySelector("#result-status"),
  resultCaseLink: document.querySelector("#result-case-link"),
  resultCaseTitle: document.querySelector("#result-case-title"),
  resultCaseCopy: document.querySelector("#result-case-copy"),
  emptyState: document.querySelector("#empty-state"),
  caseEntry: document.querySelector("#case-entry"),
  toast: document.querySelector("#toast")
}

function renderChoices() {
  els.platformGrid.innerHTML = PLATFORMS.map((platform) => {
    const selected = state.platforms.has(platform.key)
    return `
      <button class="choice" type="button" data-platform="${platform.key}" aria-pressed="${selected}">
        <span class="checkmark" aria-hidden="true">✓</span>
        <strong>${platform.name}</strong>
        <small>${platform.description}</small>
      </button>
    `
  }).join("")

  els.styleGrid.innerHTML = STYLE_PRESETS.map(([key, emoji, label]) => `
    <button class="choice" type="button" data-style="${key}" aria-pressed="${state.stylePreset === key}">
      <strong>${emoji} ${label}</strong>
    </button>
  `).join("")

  updateGenerateButtonState()
}

function updateCharCount() {
  const length = els.content.value.length
  els.charCount.textContent = `${length} / 建议 1500`
  els.charCount.classList.toggle("is-warning", length > 1500)
  els.inputHint.textContent = length > 1500
    ? "素材已经超过 1500 字，可能会更慢或失败。建议截取核心段落，或先删掉背景铺垫。"
    : "建议粘贴 500-1500 字核心素材，生成更快也更稳定。"
  els.inputHint.classList.toggle("is-warning", length > 1500)
  updateGenerateButtonState()
}

function setError(message = "") {
  els.error.textContent = message
}

function setLoading(loading) {
  state.loading = loading
  els.generateButton.querySelector("span").textContent = loading ? "正在智能撰写..." : "生成草稿"
  updateGenerateButtonState()
}

function updateGenerateButtonState() {
  if (!els.generateButton) return
  els.generateButton.disabled = state.loading || !els.content.value.trim() || state.platforms.size === 0
}

function showToast(message) {
  els.toast.textContent = message
  els.toast.classList.add("is-visible")
  window.clearTimeout(showToast.timer)
  showToast.timer = window.setTimeout(() => {
    els.toast.classList.remove("is-visible")
  }, 1800)
}

function formatValue(value) {
  if (Array.isArray(value)) {
    if (value.every((item) => typeof item === "string")) {
      return value.join("、")
    }
    return value.map((item, index) => {
      if (item.heading || item.note) {
        return `${index + 1}. ${item.heading}\n${item.note}`
      }
      if (item.name || item.points) {
        return `${index + 1}. ${item.name}\n${item.points}`
      }
      return `${index + 1}. ${JSON.stringify(item)}`
    }).join("\n\n")
  }

  if (value && typeof value === "object") {
    return JSON.stringify(value, null, 2)
  }

  return String(value ?? "")
}

function renderField(key, value, platform) {
  const text = formatValue(value)
  const isTags = Array.isArray(value) && value.every((item) => typeof item === "string")
  const isHighlight = platform === "douyin" && key === "hook"
  const valueHtml = isTags
    ? `<div class="tag-list">${value.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("")}</div>`
    : `<div class="${isHighlight ? "highlight-field" : "field-value"}">${escapeHtml(text)}</div>`

  return `
    <div class="field-item">
      <div class="field-title">
        <span>${FIELD_LABELS[key] || key}</span>
        <button class="field-copy" type="button" data-copy="${encodeURIComponent(text)}">复制</button>
      </div>
      ${valueHtml}
    </div>
  `
}

function renderResultCard(platform, result) {
  if (result?._error) {
    return `
      <article class="result-card result-card--error" data-platform-card="${platform}">
        <div class="result-card__head">
          <h3>${PLATFORM_NAMES[platform] || platform}</h3>
        </div>
        <div class="field-list">
          <div class="platform-error">
            <strong>这个平台暂时没生成成功</strong>
            <span>${escapeHtml(result._error)}</span>
          </div>
        </div>
      </article>
    `
  }

  const fullText = resultToText(platform, result)
  return `
    <article class="result-card" data-platform-card="${platform}">
      <div class="result-card__head">
        <h3>${PLATFORM_NAMES[platform] || platform}</h3>
        <button class="copy-button" type="button" data-copy="${encodeURIComponent(fullText)}">整卡复制</button>
      </div>
      <div class="field-list">
        ${Object.entries(result).map(([key, value]) => renderField(key, value, platform)).join("")}
      </div>
    </article>
  `
}

function resultToText(platform, result) {
  const lines = [`【${PLATFORM_NAMES[platform]}】`]
  for (const [key, value] of Object.entries(result)) {
    lines.push(`${FIELD_LABELS[key] || key}：`)
    lines.push(formatValue(value))
    lines.push("")
  }
  return lines.join("\n").trim()
}

function renderResults(results) {
  const cards = Object.entries(results).map(([platform, result]) => renderResultCard(platform, result)).join("")

  els.resultGrid.innerHTML = cards
  els.emptyState.hidden = Boolean(cards)
}

function detectCaseReference(content) {
  const normalized = String(content || "").trim()
  if (!normalized) return null

  return CASE_REFERENCES.find((item) => item.patterns.some((pattern) => pattern.test(normalized))) || null
}

function updateResultCaseLink({ visible, reference = null }) {
  if (!els.resultCaseLink) return

  els.resultCaseLink.hidden = !visible
  if (!visible) return

  const title = reference
    ? `想继续看 ${reference.label} 的完整产品拆解？`
    : "想继续看相关 AI 产品 / 创业案例？"
  const copy = reference
    ? `${reference.label} 这个案例的完整拆解和更多同类案例，都放在知识星球里。`
    : "生成完草稿后，可以直接去知识星球继续看完整案例、MVP 和产品拆解。"

  els.resultCaseTitle.textContent = title
  els.resultCaseCopy.textContent = copy
}

function renderPendingCard(platform, status = "排队中", preview = "") {
  return `
    <article class="result-card result-card--pending" data-platform-card="${platform}">
      <div class="result-card__head">
        <h3>${PLATFORM_NAMES[platform] || platform}</h3>
        <span class="stream-badge">${escapeHtml(status)}</span>
      </div>
      <div class="stream-body">
        <div class="stream-loader" aria-hidden="true"><span></span><span></span><span></span></div>
        <div>
          <strong>${escapeHtml(status)}</strong>
          <p>${escapeHtml(PLATFORM_TIPS[platform] || "正在把素材改写成平台化草稿。")}</p>
        </div>
        <pre class="stream-preview">${escapeHtml(preview || "等待模型开始返回内容...")}</pre>
      </div>
    </article>
  `
}

function updatePlatformCard(platform, html) {
  const existing = els.resultGrid.querySelector(`[data-platform-card="${platform}"]`)
  if (existing) {
    existing.outerHTML = html
    return
  }
  els.resultGrid.insertAdjacentHTML("beforeend", html)
}

function cleanPartialText(value) {
  return value
    .replace(/\\n/g, "\n")
    .replace(/\\"/g, "\"")
    .replace(/\\\\/g, "\\")
    .trim()
}

function extractPartialString(jsonLike, key) {
  const marker = `"${key}"`
  const markerIndex = jsonLike.indexOf(marker)
  if (markerIndex === -1) return ""

  const colonIndex = jsonLike.indexOf(":", markerIndex + marker.length)
  if (colonIndex === -1) return ""

  const firstQuoteIndex = jsonLike.indexOf("\"", colonIndex + 1)
  if (firstQuoteIndex === -1) return ""

  let escaped = false
  for (let index = firstQuoteIndex + 1; index < jsonLike.length; index += 1) {
    const char = jsonLike[index]
    if (char === "\\" && !escaped) {
      escaped = true
      continue
    }
    if (char === "\"" && !escaped) {
      return cleanPartialText(jsonLike.slice(firstQuoteIndex + 1, index))
    }
    escaped = false
  }

  return cleanPartialText(jsonLike.slice(firstQuoteIndex + 1))
}

function buildLivePreview(platform, rawText, totalChars = 0) {
  const fields = PLATFORM_PREVIEW_FIELDS[platform] || []
  const lines = []

  for (const field of fields) {
    const value = extractPartialString(rawText, field)
    if (value) {
      lines.push(`${FIELD_LABELS[field] || field}：${value}`)
    }
    if (lines.length >= 2) break
  }

  if (lines.length) return lines.join("\n\n")
  if (totalChars > 0) return `正在接收结构化字段... 已收到 ${totalChars} 个字符`
  return "模型正在分析素材，马上开始输出..."
}

function renderStreamingShell(platforms) {
  els.emptyState.hidden = true
  els.resultGrid.innerHTML = platforms.map((platform) => renderPendingCard(platform)).join("")
}

function parseStreamEvent(block) {
  let event = "message"
  const dataLines = []

  for (const line of block.split(/\n/)) {
    if (line.startsWith("event:")) {
      event = line.slice(6).trim()
    } else if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).trim())
    }
  }

  if (!dataLines.length) return null
  return {
    event,
    payload: JSON.parse(dataLines.join("\n"))
  }
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;")
}

async function copyText(text) {
  await navigator.clipboard.writeText(text)
  showToast("已复制")
}

function updateCompletionStatus(streamState) {
  const successCount = Object.values(streamState.results).filter((result) => !result?._error).length
  const errorCount = Object.values(streamState.results).filter((result) => result?._error).length

  if (streamState.completed < streamState.total) {
    els.resultStatus.textContent = `已完成 ${streamState.completed} / ${streamState.total} 个平台`
    return
  }

  els.resultStatus.textContent = errorCount
    ? `已完成 ${successCount} 个平台，${errorCount} 个平台失败。`
    : `已生成 ${successCount} 个平台草稿。`

  if (!successCount && errorCount) {
    setError("模型暂时没有返回有效结果。可以先少选几个平台，或稍后再试。")
  }
}

function completePlatformWithError(platform, message, streamState) {
  if (!streamState.results[platform]) {
    streamState.completed += 1
  }

  const result = { _error: message }
  streamState.results[platform] = result
  updatePlatformCard(platform, renderResultCard(platform, result))
  updateCompletionStatus(streamState)
}

async function readGenerateStream(response, streamState) {
  if (!response.body) {
    throw new Error("当前浏览器不支持流式读取，请换用新版浏览器。")
  }

  const decoder = new TextDecoder()
  const reader = response.body.getReader()
  let buffer = ""

  while (true) {
    const { value, done } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true })
    const blocks = buffer.split(/\n\n/)
    buffer = blocks.pop() || ""

    for (const block of blocks) {
      if (!block.trim()) continue
      const parsed = parseStreamEvent(block)
      if (!parsed) continue

      handleStreamEvent(parsed.event, parsed.payload, streamState)
    }
  }

  buffer += decoder.decode()
  if (buffer.trim()) {
    const parsed = parseStreamEvent(buffer)
    if (parsed) handleStreamEvent(parsed.event, parsed.payload, streamState)
  }
}

async function generateSinglePlatform({ content, platform, customStyle, streamState }) {
  try {
    const response = await fetch("/api/generate/stream", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        content,
        platforms: [platform],
        stylePreset: state.stylePreset,
        customStyle: state.stylePreset ? null : customStyle
      })
    })

    if (!response.ok) {
      let data = {}
      try {
        data = await response.json()
      } catch {
        data = {}
      }
      throw new Error(data.error || "生成失败，请稍后重试。")
    }

    await readGenerateStream(response, streamState)
  } catch (error) {
    completePlatformWithError(platform, error.message || "该平台生成失败，请稍后重试。", streamState)
  }
}

async function handleGenerate(event) {
  event.preventDefault()
  setError()

  const content = els.content.value.trim()
  const platforms = [...state.platforms]
  const customStyle = els.customStyle.value.trim()

  if (content.length < 10) {
    setError("素材太短，建议至少输入 10 个字。")
    return
  }

  if (!platforms.length) {
    setError("请至少选择一个平台。")
    return
  }

  state.activeCaseReference = detectCaseReference(content)
  setLoading(true)
  els.resultStatus.textContent = platforms.length > 1 ? `正在生成 ${platforms.length} 个平台草稿...` : "正在分析素材..."
  updateResultCaseLink({ visible: true, reference: state.activeCaseReference })
  renderStreamingShell(platforms)

  const streamState = {
    rawText: Object.fromEntries(platforms.map((platform) => [platform, ""])),
    results: {},
    completed: 0,
    total: platforms.length
  }

  try {
    await Promise.all(platforms.map((platform) => generateSinglePlatform({ content, platform, customStyle, streamState })))
    updateCompletionStatus(streamState)
  } catch (error) {
    setError(error.message)
    els.resultStatus.textContent = "生成失败，请检查输入后重试。"
  } finally {
    setLoading(false)
  }
}

function handleStreamEvent(event, payload, streamState) {
  if (event === "start") {
    els.resultStatus.textContent = payload.longInput
      ? "素材较长，正在分平台生成，可能需要更久..."
      : `正在生成 ${payload.total} 个平台草稿...`
    return
  }

  if (event === "platform_start") {
    updatePlatformCard(payload.platform, renderPendingCard(payload.platform, "正在生成中"))
    els.resultStatus.textContent = `正在生成${PLATFORM_NAMES[payload.platform] || payload.platform}...`
    return
  }

  if (event === "token") {
    streamState.rawText[payload.platform] = (streamState.rawText[payload.platform] || "") + payload.delta
    const preview = buildLivePreview(payload.platform, streamState.rawText[payload.platform], payload.totalChars)
    updatePlatformCard(payload.platform, renderPendingCard(payload.platform, "实时输出中", preview))
    return
  }

  if (event === "retry") {
    streamState.rawText[payload.platform] = ""
    updatePlatformCard(payload.platform, renderPendingCard(payload.platform, "自动重试中", payload.message))
    els.resultStatus.textContent = `${PLATFORM_NAMES[payload.platform] || payload.platform} 首次生成较慢，正在重试...`
    return
  }

  if (event === "fallback") {
    streamState.rawText[payload.platform] = ""
    updatePlatformCard(payload.platform, renderPendingCard(payload.platform, "稳定模式生成中", payload.message))
    els.resultStatus.textContent = `${PLATFORM_NAMES[payload.platform] || payload.platform} 正在切换稳定模式...`
    return
  }

  if (event === "platform_result") {
    if (!streamState.results[payload.platform]) {
      streamState.completed += 1
    }
    streamState.results[payload.platform] = payload.result
    updatePlatformCard(payload.platform, renderResultCard(payload.platform, payload.result))
    updateCompletionStatus(streamState)
    return
  }

  if (event === "platform_error") {
    completePlatformWithError(payload.platform, payload.error, streamState)
    return
  }

  if (event === "done") {
    updateCompletionStatus(streamState)
    return
  }

  if (event === "fatal") {
    throw new Error(payload.error || "生成失败，请稍后重试。")
  }
}

function bindEvents() {
  els.content.addEventListener("input", updateCharCount)
  els.form.addEventListener("submit", handleGenerate)

  els.platformGrid.addEventListener("click", (event) => {
    const button = event.target.closest("[data-platform]")
    if (!button) return
    const platform = button.dataset.platform
    if (state.platforms.has(platform)) {
      state.platforms.delete(platform)
    } else {
      state.platforms.add(platform)
    }
    renderChoices()
  })

  els.styleGrid.addEventListener("click", (event) => {
    const button = event.target.closest("[data-style]")
    if (!button) return
    state.stylePreset = button.dataset.style
    if (state.stylePreset) {
      els.customStyle.value = ""
    }
    renderChoices()
  })

  els.customStyle.addEventListener("input", () => {
    if (els.customStyle.value.trim()) {
      state.stylePreset = null
      renderChoices()
    }
  })

  els.clearStyle.addEventListener("click", () => {
    state.stylePreset = null
    els.customStyle.value = ""
    renderChoices()
    updateGenerateButtonState()
  })

  els.sampleRow.addEventListener("click", (event) => {
    const button = event.target.closest("[data-sample]")
    if (!button) return
    els.content.value = EXAMPLE_TEXTS[button.dataset.sample] || EXAMPLE_TEXTS.ai_product
    updateCharCount()
  })

  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-copy]")
    if (!button) return
    copyText(decodeURIComponent(button.dataset.copy)).catch(() => {
      showToast("复制失败")
    })
  })
}

renderChoices()
updateCharCount()
updateResultCaseLink({ visible: false })
bindEvents()
