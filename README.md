# Naga Pipe「叶智帝 AI」— 管材管件与 Kohler 卫浴智能选型平台

面向马来西亚工程承包商、设计师与五金采购团队打造的 **AI 商品问答与业务知识沉淀网站**（Naga Pipe Trading Sdn Bhd）。

---

## 🌐 在线演示网站（GitHub Pages）

- **网站首页**：https://yeklongdi.github.io/yekzhidi/
- **叶智帝 AI 选型对话**：https://yeklongdi.github.io/yekzhidi/assistant/
- **全部商品目录**：https://yeklongdi.github.io/yekzhidi/products/
- **单管理员后台**：https://yeklongdi.github.io/yekzhidi/admin/

---

## 🧪 测试体验指南（静态演示版）

1. **演示数据存储**：GitHub Pages 静态演示版所有账号、会话、规则与提问工单均保存在您**当前浏览器的 `localStorage`** 中，已脱敏移除私有底价，不包含任何真实密钥。
2. **演示账号**（登录页支持一键填入）：
   - **演示客户账号**：`contractor@demo.my` / `Demo@123456`
   - **演示管理员账号**：`admin@nagapipe.com` / `Admin@123456`（仅用于静态演示体验，正式服务器部署请及时修改密码）
3. **临时测试入口 · 填入 AI API**：
   - 登录进入「叶智帝 AI 选型」页面后，可点击右上角 **「填入 API（测试入口）」** 填入您自己的 OpenAI 兼容接口（OpenAI / DeepSeek / 通义千问等）或 Google Gemini Key 进行真实对话测试，并支持 **「导出配置 / 导入配置」** JSON。
   - 您的 API Key 仅保存在当前浏览器本地，绝不会上传到 GitHub 仓库；正式上线时可在环境变量设置 `NEXT_PUBLIC_ALLOW_CUSTOMER_API_INPUT=false` 关闭该入口。

---

## ✨ 核心功能亮点

- **真实商品库与防编造机制**：已结构化整理 2,070+ 条管材管件与卫浴 SKU 及对应图片，AI 严格基于真实目录与企业规则作答，绝不编造型号或价格。
- **多格式采购清单解析**：聊天窗口支持上传 / 拖拽 **Excel (`.xlsx`/`.xls`/`.csv`)、Word (`.docx`)、TXT/MD/JSON、PDF 与图片**，自动逐行集中匹配对应商品型号。
- **统一「人工客服提问」窗口**：
  - 当遇到商品库暂无、需核实认证/交期/规格的信息时，AI 回复下方会自动弹出 **`+ 询问人工客服`** 引导入口；
  - 支持在商品卡片或聊天推荐卡片上点击 **`+ 关联提问`** / **「一键关联到客服提问」**，将多个关注型号与数量随问题一并提交至后台（`ASK-...`）或直接跳转 WhatsApp 联系人工客服。
- **单管理员后台沉淀业务经验**：
  - 大模型 API 配置（AES-256-GCM 加密托管）；
  - 前台纠偏反馈审核与对话式教 AI 写入正式规则库；
  - 商品库维护与 Excel/CSV 批量导入（支持 Kohler 卫浴扩展字段）；
  - 客户档案与采购习惯标签管理；
  - 全局价格展示策略与人工客服提问工单管理。

---

## 🛠️ 本地运行与构建命令（Node.js + Prisma + Next.js）

```bash
# 1. 安装依赖
pnpm install

# 2. 初始化 SQLite 数据库并写入种子数据
pnpm db:push
pnpm db:seed

# 3. 启动本地全栈开发服务器
pnpm dev

# 4. 运行单元测试与类型检查
pnpm test
pnpm exec tsc --noEmit

# 5. 生产构建与 GitHub Pages 静态导出
pnpm build
pnpm run build:pages
```

> 注：本地 `.env`、`prisma/dev.db` 及包含原始价格的本地数据文件均已加入 `.gitignore`，不会提交至公开仓库。
