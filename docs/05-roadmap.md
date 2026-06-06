# 开发路线图

## Milestone 1：最小聊天应用

状态：已完成基础骨架。

能力：

- FastAPI 后端。
- React 前端。
- LangChain Agent。
- 多轮对话。
- 计算、时间、文本统计工具。
- 工具调用展示。

## Milestone 2：开发体验增强

建议内容：

- 增加 `Makefile` 或 `taskfile`。
- 增加后端测试。
- 增加前端构建校验。
- 增加统一日志。
- 增加异常响应格式。

## Milestone 3：流式输出

建议内容：

- 后端增加 SSE endpoint。
- Agent 使用 streaming。
- 前端逐 token 展示回复。
- 工具调用中间状态实时展示。

## Milestone 4：持久化会话

建议内容：

- 增加会话表和消息表。
- checkpointer 改为 SQLite 或 Postgres。
- 前端支持新建、切换、删除会话。

## Milestone 5：RAG 知识库

建议内容：

- 文档上传。
- 文档切分。
- Embedding。
- 向量数据库。
- 检索工具。
- 回答引用来源。

## Milestone 6：生产化

建议内容：

- 用户认证。
- 权限控制。
- 工具审批。
- 限流与成本控制。
- LangSmith 观测。
- Docker 部署。
- CI 检查。

