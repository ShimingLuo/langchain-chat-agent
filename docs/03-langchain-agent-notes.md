# LangChain Agent 知识点

## Agent 是什么

在这个项目里，可以先把 Agent 理解成：

```text
Agent = 模型 + Prompt + 工具 + 运行循环 + 状态
```

模型本身只会生成文本或结构化指令。Agent 框架负责把模型输出解释成下一步动作，例如调用工具、继续思考或返回最终答案。

## 核心循环

典型 Agent 循环是：

1. 用户输入消息。
2. 模型读取上下文。
3. 模型决定直接回答，或调用一个/多个工具。
4. 框架执行工具。
5. 工具结果回到模型上下文。
6. 模型生成最终回答。

在 LangChain v1 中，`create_agent` 可以把这个循环封装起来。当前项目为了兼容 Python 3.9 和 LangChain 0.3 系列，使用的是 LangGraph 的 `create_react_agent`。两者的学习重点是一致的：

- `model`
- `tools`
- `system_prompt`
- 可选的 `checkpointer`

## 工具调用

工具是 Agent 能力扩展的核心。工具应满足：

- 名称清晰，例如 `calculator`。
- 参数类型明确。
- docstring 告诉模型什么时候使用它。
- 工具内部要做输入校验和错误处理。

当前项目的工具在 [backend/app/tools.py](/Users/gavin/Desktop/mine/agent-chat/backend/app/tools.py)。

## 短期记忆

短期记忆通常指当前会话里的消息历史。LangChain/LangGraph 通过 `thread_id` 和 `checkpointer` 实现。

当前项目：

```python
checkpointer=InMemorySaver()
```

优点：

- 简单，适合学习。
- 不需要数据库。

缺点：

- 服务重启后对话丢失。
- 多实例部署时无法共享状态。

后续可以替换为持久化 checkpointer。

## Prompt 的作用

`SYSTEM_PROMPT` 是 Agent 的行为边界。它不应该写成万能说明书，而应该说明：

- 助手角色。
- 回答语言。
- 什么时候倾向调用工具。
- 输出风格。

当前项目的 prompt 在 [backend/app/services/agent.py](/Users/gavin/Desktop/mine/agent-chat/backend/app/services/agent.py)。

## 为什么不要把工具逻辑写进 prompt

Prompt 适合写行为策略，不适合写确定性业务逻辑。

例如“计算数学表达式”应该交给工具，而不是让模型自己心算，因为：

- 工具结果可复现。
- 更容易测试。
- 更容易记录和审计。
- 更适合接入真实系统，例如数据库、搜索、订单系统。

## LangChain 与 LangGraph 的关系

在当前学习路径里：

- LangChain：更上层，更适合快速创建 Agent。
- LangGraph：更底层，更适合编排复杂状态机、工作流、多 Agent、人工审批。

官方文档说明 LangChain Agent 构建在 LangGraph 之上，因此学习顺序建议是：

1. 先用 LangChain `create_agent` 跑通 Agent。
2. 理解 messages、tools、checkpointer。
3. 再深入 LangGraph 自定义节点和边。
