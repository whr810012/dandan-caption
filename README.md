# 蛋蛋文案（dandan-caption）

上传图片或短视频，使用你自己的 **OpenAI 兼容 API Key（BYOK）**，一键生成小红书 / 抖音 / 朋友圈三套文案。

默认对接火山方舟视觉模型；也可填写任意兼容 endpoint（如 DeepSeek）。支持自定义系统提示词（自带默认稿）。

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
- **Model**：方舟完整 Model ID `doubao-seed-2-1-pro-260628`（可看图），或 `ep-…`；DeepSeek 示例 `deepseek-chat`（文本模型，看图能力取决于厂商）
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
- 方舟域名请求会附带 `reasoning_effort: minimal`；其它厂商不附带，避免 400
