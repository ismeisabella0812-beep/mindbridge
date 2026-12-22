# 心桥 MindBridge

> 先看见自己，再决定怎么走。

心桥是一个轻量、私密、面向年轻人的中英双语情绪自我觉察与支持小站：无需注册登录，所有测评、快照与信件默认仅保存在当前浏览器本地。

线上地址：**https://mindbridge.yzhai9805-18a.workers.dev/**

## 核心能力

- **看见自己（4 大心理专题 × 每类 50 题 = 200 道原创双语题）**
  - 覆盖「情绪与压力全景」「睡眠与昼夜节律」「人际与亲密关系」「专注力与自我成长」四个独立专题。
  - 支持 **快测 15 题 / 深度 50 题** 切换、**分步作答 / 一页全览** 切换、键盘 `1–5` 快捷作答，并按专题自动保存本机草稿。
- **回信式深度报告**
  - 动态生成五维雷达图与 20 个细分维度的定制化行动建议；支持历史报告切换、同专题前后趋势叠加对比、**一键导出情绪快照 PNG 卡片**，以及「带着这份报告找小桥聊」。
- **被陪伴（小桥回信 · Cloudflare Workers AI + 可插拔自定义 LLM API）**
  - 开箱默认接入 **Cloudflare Workers AI** 免费额度，同时在 [worker/llm.ts](worker/llm.ts) 中预留标准 OpenAI 兼容接口——后期只需在 Cloudflare 环境变量/Secrets 中配置 `LLM_API_BASE_URL`、`LLM_API_KEY`、`LLM_MODEL`，即可零代码无缝切换至任意外部大模型 API（如 OpenAI / DeepSeek / Gemini 等）。
  - 保留前后端双层中英文安全护栏，命中高风险表达时绝不调用大模型，直接呈现免费在线支持渠道。
- **找到人（社交卡片流 + 本机自适应推荐）**
  - 收录 20 个公开免费心理支持资源（包含中文直连网站、免费在线匿名倾听网站与公益 Facebook 主页）。
  - 支持「换一换」分批推荐、平台筛选、语言筛选（中文直连 / English）、话题标签筛选、本地「收藏」以及基于你最近一次测评结果的实时契合度排序。
- **现代极简体验**
  - 中英文一键切换、夜间护眼深色模式、路由按需懒加载、桌面/移动端自适应布局。

## 本地开发与部署

要求 Node.js 22.18 或更高版本。

```powershell
# 安装依赖
npm ci

# 启动本地开发服务器（http://127.0.0.1:4427/）
npm run dev

# TypeScript 检查与生产构建
npm run build

# 运行协议与双语护栏断言校验
node dev/check.mjs

# 部署到 Cloudflare Workers（含静态资源与 Workers AI 后端）
cf.cmd deploy
```

### 后期切换为自己的 LLM API（无需改代码）

项目默认使用 [cloudflare.config.ts](cloudflare.config.ts) 中绑定的 Cloudflare Workers AI。当你准备换成自己的大模型 API 时，在 Cloudflare Dashboard（或使用 `npx wrangler secret put --name mindbridge`）配置以下 3 个变量即可自动切换：

- `LLM_API_BASE_URL`：例如 `https://api.openai.com/v1`、`https://api.deepseek.com/v1` 或其他 OpenAI 兼容网关地址
- `LLM_API_KEY`：你的 API 密钥（建议存为 Secret）
- `LLM_MODEL`：模型名称（如 `gpt-4o-mini`、`deepseek-chat` 等）

## 边界说明

本项目为个人独立开源小站，题库、建议与 AI 对话仅用于日常情绪自我觉察，不构成医学诊断或专业心理治疗建议。
