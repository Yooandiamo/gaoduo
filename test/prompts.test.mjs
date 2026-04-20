import test from "node:test"
import assert from "node:assert/strict"
import { buildPrompt, STYLE_PRESETS } from "../src/prompts.mjs"
import { mockGenerate } from "../src/mock-generator.mjs"
import { PLATFORM_ORDER } from "../src/platforms.mjs"

test("buildPrompt injects custom style into user prompt", () => {
  const prompt = buildPrompt("xiaohongshu", "一段关于 AI 产品案例库的素材", null, "数码测评，理性参数对比")

  assert.match(prompt.system, /小红书内容创作专家/)
  assert.match(prompt.user, /风格要求：数码测评，理性参数对比/)
  assert.match(prompt.user, /原始素材/)
})

test("buildPrompt prefers style preset over custom style", () => {
  const prompt = buildPrompt("douyin", "一段关于 AI 产品案例库的素材", "home", "数码测评")

  assert.match(prompt.user, new RegExp(STYLE_PRESETS.home.label))
  assert.doesNotMatch(prompt.user, /风格要求：数码测评/)
})

test("buildPrompt rejects unsupported platforms", () => {
  assert.throws(() => buildPrompt("unknown", "素材", null, null), /Unsupported platform/)
})

test("mock generator returns platform-specific structures", () => {
  const content = "这是一个用于验证多平台草稿生成的 AI 产品案例素材。"

  for (const platform of PLATFORM_ORDER) {
    const result = mockGenerate(platform, content, "startup", null)
    assert.equal(typeof result, "object")
    assert.ok(Object.keys(result).length > 0)
  }

  const douyin = mockGenerate("douyin", content, "startup", null)
  assert.equal(typeof douyin.hook, "string")
  assert.equal(typeof douyin.bgm_hint, "string")

  const bilibili = mockGenerate("bilibili", content, "startup", null)
  assert.ok(Array.isArray(bilibili.chapters))
})
