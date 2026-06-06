# 技术栈与三方库

## 后端

### Python 3.9+

Python 是 LangChain / LangGraph 生态里最完整的语言选择，适合学习 Agent、RAG、工具调用和工作流编排。

### FastAPI

用途：

- 提供聊天 API：`POST /api/chat`
- 提供健康检查：`GET /health`
- 后续可以扩展 WebSocket、SSE、认证、限流等能力

选择原因：

- 类型提示友好。
- 自动生成 OpenAPI 文档。
- 异步支持好，适合调用 LLM、数据库和外部工具。

官方资料：[FastAPI](https://fastapi.tiangolo.com/)

### LangChain

用途：

- 创建 Agent。
- 接入模型。
- 定义和绑定工具。
- 管理消息格式。

当前项目为了兼容本机 Python 3.9，使用 LangGraph 的 `create_react_agent`。LangChain 官方把 Agent 描述为“模型在循环中调用工具直到任务完成”，这个项目正是围绕这个核心循环搭建。

官方资料：

- [LangChain overview](https://docs.langchain.com/oss/python/langchain/overview)
- [LangChain agents](https://docs.langchain.com/oss/python/langchain/agents)
- [LangChain tools](https://docs.langchain.com/oss/python/langchain/tools)

### LangGraph

用途：

- 为 Agent 提供 checkpoint / thread 状态能力。
- 管理多轮对话历史。
- 后续扩展成更复杂的图工作流。

当前项目用 `InMemorySaver` 保存同进程内的短期会话历史。生产环境应替换成 SQLite、Postgres 或其他持久化 checkpointer。

当前项目的真实 Agent 由 `langgraph.prebuilt.create_react_agent` 创建。

官方资料：[LangGraph overview](https://docs.langchain.com/oss/python/langgraph/overview)

### langchain-openai

用途：

- 接入 OpenAI Chat 模型。
- 让 LangChain Agent 可以通过统一模型接口进行工具调用。

官方资料：[OpenAI function calling](https://developers.openai.com/api/docs/guides/function-calling)

### pydantic-settings

用途：

- 读取 `.env` 配置。
- 管理 `OPENAI_API_KEY`、`OPENAI_MODEL`、`CORS_ORIGINS` 等配置项。

## 前端

### React

用途：

- 构建聊天界面。
- 管理消息列表、输入框、加载状态和工具调用展示。

官方资料：[React docs](https://react.dev/)

### Vite

用途：

- 前端开发服务器。
- TypeScript 构建。
- 快速热更新。

官方资料：[Vite guide](https://vite.dev/guide/)

### lucide-react

用途：

- 聊天界面图标。
- 发送、用户、机器人、工具等常见符号。

官方资料：[Lucide React](https://lucide.dev/guide/packages/lucide-react)

## 后续可加入的库

- `langsmith`：Agent 调试、trace、评估。
- `langgraph-checkpoint-sqlite`：本地持久化对话 checkpoint。
- `langgraph-checkpoint-postgres`：生产级 checkpoint。
- `sqlalchemy` / `alembic`：业务数据存储和迁移。
- `pgvector` / `chromadb` / `milvus`：RAG 向量检索。
- `redis`：缓存、限流、任务状态。
- `celery` / `dramatiq`：后台任务。
- `pytest` / `ruff`：测试和代码质量。
