# 学习路线与资料

## 推荐学习顺序

### 第一阶段：跑通项目

目标：

- 理解前端如何把消息发给后端。
- 理解后端如何调用 LangChain Agent。
- 理解 `session_id` 如何实现多轮对话。
- 理解工具为什么会被模型调用。

建议任务：

- 启动后端和前端。
- 问：“帮我计算 12 * (3 + 4)”。
- 问：“刚才的结果加 10 是多少？”观察多轮上下文。
- 问：“上海现在几点？”观察工具调用。

### 第二阶段：读 LangChain 核心文档

重点：

- Agent loop
- Model interface
- Tools
- Messages
- Short-term memory
- Streaming

资料：

- [LangChain overview](https://docs.langchain.com/oss/python/langchain/overview)
- [LangChain agents](https://docs.langchain.com/oss/python/langchain/agents)
- [LangChain tools](https://docs.langchain.com/oss/python/langchain/tools)
- [LangChain short-term memory](https://docs.langchain.com/oss/python/langchain/short-term-memory)
- [LangChain streaming](https://docs.langchain.com/oss/python/langchain/streaming)

### 第三阶段：学习 LangGraph

重点：

- State
- Node
- Edge
- Checkpoint
- Human-in-the-loop
- Durable execution

资料：

- [LangGraph overview](https://docs.langchain.com/oss/python/langgraph/overview)
- [LangGraph quickstart](https://docs.langchain.com/oss/python/langgraph/quickstart)

### 第四阶段：理解模型工具调用

重点：

- 模型如何输出 tool call。
- tool schema 为什么依赖类型定义。
- 工具调用和普通文本回答的区别。
- 如何处理工具错误。

资料：

- [OpenAI function calling](https://developers.openai.com/api/docs/guides/function-calling)
- [OpenAI API docs](https://developers.openai.com/api/docs/)

### 第五阶段：加 RAG

重点：

- Embedding
- Vector database
- Retriever
- Chunking
- Rerank
- Citation

资料：

- [LangChain retrieval](https://docs.langchain.com/oss/python/langchain/retrieval)
- [OpenAI embeddings](https://developers.openai.com/api/docs/guides/embeddings)

### 第六阶段：观测与评估

重点：

- Trace 每一次模型调用。
- Trace 工具调用输入输出。
- 评估回答质量。
- 回归测试 Agent 行为。

资料：

- [LangSmith](https://docs.smith.langchain.com/)

## AI Agent 关键概念速查

- LLM：大语言模型，负责理解和生成。
- Message：模型输入输出的消息结构。
- System Prompt：控制助手角色和行为的系统提示词。
- Tool Calling：模型决定调用外部函数或 API。
- Agent Loop：模型和工具之间的多步循环。
- Memory：对话历史或长期用户偏好。
- Checkpointer：保存 Agent 运行状态，用于恢复会话。
- RAG：检索增强生成，让模型基于外部知识回答。
- Guardrails：输入输出安全约束。
- Observability：追踪、日志、评估和调试。

## 练习题

1. 增加一个 `weather` 工具，可以先返回假数据。
2. 把 `InMemorySaver` 替换成 SQLite checkpointer。
3. 给 `/api/chat` 增加流式响应。
4. 给前端增加会话列表。
5. 加入 LangSmith trace，观察每一次工具调用。
6. 做一个本地 Markdown 文档 RAG 问答。

