import { PLATFORM_NAMES } from "./platforms.mjs"
import { STYLE_PRESETS } from "./prompts.mjs"

function summarize(content) {
  const compact = String(content).replace(/\s+/g, " ").trim()
  return compact.length > 70 ? `${compact.slice(0, 70)}...` : compact
}

function styleLine(stylePreset, customStyle) {
  if (stylePreset && STYLE_PRESETS[stylePreset]) {
    return STYLE_PRESETS[stylePreset].label
  }
  return customStyle?.trim() || "中性专业"
}

export function mockGenerate(platform, content, stylePreset = null, customStyle = null) {
  const idea = summarize(content)
  const style = styleLine(stylePreset, customStyle)
  const name = PLATFORM_NAMES[platform]

  const result = {
    xiaohongshu: {
      title1: `这件事我真的想早点知道`,
      title2: `${style}博主怎么讲清这件事`,
      body: `最近我在整理一个素材：${idea}\n\n如果用${style}的方式来讲，重点不是把信息堆满，而是先给读者一个具体场景。\n\n我会先讲遇到的问题，再讲判断过程，最后给出可以直接照做的建议。这样读起来更像真实分享，也更容易被收藏。`,
      tags: ["内容创作", "AI工具", "案例拆解", "效率工具", style].slice(0, 5),
      cta: "你会想把它改成哪个平台版本？"
    },
    weixin_article: {
      title: `如何把一个素材改成多平台内容`,
      summary: `用${style}风格，把同一份素材拆成不同平台可用的内容结构。`,
      outline: [
        { heading: "一、先判断素材的核心观点", note: `围绕“${idea}”提炼一个最值得传播的主题。` },
        { heading: "二、再区分平台表达方式", note: "图文、长文和视频内容需要不同结构，不应共用一套写法。" },
        { heading: "三、最后保留统一风格", note: `用${style}的语言系统保持账号辨识度。` }
      ],
      intro: `同一份素材发到不同平台时，真正困难的不是改几个标题，而是同时保留平台格式和个人风格。本文用一个素材作为例子，拆解如何完成多平台改写。`,
      cta: "如果你也在做内容复用，可以收藏这套拆解方法。"
    },
    video_account: {
      hook: "同一段素材，为什么换个平台就不好用了？",
      script: `很多人做内容复用，第一步就错了。\n他们只是把原文缩短。\n但不同平台要的是不同表达。\n拿这个素材来说：${idea}\n如果按${style}风格讲，视频号更适合先建立信任，再给方法。\n所以脚本要稳一点，像在和熟人认真分享。`,
      cover_title: "多平台改写",
      description: `用${style}风格拆解一个素材的多平台改写方法。#AI工具 #内容创作`,
      topics: ["AI工具", "内容创作", "效率提升"]
    },
    douyin: {
      hook: "别再直接复制原文了",
      script: `同一段素材\n换个平台就失效\n不是内容不行\n是表达错了\n\n比如这个：${idea}\n小红书要真实感\n公众号要结构\n抖音要先抓住人\n\n如果你是${style}账号\n先把风格说清楚\n再让AI改写\n效果会完全不一样`,
      cover_title: "别直接复制",
      caption: `一个素材改五个平台，关键是先定风格。#AI工具 #内容创作`,
      bgm_hint: "适合节奏轻快、带一点推进感的电子背景音乐"
    },
    bilibili: {
      title: `一个素材如何改成五个平台内容？`,
      intro: `这期视频我们用一个具体素材，拆解多平台改写的完整逻辑。重点不是让 AI 多写几版，而是先区分平台结构，再注入账号风格。`,
      chapters: [
        { name: "为什么不能共用一套文案", points: "解释平台用户预期、内容节奏和字段结构差异。" },
        { name: "如何固定平台结构", points: "用小红书、公众号、视频号、抖音、B站分别举例。" },
        { name: "如何注入博主风格", points: `展示${style}风格如何影响标题、口播和大纲。` }
      ],
      script_notes: `围绕素材“${idea}”展开。先说明问题，再展示五个平台的不同输出，最后总结三层 Prompt 架构：平台规则、风格变量、原始素材。`,
      description: `用一个真实素材拆解多平台内容改写方法，适合做 AI 工具、内容生产和案例库的同学参考。`,
      tags: ["AI工具", "内容创作", "Prompt", "产品设计", "案例拆解", style]
    }
  }

  return result[platform] ?? { title: `${name}草稿`, body: idea }
}
