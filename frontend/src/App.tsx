import { FormEvent, useMemo, useState } from "react";
import { Bot, Hammer, Loader2, Send, User } from "lucide-react";

type Role = "user" | "assistant";

type ToolEvent = {
  name: string;
  input?: unknown;
  output?: unknown;
};

type Message = {
  id: string;
  role: Role;
  content: string;
  toolEvents?: ToolEvent[];
};

type ChatResponse = {
  session_id: string;
  answer: string;
  tool_events: ToolEvent[];
};

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

export function App() {
  const [sessionId] = useState(() => crypto.randomUUID());
  const [messages, setMessages] = useState<Message[]>([
    {
      id: crypto.randomUUID(),
      role: "assistant",
      content: "你好，我是 Agent Chat。你可以问我问题，也可以让我计算、查时间、统计文本。"
    }
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const canSend = useMemo(() => input.trim().length > 0 && !isLoading, [input, isLoading]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = input.trim();
    if (!content) return;

    setInput("");
    setMessages((current) => [
      ...current,
      { id: crypto.randomUUID(), role: "user", content }
    ]);
    setIsLoading(true);

    try {
      const response = await fetch(`${apiBaseUrl}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: sessionId, message: content })
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = (await response.json()) as ChatResponse;
      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: data.answer,
          toolEvents: data.tool_events
        }
      ]);
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: `请求失败：${error instanceof Error ? error.message : "未知错误"}`
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="app">
      <section className="shell">
        <header className="topbar">
          <div>
            <h1>Agent Chat</h1>
            <p>LangChain 多轮对话与工具调用学习项目</p>
          </div>
          <span className="session">Session {sessionId.slice(0, 8)}</span>
        </header>

        <div className="messages" aria-live="polite">
          {messages.map((message) => (
            <article className={`message ${message.role}`} key={message.id}>
              <div className="avatar" aria-hidden="true">
                {message.role === "assistant" ? <Bot size={18} /> : <User size={18} />}
              </div>
              <div className="bubble">
                <p>{message.content}</p>
                {message.toolEvents?.length ? (
                  <div className="tools">
                    {message.toolEvents.map((toolEvent, index) => (
                      <details key={`${toolEvent.name}-${index}`}>
                        <summary>
                          <Hammer size={14} />
                          {toolEvent.name}
                        </summary>
                        <pre>{JSON.stringify(toolEvent, null, 2)}</pre>
                      </details>
                    ))}
                  </div>
                ) : null}
              </div>
            </article>
          ))}
          {isLoading ? (
            <article className="message assistant">
              <div className="avatar" aria-hidden="true">
                <Bot size={18} />
              </div>
              <div className="bubble pending">
                <Loader2 size={16} />
                思考中
              </div>
            </article>
          ) : null}
        </div>

        <form className="composer" onSubmit={submit}>
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="输入消息，例如：帮我计算 12 * (3 + 4)，并告诉我上海现在几点"
            rows={3}
          />
          <button type="submit" disabled={!canSend} aria-label="发送">
            <Send size={18} />
          </button>
        </form>
      </section>
    </main>
  );
}

