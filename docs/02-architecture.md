# 架构设计

## 总体结构

```mermaid
flowchart LR
  User["用户"] --> Frontend["React 前端"]
  Frontend --> API["FastAPI /api/chat"]
  Frontend --> MetaAPI["FastAPI /api/skills /api/tools"]
  API --> AgentService["AgentService"]
  MetaAPI --> SkillRegistry["Skills Registry"]
  MetaAPI --> ToolCatalog["Tools Catalog"]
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

  U->>F: 启用 Skills 并输入消息
  F->>A: POST /api/chat(session_id, message, enabled_skill_ids)
  A->>S: chat(session_id, message, enabled_skill_ids)
  S->>S: 将启用的 Skills 注入本轮上下文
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

当前接口：

- `GET /api/skills`：返回内置 Skills 和自定义 Skills 清单。
- `POST /api/skills`：新增自定义 Skill。
- `PATCH /api/skills/{skill_id}`：编辑自定义 Skill。
- `DELETE /api/skills/{skill_id}`：删除自定义 Skill。
- `GET /api/skills/remote/search`：从配置的远程 Skill index 检索 Skills。
- `POST /api/skills/remote/import`：从远程 `skill.json` 或 `SKILL.md` raw URL 导入 Skill。
- `GET /api/tools`：返回 LangChain 工具目录和参数 schema。
- `POST /api/chat`：执行聊天，请求体可带 `enabled_skill_ids`。

### Agent 服务层

文件：[backend/app/services/agent.py](/Users/gavin/Desktop/mine/agent-chat/backend/app/services/agent.py)

职责：

- 初始化模型。
- 创建 LangGraph prebuilt Agent。
- 绑定工具。
- 使用 `thread_id` 维持多轮会话。
- 将前端启用的 Skills 注入本轮用户消息上下文。
- 从 LangChain 消息中提取最终回答和工具事件。

### Skills 层

文件：[backend/app/skills.py](/Users/gavin/Desktop/mine/agent-chat/backend/app/skills.py)

职责：

- 定义内置 Skills 的名称、分类、摘要和执行指令。
- 将自定义 Skills 保存到 [backend/data/skills.json](/Users/gavin/Desktop/mine/agent-chat/backend/data/skills.json)。
- 从 `SKILL_INDEX_URLS` 配置的远程 JSON index 检索可安装 Skills。
- 从远程 `skill.json` 或 `SKILL.md` raw URL 解析并安装 Skill。
- 提供默认启用 Skills。
- 根据前端传入的 `enabled_skill_ids` 生成本轮 Agent 上下文。

内置 Skills 由代码维护，只能启用/停用；自定义 Skills 可通过界面新增、编辑和删除。

### 工具层

文件：[backend/app/tools.py](/Users/gavin/Desktop/mine/agent-chat/backend/app/tools.py)

职责：

- 定义 Agent 可调用的后端函数。
- 暴露工具目录和参数 schema，供前端工具面板展示。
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
