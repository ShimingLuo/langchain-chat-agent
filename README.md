# Agent Chat

基于 LangChain / LangGraph 的 AI Agent 聊天应用学习项目，支持多轮对话、Skills 管理和工具调用。

## 项目结构

```text
agent-chat/
  backend/              # FastAPI + LangChain Agent API
  frontend/             # Vite + React 聊天界面
  docs/                 # 技术栈、架构、学习资料
  .env.example          # 环境变量样例
```

## 快速开始

要求：

- Python 3.9+
- Node.js 20+
- npm

### 1. 配置环境变量

```bash
cp .env.example .env
```

然后填入你的模型 API Key。

### 2. 启动后端

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -e .
uvicorn app.main:app --reload --port 8000
```

### 3. 启动前端

```bash
cd frontend
npm install
npm run dev
```

前端默认访问 `http://localhost:5173`，后端默认访问 `http://localhost:8000`。

如果 npm 官方 registry 网络不稳定，可以临时使用：

```bash
npm install --registry=https://registry.npmmirror.com
```

## 演示模式

如果没有配置 `OPENAI_API_KEY`，或仍使用 `.env.example` 里的 `sk-your-key` 占位值，后端会自动进入本地演示模式，可以体验聊天界面、Skills 切换、简单多轮上下文和工具调用展示。

配置 `OPENAI_API_KEY` 后，后端会切换为真实的 LangChain / LangGraph Agent。

## 当前功能

- Skills 管理：前端左侧可新增、编辑、删除自定义 Skills，也可启用/停用 Skills，请求会把 `enabled_skill_ids` 发给后端。
- 远程 Skills：可配置远程 Skill index 后在界面检索并安装，也可以直接粘贴 `skill.json` 或 `SKILL.md` raw URL 导入。
- 工具目录：前端右侧展示后端注册工具、工具说明和参数结构。
- 工具调用追踪：Agent 返回的 `tool_events` 会在消息内和右侧 Recent Calls 中展示。

自定义 Skills 会保存到：

```text
backend/data/skills.json
```

远程 Skill index 通过环境变量配置，多个 URL 用逗号分隔：

```bash
SKILL_INDEX_URLS=https://example.com/skills.json
```

index JSON 格式：

```json
{
  "skills": [
    {
      "id": "research-planner",
      "name": "Research Planner",
      "category": "research",
      "summary": "把开放问题拆成可验证的研究步骤。",
      "instructions": "先列假设，再给检索路径、证据标准和输出格式。",
      "source_url": "https://example.com/research-planner.json"
    }
  ]
}
```

## 常见问题

### 本机只有 Python 3.9

当前项目已兼容 Python 3.9。如果你想使用更新的 LangChain v1 API，也可以安装 Python 3.11+ 后升级依赖。

### npm install 网络失败

如果出现 `ENOTFOUND`、`ECONNRESET`，说明 npm registry 访问失败。可以切换网络、配置代理，或临时使用可访问的 npm mirror 后重试。

## 文档

- [项目总览](./docs/00-overview.md)
- [技术栈与三方库](./docs/01-tech-stack.md)
- [架构设计](./docs/02-architecture.md)
- [LangChain Agent 知识点](./docs/03-langchain-agent-notes.md)
- [学习路线与资料](./docs/04-learning-resources.md)
- [开发路线图](./docs/05-roadmap.md)
