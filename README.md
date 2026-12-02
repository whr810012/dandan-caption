# 蛋蛋文案（dandan-caption）

上传图片或短视频，用你自己的 **OpenAI 兼容 API Key**，生成小红书 / 抖音 / 朋友圈三套可直接发布的文案。三套各写各的，只写画面里看得见的。

默认对接火山方舟视觉模型；也可填写任意兼容 endpoint（如 DeepSeek）。工作台可改系统提示词，恢复默认即回到内置稿。

## 本地开发

```bash
cd dandan-caption
npm install
npm run dev:api   # http://127.0.0.1:8791/api/caption-gen
npm run dev       # http://localhost:5173/caption/
```

浏览器打开后先「配置 Key」：

- **API Base URL**：OpenAI 兼容 Chat Completions 地址。可填完整 `…/chat/completions`，或根地址（如 `https://api.deepseek.com`、`https://api.openai.com/v1`），服务端会自动补全路径。默认方舟：`https://ark.cn-beijing.volces.com/api/v3/chat/completions`
- **API Key**：填 Secret / 密钥
- **Model**：方舟默认 `doubao-seed-2-1-pro-260915`（可看图），或接入点 `ep-…`。其它 OpenAI 兼容模型换 Base URL 即可，例如 `gpt-4o`、`qwen-vl-max`。`deepseek-chat` 是文本模型，看不了图。旧默认 `doubao-seed-2-1-pro-260628` 会自动升到 260915。
- **提示词**：工作台可展开编辑；空或恢复默认时使用系统内置稿；自定义时若缺少三平台 JSON 结构，服务端会追加输出契约

本地可用 `apiKey=mock`（在设置里填 `mock`）跳过真实调用，返回示例文案。

## 环境变量

见 `.env.example`。生产环境默认完全 BYOK，无需配置服务端 Key。

## 部署（Cloudflare Pages）

蛋蛋中心的 `/caption/` 由 Hub Worker 反代到本站。

1. Cloudflare Pages 新建项目，根目录 `dandan-caption`
2. **Build**: `npm run build`，**Output**: `dist`，Node `20`
3. 部署后地址形如：`https://dandan-caption.pages.dev/caption/`
4. 在 **dandanhub** Pages 环境变量设置 `CAPTION_ORIGIN=https://dandan-caption.pages.dev`
5. 可选环境变量（默认 BYOK，可不配服务端 Key）：

| 变量 | 说明 |
|------|------|
| `ALLOWED_ORIGIN` | CORS，如 `https://dandanhub.vip` 或 `*` |
| `ARK_API_KEY` / `ARK_MODEL` / `ARK_ENDPOINT` | 仅当不用前端 BYOK 时的服务端兜底 |

API：`/caption/api/caption-gen` 与 `/api/caption-gen`（Pages Functions）。

### 历史：Netlify

仍可用 [`netlify.toml`](netlify.toml)；Hub 需把反代指回 `*.netlify.app`。

本地请用：`http://localhost:5173/caption/`（需同时 `npm run dev` + `npm run dev:api`）

## 技术要点

- 图片客户端压缩后以 data URL 提交
- 视频在浏览器抽 6–8 张关键帧（避免整段视频打进 Function）
- 后端代理任意 OpenAI 兼容 `chat/completions`（多模态 `image_url`）
- 豆包 Seed 会关闭深度思考（`thinking.type=disabled` + `reasoning_effort: minimal`）。其它模型不带这些字段；若对方因 `temperature` 或思考参数返回 400，会去掉后再试一次
