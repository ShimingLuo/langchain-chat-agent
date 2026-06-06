# Agent Chat

基于 LangChain / LangGraph 的 AI Agent 聊天应用学习项目，支持多轮对话和工具调用。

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

如果没有配置 `OPENAI_API_KEY`，后端会自动进入本地演示模式，可以体验聊天界面、简单多轮上下文和工具调用展示。

配置 `OPENAI_API_KEY` 后，后端会切换为真实的 LangChain / LangGraph Agent。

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
