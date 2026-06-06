# 架构设计

## 总体结构

```mermaid
flowchart LR
  User["用户"] --> Frontend["React 前端"]
  Frontend --> API["FastAPI /api/chat"]
  API --> AgentService["AgentService"]
  AgentService --> Agent["LangGraph create_react_agent"]
  Agent --> Model["Chat Model"]
  Agent --> Tools["Tools"]
  Agent --> Checkpointer["LangGraph Checkpointer"]
  Tools --> Calc["calculator"]
  Tools --> Time["current_time"]
  Tools --> Text["text_stats"]
```

## 请求流程

```mermaid
sequenceDiagram
  participant U as 用户
  participant F as Frontend
  participant A as FastAPI
  participant S as AgentService
  participant L as LangChain Agent
  participant T as Tools
  participant M as LLM

  U->>F: 输入消息
  F->>A: POST /api/chat(session_id, message)
  A->>S: chat(session_id, message)
  S->>L: ainvoke(messages, thread_id)
  L->>M: 让模型判断下一步
  M-->>L: 回复或工具调用
  L->>T: 执行工具
  T-->>L: 工具结果
  L->>M: 根据工具结果生成最终回复
  M-->>L: 最终回复
  L-->>S: messages
  S-->>A: answer + tool_events
  A-->>F: ChatResponse
  F-->>U: 展示回复和工具调用细节
```

## 分层设计

### API 层

文件：[backend/app/main.py](/Users/gavin/Desktop/mine/agent-chat/backend/app/main.py)

职责：

- 定义 HTTP 路由。
- 做请求/响应模型校验。
- 设置 CORS。
- 调用业务服务。

### Agent 服务层

文件：[backend/app/services/agent.py](/Users/gavin/Desktop/mine/agent-chat/backend/app/services/agent.py)

职责：

- 初始化模型。
- 创建 LangGraph prebuilt Agent。
- 绑定工具。
- 使用 `thread_id` 维持多轮会话。
- 从 LangChain 消息中提取最终回答和工具事件。

### 工具层

文件：[backend/app/tools.py](/Users/gavin/Desktop/mine/agent-chat/backend/app/tools.py)

职责：

- 定义 Agent 可调用的后端函数。
- 保持函数输入输出清晰。
- 避免把业务逻辑写进 prompt。

当前工具：

- `calculator`：安全计算简单数学表达式。
- `current_time`：查询指定时区当前时间。
- `text_stats`：统计文本长度、单词数和非空行数。

## 多轮对话设计

前端启动时生成一个 `session_id`，每次请求都传给后端。后端把它映射到 LangGraph 的 `thread_id`：

```python
config = {"configurable": {"thread_id": session_id}}
```

Agent 使用 checkpointer 保存这个 thread 的消息历史。当前是内存保存，服务重启后历史会丢失。后续可以替换为持久化 checkpointer。

## 工具调用设计

工具调用由模型决定，不由前端硬编码。前端只负责展示后端返回的 `tool_events`。

一个典型工具调用过程：

1. 用户问：“帮我算 12 * (3 + 4)”。
2. 模型判断需要调用 `calculator`。
3. LangChain 执行 Python 工具函数。
4. 工具返回 `84`。
5. 模型结合工具结果生成自然语言回答。

## 演示模式

如果没有配置 `OPENAI_API_KEY`，后端不会初始化真实模型，而是进入本地演示模式。它可以演示：

- 计算工具调用。
- 简单多轮上下文。
- 当前时间工具调用。
- 文本统计工具调用。

这个模式只用于学习 UI 和工具事件流。配置 `OPENAI_API_KEY` 后，服务会切换为真实 Agent。

## 生产化演进

这个学习版还不是生产级系统。要上线，需要重点补这些能力：

- 持久化会话：SQLite / Postgres checkpointer。
- 流式输出：SSE 或 WebSocket。
- 用户系统：用户 ID、会话列表、权限控制。
- 观测：LangSmith trace、日志、错误聚合。
- 安全：工具白名单、工具超时、敏感操作审批。
- 成本控制：token 统计、模型路由、限流。
- 测试：工具单测、API 集成测试、Agent 行为回归测试。
