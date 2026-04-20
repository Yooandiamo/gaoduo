# 多平台草稿生成 Demo

本项目用于沉淀一个轻量 AI 内容工具的产品研发文档。用户粘贴一段素材，选择目标平台，系统生成适合不同平台发布的结构化草稿，并支持一键复制。

## 当前状态

- 生产地址：[https://gaoduo.vercel.app](https://gaoduo.vercel.app)
- 自定义域名：[https://gaoduo.midemao.top](https://gaoduo.midemao.top)
- GitHub 仓库：[https://github.com/Yooandiamo/gaoduo](https://github.com/Yooandiamo/gaoduo)
- Vercel 项目：`gaoduo`
- 当前模型：DeepSeek OpenAI-compatible 接口，`AI_MODEL=deepseek-chat`
- 当前生成架构：前端为每个选中平台各发起一次独立流式请求，后端 Serverless Function 每次只处理一个平台。
- 本地开发服务：`dev-server.mjs`，仅用于本地静态文件和 API 调试。
- 线上部署结构：`public/` 静态资源 + `api/generate/stream.js` Vercel Function。

给新线程接手时，优先阅读：

1. 本 README 的当前状态和部署部分。
2. [Prompt架构与生成接口设计](docs/04_technical/Prompt架构与生成接口设计.md) 的接口和生成架构。
3. [研发踩坑与策略调整复盘](docs/99_internal/研发踩坑与策略调整复盘.md) 顶部的最新状态。

## 产品定位

多平台草稿生成 Demo 面向需要快速改写内容素材的用户，帮助他们把产品想法、案例摘要、文章片段或创作笔记，转化为小红书、公众号、视频号、抖音和 B站等不同平台的初稿。

第一版不做完整内容工作流，只聚焦一个清晰体验：

```text
粘贴一段文字
→ 选择目标平台
→ 填写风格备注（可选）
→ AI 生成结构化草稿
→ 一键复制
```

## 第一版只做什么

- 输入框：用户粘贴一段素材。
- 平台选择：小红书、公众号、视频号、抖音、B站。
- 风格备注：用户可选填博主类型、语气和内容重点。
- AI 生成：按平台输出结构化草稿。
- 一键复制：复制标题、正文、标签、脚本等字段。
- 案例库入口：用户可以继续查看相关 AI 产品 / 创业案例。

## 第一版明确不做什么

- 工作区
- 品牌管理
- 成员权限
- 内容日历
- 发布记录
- 数据回填
- 内容复盘
- 团队协作流程
- 全平台自动发布

这些功能不进入第一版，因为它们不服务“快速生成并复制草稿”的核心体验。

## 文档结构

```text
product-docs/
├── README.md
├── docs/
│   ├── 01_strategy/
│   │   └── 产品策略与版本边界.md
│   ├── 02_prd/
│   │   └── PRD_多平台草稿生成Demo.md
│   ├── 03_feature_list/
│   │   └── 功能清单_Demo优先级版.md
│   └── 04_technical/
│       └── Prompt架构与生成接口设计.md
└── .obsidian/
```

## 文档说明

- [产品策略与版本边界](docs/01_strategy/产品策略与版本边界.md)：定义产品定位、目标用户、体验原则、版本范围和后续边界。
- [PRD_多平台草稿生成Demo](docs/02_prd/PRD_多平台草稿生成Demo.md)：定义 Demo 的核心流程、页面结构、生成字段、交互和上线标准。
- [功能清单_Demo优先级版](docs/03_feature_list/功能清单_Demo优先级版.md)：按 Demo 版本拆解必须做、可以做、暂缓做的功能。
- [Prompt架构与生成接口设计](docs/04_technical/Prompt架构与生成接口设计.md)：定义多平台改写的 Prompt 分层、风格注入、输出 JSON 结构和接口设计。

## 本地开发

这个 Demo 使用零依赖 Node 服务和原生前端，不需要先安装第三方包。

```bash
npm run dev
```

启动后访问：

```text
http://localhost:3000
```

如果没有配置模型密钥，接口会自动使用本地 mock 生成，方便先验证页面和交互。

可选模型配置见 [.env.example](.env.example)：

- `ANTHROPIC_API_KEY`：优先使用 Anthropic Messages API。
- `AI_API_KEY`、`AI_BASE_URL`、`AI_MODEL`：Anthropic 未配置时，可使用 OpenAI-compatible Chat Completions 接口。

## Vercel 部署

项目已经包含 Vercel 原生结构：

```text
public/                  静态页面和前端脚本
api/generate/stream.js   Vercel Serverless Function
src/                     Prompt、平台和模型调用逻辑
vercel.json              静态资源、API 路由和函数执行时间配置
```

当前已经完成部署链路：

- GitHub `main` 分支已推送。
- Vercel 已连接 GitHub 仓库。
- push 到 GitHub 后会触发 Vercel 自动部署。
- Production alias 为 `https://gaoduo.vercel.app`。
- 自定义域名 `https://gaoduo.midemao.top` 已绑定；如本机无法访问但其他设备可访问，通常是本机 DNS/代理/缓存问题，不要先改 Vercel 或 DNS。

首次部署或重建项目时：

1. 上传代码到 GitHub。
2. 在 Vercel 导入 GitHub 仓库。
3. 在 Vercel 项目设置里配置环境变量，不要提交 `.env`。
4. 部署后访问 Vercel 分配的域名测试生成流程。

生产环境建议配置：

```env
AI_API_KEY=
AI_BASE_URL=https://api.deepseek.com
AI_MODEL=deepseek-chat
AI_TIMEOUT_MS=45000
AI_MAX_TOKENS=900
AI_TEMPERATURE=0.45
AI_RETRY_COUNT=0
AI_RESPONSE_FORMAT=json_object
```

多平台生成时，前端会为每个平台各发起一次独立流式请求。这样每个 Serverless Function 只处理一个平台，避免五个平台串行生成时超过函数执行时间限制。

## 后续修改流程

```bash
cd /Users/byh/Desktop/Typefully复刻
npm test
git add .
git commit -m "说明本次修改"
git push
```

`git push` 到 `main` 后，Vercel 会自动重新部署。

如需手动部署：

```bash
npx vercel deploy --prod --scope yolandas-projects-3b5e25ff
```

安全注意：

- `.env` 已被 `.gitignore` 忽略，不要提交。
- API Key 只放在本地 `.env` 和 Vercel Environment Variables。
- 如果 key 在聊天、截图或公开渠道出现过，立即在供应商控制台吊销并重新生成。
- GitHub token 只用于一次性 push，使用后应立即 revoke。

## 验证

```bash
npm test
node --check dev-server.mjs
node --check api/generate/stream.js
node --check public/app.js
```
