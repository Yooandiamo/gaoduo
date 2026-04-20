export const PLATFORM_ORDER = [
  "xiaohongshu",
  "weixin_article",
  "video_account",
  "douyin",
  "bilibili"
]

export const PLATFORM_NAMES = {
  xiaohongshu: "小红书",
  weixin_article: "公众号",
  video_account: "视频号",
  douyin: "抖音",
  bilibili: "B站"
}

export const PLATFORM_DESCRIPTIONS = {
  xiaohongshu: "图文笔记，真实分享感，适合标题钩子和收藏价值",
  weixin_article: "长文框架，强调逻辑、摘要和可扩写结构",
  video_account: "微信生态短视频，稳重、有信任感、适合分享",
  douyin: "快节奏短视频，强调前 3 秒留存和互动",
  bilibili: "中长视频框架，强调深度、章节和搜索关键词"
}

export function isSupportedPlatform(platform) {
  return PLATFORM_ORDER.includes(platform)
}
