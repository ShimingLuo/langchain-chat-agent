import { useEffect, useMemo, useState, useRef } from "react";
import {
  Bot,
  Check,
  Circle,
  Download,
  Globe2,
  Loader2,
  Pencil,
  Plus,
  Save,
  Search,
  Send,
  Settings,
  Trash2,
  User,
  Wrench,
  X,
  Upload
} from "lucide-react";
import { callAgentStream, fetchModels, type AISettings, type ChatMessage } from "./aiService";
import { BUILTIN_TOOLS } from "./tools";
import CodeEditor from "./components/CodeEditor";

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

type SkillInfo = {
  id: string;
  name: string;
  category: string;
  summary: string;
  instructions: string;
  enabled_by_default: boolean;
  is_builtin: boolean;
};

type ToolInfo = {
  name: string;
  description: string;
  args_schema: Record<string, unknown>;
};

type RemoteSkillInfo = {
  id: string;
  name: string;
  category: string;
  summary: string;
  instructions: string;
  source_url: string;
  enabled_by_default: boolean;
};

type SkillDraft = {
  id: string;
  name: string;
  category: string;
  summary: string;
  instructions: string;
  enabled_by_default: boolean;
};

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

const emptySkillDraft: SkillDraft = {
  id: "",
  name: "",
  category: "custom",
  summary: "",
  instructions: "",
  enabled_by_default: false
};

export function App() {
  const [sessionId] = useState(() => crypto.randomUUID());
  const [messages, setMessages] = useState<Message[]>([
    {
      id: crypto.randomUUID(),
      role: "assistant",
      content:
        "你好，我是 Agent Chat。左侧可以切换 Skills，右侧可以查看工具目录和本轮工具调用。"
    }
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [skills, setSkills] = useState<SkillInfo[]>([]);
  const [tools, setTools] = useState<ToolInfo[]>([]);
  const [enabledSkillIds, setEnabledSkillIds] = useState<string[]>([]);
  const [metadataError, setMetadataError] = useState("");
  const [skillDraft, setSkillDraft] = useState<SkillDraft>(emptySkillDraft);
  const [editingSkillId, setEditingSkillId] = useState<string | null>(null);
  const [skillFormError, setSkillFormError] = useState("");
  const [isSavingSkill, setIsSavingSkill] = useState(false);
  const [remoteQuery, setRemoteQuery] = useState("");
  const [remoteResults, setRemoteResults] = useState<RemoteSkillInfo[]>([]);
  const [remoteImportUrl, setRemoteImportUrl] = useState("");
  const [remoteSkillError, setRemoteSkillError] = useState("");
  const [isSearchingRemoteSkills, setIsSearchingRemoteSkills] = useState(false);
  const [installingRemoteSkillId, setInstallingRemoteSkillId] = useState("");
  const [showAddSkillModal, setShowAddSkillModal] = useState(false);
  const [addSkillTab, setAddSkillTab] = useState<"search" | "import">("search");
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [apiProvider, setApiProvider] = useState<"openai" | "azure" | "anthropic" | "custom">("openai");
  const [apiKey, setApiKey] = useState("");
  const [localApiBase, setLocalApiBase] = useState("");
  const [localModel, setLocalModel] = useState("");
  const [azureApiVersion, setAzureApiVersion] = useState("2024-02-15-preview");
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [settingsSaveMessage, setSettingsSaveMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [models, setModels] = useState<string[]>([]);
  const [isLoadingModels, setIsLoadingModels] = useState(false);
  const [showToolEditorModal, setShowToolEditorModal] = useState(false);
  const [editingTool, setEditingTool] = useState<ToolInfo | null>(null);
  const [toolEditorCode, setToolEditorCode] = useState("");

  async function loadMetadata() {
    try {
      const [skillsResponse, toolsResponse] = await Promise.all([
        fetch(`${apiBaseUrl}/api/skills`),
        fetch(`${apiBaseUrl}/api/tools`)
      ]);
      if (!skillsResponse.ok || !toolsResponse.ok) {
        throw new Error("metadata request failed");
      }
      const nextSkills = (await skillsResponse.json()) as SkillInfo[];
      const backendTools = (await toolsResponse.json()) as ToolInfo[];
      setSkills(nextSkills);
      setTools([...BUILTIN_TOOLS, ...backendTools]);
      setEnabledSkillIds((prev) => {
        const defaults = nextSkills.filter((s) => s.enabled_by_default).map((s) => s.id);
        if (prev.length === 0) return defaults;
        return prev.filter((id) => nextSkills.some((s) => s.id === id));
      });
    } catch (error) {
      setMetadataError(error instanceof Error ? error.message : "无法加载元数据");
      setTools(BUILTIN_TOOLS);
    }
  }

  useEffect(() => {
    loadMetadata();
    loadSettings();
  }, []);

  const canSend = useMemo(() => input.trim().length > 0 && !isLoading, [input, isLoading]);
  const enabledSkills = useMemo(
    () => skills.filter((skill) => enabledSkillIds.includes(skill.id)),
    [enabledSkillIds, skills]
  );
  const recentToolEvents = useMemo(
    () => messages.flatMap((message) => message.toolEvents ?? []).slice(-6).reverse(),
    [messages]
  );

  function toggleSkill(skillId: string) {
    setEnabledSkillIds((current) =>
      current.includes(skillId)
        ? current.filter((currentId) => currentId !== skillId)
        : [...current, skillId]
    );
  }

  function updateSkillDraft<K extends keyof SkillDraft>(key: K, value: SkillDraft[K]) {
    setSkillDraft((current) => ({ ...current, [key]: value }));
  }

  function editSkill(skill: SkillInfo) {
    setEditingSkillId(skill.id);
    setSkillFormError("");
    setSkillDraft({
      id: skill.id,
      name: skill.name,
      category: skill.category,
      summary: skill.summary,
      instructions: skill.instructions,
      enabled_by_default: skill.enabled_by_default
    });
  }

  function resetSkillForm() {
    setEditingSkillId(null);
    setSkillFormError("");
    setSkillDraft(emptySkillDraft);
  }

  function closeAddSkillModal() {
    setShowAddSkillModal(false);
    setAddSkillTab("search");
    setRemoteQuery("");
    setRemoteResults([]);
    setRemoteImportUrl("");
    setRemoteSkillError("");
  }

  async function loadSettings() {
    try {
      // 从 localStorage 加载 API Key
      const savedApiKey = localStorage.getItem('apiKey');
      if (savedApiKey) setApiKey(savedApiKey);

      const response = await fetch(`${apiBaseUrl}/api/settings`);
      if (response.ok) {
        const data = await response.json();
        if (data.provider) setApiProvider(data.provider as "openai" | "azure" | "anthropic" | "custom");
        if (data.api_base) setLocalApiBase(data.api_base);
        if (data.model) setLocalModel(data.model);
        if (data.azure_api_version) setAzureApiVersion(data.azure_api_version);
      }
    } catch (error) {
      console.warn("Failed to load settings:", error);
    }
  }

  async function loadModels() {
    setIsLoadingModels(true);
    try {
      const settings: AISettings = {
        provider: apiProvider,
        apiKey,
        apiBase: localApiBase,
        model: localModel,
        azureApiVersion: azureApiVersion,
      };
      const modelList = await fetchModels(settings);
      setModels(modelList);
    } catch (error) {
      console.warn("Failed to load models:", error);
    } finally {
      setIsLoadingModels(false);
    }
  }

  async function saveSettings() {
    setIsSavingSettings(true);
    setSettingsSaveMessage(null);

    try {
      // 保存 API Key 到 localStorage
      if (apiKey) {
        localStorage.setItem('apiKey', apiKey);
      } else {
        localStorage.removeItem('apiKey');
      }

      const response = await fetch(`${apiBaseUrl}/api/settings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: apiProvider,
          api_key: apiKey,
          api_base: localApiBase,
          model: localModel,
          azure_api_version: azureApiVersion
        })
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      setSettingsSaveMessage({ type: "success", text: "配置保存成功！" });

      setTimeout(() => {
        setShowSettingsModal(false);
        setSettingsSaveMessage(null);
      }, 1500);
    } catch (error) {
      setSettingsSaveMessage({
        type: "error",
        text: error instanceof Error ? error.message : "保存失败，请重试"
      });
    } finally {
      setIsSavingSettings(false);
    }
  }

  async function searchRemoteSkills() {
    if (!remoteQuery.trim()) return;
    setIsSearchingRemoteSkills(true);
    setRemoteSkillError("");

    try {
      const response = await fetch(`${apiBaseUrl}/api/skills/search`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: remoteQuery })
      });

      if (!response.ok) {
        throw new Error("搜索失败");
      }

      const data = (await response.json()) as RemoteSkillInfo[];
      setRemoteResults(data);
    } catch (error) {
      setRemoteSkillError(error instanceof Error ? error.message : "搜索失败");
    } finally {
      setIsSearchingRemoteSkills(false);
    }
  }

  async function installRemoteSkill(skill: RemoteSkillInfo) {
    setInstallingRemoteSkillId(skill.id);

    try {
      const response = await fetch(`${apiBaseUrl}/api/skills/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: skill.source_url })
      });

      if (!response.ok) {
        throw new Error("安装失败");
      }

      await loadMetadata();
      closeAddSkillModal();
    } catch (error) {
      setRemoteSkillError(error instanceof Error ? error.message : "安装失败");
    } finally {
      setInstallingRemoteSkillId("");
    }
  }

  async function importSkillFromUrl() {
    if (!remoteImportUrl.trim()) {
      setRemoteSkillError("请输入 URL");
      return;
    }

    try {
      const response = await fetch(`${apiBaseUrl}/api/skills/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: remoteImportUrl })
      });

      if (!response.ok) {
        throw new Error("导入失败");
      }

      await loadMetadata();
      closeAddSkillModal();
    } catch (error) {
      setRemoteSkillError(error instanceof Error ? error.message : "导入失败");
    }
  }

  async function saveSkill() {
    if (!skillDraft.name.trim()) {
      setSkillFormError("请输入名称");
      return;
    }

    setIsSavingSkill(true);

    try {
      const url = editingSkillId
        ? `${apiBaseUrl}/api/skills/${editingSkillId}`
        : `${apiBaseUrl}/api/skills`;
      const method = editingSkillId ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: skillDraft.name,
          category: skillDraft.category,
          summary: skillDraft.summary,
          instructions: skillDraft.instructions,
          enabled_by_default: skillDraft.enabled_by_default
        })
      });

      if (!response.ok) {
        throw new Error("保存失败");
      }

      await loadMetadata();
      resetSkillForm();
    } catch (error) {
      setSkillFormError(error instanceof Error ? error.message : "保存失败");
    } finally {
      setIsSavingSkill(false);
    }
  }

  async function deleteSkill(skillId: string) {
    try {
      const response = await fetch(`${apiBaseUrl}/api/skills/${skillId}`, {
        method: "DELETE"
      });

      if (!response.ok) {
        throw new Error("删除失败");
      }

      await loadMetadata();
    } catch (error) {
      console.error("Failed to delete skill:", error);
    }
  }

  async function submit() {
    const content = input.trim();
    if (!content) return;
    if (isLoading) return;

    // 检查 API Key
    if (!apiKey) {
      setMessages((current) => [
        ...current,
        { id: crypto.randomUUID(), role: "user", content },
        { id: crypto.randomUUID(), role: "assistant", content: "⚠️ 请先在设置中配置 API Key 才能发送消息。" }
      ]);
      setInput("");
      return;
    }

    setInput("");
    const userMessageId = crypto.randomUUID();
    const assistantMessageId = crypto.randomUUID();
    
    setMessages((current) => [
      ...current,
      { id: userMessageId, role: "user", content }
    ]);
    setIsLoading(true);

    // 先添加一个空的 assistant 消息用于流式更新
    setMessages((current) => [
      ...current,
      { id: assistantMessageId, role: "assistant", content: "" }
    ]);

    try {
      const settings: AISettings = {
        provider: apiProvider,
        apiKey,
        apiBase: localApiBase,
        model: localModel,
        azureApiVersion: azureApiVersion,
      };

      const chatHistory: ChatMessage[] = messages.slice(-10).map((msg) => ({
        role: msg.role === "user" ? "user" : "assistant",
        content: msg.content,
      }));

      const toolEvents: ToolEvent[] = [];

      const result = await callAgentStream(
        content,
        settings,
        enabledSkills,
        tools,
        chatHistory,
        {
          onToken: (token) => {
            setMessages((current) =>
              current.map((msg) =>
                msg.id === assistantMessageId
                  ? { ...msg, content: msg.content + token }
                  : msg
              )
            );
          },
          onToolEvent: (event) => {
            toolEvents.push({
              name: event.name,
              input: event.input,
              output: event.output,
            });
            setMessages((current) =>
              current.map((msg) =>
                msg.id === assistantMessageId
                  ? { ...msg, toolEvents: [...toolEvents] }
                  : msg
              )
            );
          },
        }
      );

      if (result.error) {
        setMessages((current) =>
          current.map((msg) =>
            msg.id === assistantMessageId
              ? {
                  ...msg,
                  content: `❌ API 错误：\n\n${result.error}\n\n请检查 API Key 配置或充值账户。`
                }
              : msg
          )
        );
      }
    } catch (error) {
      setMessages((current) =>
        current.map((msg) =>
          msg.id === assistantMessageId
            ? {
                ...msg,
                content: `请求失败：${error instanceof Error ? error.message : "未知错误"}`
              }
            : msg
        )
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="app">
      <header className="topbar">
        <div className="brand" aria-label="Agent Chat">
          <span className="brand-main">agent</span>
          <span className="slash">/</span>
          <span>chat</span>
          <span className="cursor-block" aria-hidden="true" />
        </div>
        <div className="crumb">
          <span>/</span>
          <span>workspace</span>
          <span>/</span>
          <strong>session {sessionId.slice(0, 8)}</strong>
        </div>
        <div className="top-actions">
          <span className="status-dot" title={metadataError || "metadata loaded"} />
          <button className="iconbtn" type="button" aria-label="设置" title="设置" onClick={async () => {
            await loadSettings();
            setShowSettingsModal(true);
          }}>
            <Settings size={15} />
          </button>
        </div>
      </header>

      <section className="app-body">
        <aside className="sidebar" aria-label="Skills 管理">
          <div className="panel-head">
            <div>
              <strong>Skills</strong>
              <small>{enabledSkills.length} enabled</small>
            </div>
          </div>

          <div className="skill-add-btn">
            <button type="button" onClick={() => setShowAddSkillModal(true)}>
              <Plus size={12} />
              添加 Skill
            </button>
          </div>

          <div className="skill-list">
            {skills.map((skill) => (
              <div
                key={skill.id}
                className={`skill-row ${enabledSkillIds.includes(skill.id) ? "on" : ""}`}
                onClick={() => toggleSkill(skill.id)}
              >
                <button className="skill-toggle" type="button">
                  <span className="toggle-icon">
                    {enabledSkillIds.includes(skill.id) ? <Check size={14} /> : <Circle size={14} />}
                  </span>
                  <span className="skill-copy">
                    <span>
                      <strong>{skill.name}</strong>
                      {skill.is_builtin && <em>builtin</em>}
                    </span>
                    <small>{skill.summary}</small>
                  </span>
                </button>
                <div className="skill-actions">
                  <button className="iconbtn" type="button" onClick={(e) => {
                    e.stopPropagation();
                    editSkill(skill);
                  }}>
                    <Pencil size={12} />
                  </button>
                  {!skill.is_builtin && (
                    <button className="iconbtn" type="button" onClick={(e) => {
                      e.stopPropagation();
                      deleteSkill(skill.id);
                    }}>
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {skills.length === 0 && (
            <div className="notice">
              暂无 Skills
            </div>
          )}
        </aside>

        <section className="chat-panel">
          <div className="chat-head">
            <div>
              <h1>Agent Chat</h1>
              <p>启用 {enabledSkills.length} 个 Skills，可用 {tools.length} 个工具</p>
            </div>
            <div className="metric-strip">
              <span>{enabledSkills.length} skills</span>
              <span>{tools.length} tools</span>
            </div>
          </div>

          <div className="messages" aria-label="聊天消息">
            {messages.map((message) => (
              <div key={message.id} className={`message ${message.role}`}>
                <div className="avatar">
                  {message.role === "user" ? <User size={16} /> : <Bot size={16} />}
                </div>
                <div className="bubble">
                  {message.content ? (
                    <p>
                      {message.content}
                      {isLoading && message.role === "assistant" && messages[messages.length - 1].id === message.id && (
                        <span className="typing-cursor" />
                      )}
                    </p>
                  ) : (
                    <span className="pending">
                      <Loader2 size={14} />
                      思考中...
                    </span>
                  )}
                  {message.toolEvents && message.toolEvents.length > 0 && (
                    <div className="tool-events">
                      {message.toolEvents.map((event, idx) => (
                        <details key={idx} className="tool-card">
                          <summary>
                            <Wrench size={14} className="tc-glyph" />
                            <span className="tc-name">{event.name}</span>
                            <span className="tc-args">{JSON.stringify(event.input)}</span>
                            <span className="tc-meta">工具调用</span>
                          </summary>
                          <pre>{typeof event.output === "object" ? JSON.stringify(event.output, null, 2) : String(event.output)}</pre>
                        </details>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="composer" aria-label="发送消息">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder="输入消息..."
            disabled={isLoading}
            autoFocus
            rows={2}
          />
          <button type="submit" disabled={!canSend}>
            <Send size={18} />
          </button>
        </form>

        <aside className="inspector" aria-label="工具目录">
          <div className="panel-head">
            <div>
              <strong>Tools</strong>
              <small>{tools.length} available</small>
            </div>
            <button
              className="iconbtn"
              type="button"
              title="添加工具"
              onClick={() => {
                setEditingTool(null);
                setToolEditorCode(`// 工具名称: my_tool
// 描述: 这是一个自定义工具

function my_tool(args) {
  // 在这里编写工具逻辑
  const input = args.input;
  return "结果: " + input;
}`);
                setShowToolEditorModal(true);
              }}
            >
              <Plus size={14} />
            </button>
          </div>

          <div className="tool-catalog">
            {tools.map((tool, idx) => (
              <div key={`tool-${idx}-${tool.name}`} className="tool-row">
                <div className="tool-icon">
                  <Wrench size={12} />
                </div>
                <div className="tool-info">
                  <strong>{tool.name}</strong>
                  <small>{tool.description}</small>
                </div>
                <div className="tool-actions">
                  <button
                    type="button"
                    title="编辑工具"
                    onClick={() => {
                      setEditingTool(tool);
                      setToolEditorCode(`// 工具名称: ${tool.name}
// 描述: ${tool.description}

function ${tool.name}(args) {
  // 工具参数: ${JSON.stringify(tool.args_schema, null, 2)}
  // 在这里编写工具逻辑
  return "结果";
}`);
                      setShowToolEditorModal(true);
                    }}
                  >
                    <Pencil size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {recentToolEvents.length > 0 && (
            <div>
              <div className="panel-head">
                <div>
                  <strong>Recent Calls</strong>
                  <small>{recentToolEvents.length} events</small>
                </div>
              </div>
              <div className="tool-catalog">
                {recentToolEvents.map((event, idx) => (
                  <div key={`recent-event-${idx}`} className="tool-row">
                    <code>{event.name}</code>
                    <small>{typeof event.input === "object" ? JSON.stringify(event.input) : String(event.input)}</small>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>
      </section>

      {showAddSkillModal && (
        <div className="modal-overlay" onClick={closeAddSkillModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">
                <Plus size={16} />
                添加 Skill
              </div>
              <button className="modal-close" onClick={closeAddSkillModal}>
                <X size={16} />
              </button>
            </div>

            <div className="modal-tabs">
              <button
                className={`tab-btn ${addSkillTab === "search" ? "active" : ""}`}
                onClick={() => setAddSkillTab("search")}
              >
                <Search size={14} />
                搜索 SkillHub
              </button>
              <button
                className={`tab-btn ${addSkillTab === "import" ? "active" : ""}`}
                onClick={() => setAddSkillTab("import")}
              >
                <Download size={14} />
                导入 URL
              </button>
            </div>

            {addSkillTab === "search" && (
              <div className="modal-body">
                <div className="modal-search">
                  <input
                    type="text"
                    value={remoteQuery}
                    onChange={(e) => setRemoteQuery(e.target.value)}
                    placeholder="搜索 skills..."
                    onKeyDown={(e) => e.key === "Enter" && searchRemoteSkills()}
                  />
                  <button type="button" onClick={searchRemoteSkills} disabled={isSearchingRemoteSkills}>
                    {isSearchingRemoteSkills ? <Loader2 size={14} /> : <Search size={14} />}
                  </button>
                </div>

                {remoteSkillError && <div className="notice compact">{remoteSkillError}</div>}

                {remoteResults.length > 0 ? (
                  <div className="modal-results">
                    {remoteResults.map((skill) => (
                      <div key={skill.id} className="modal-skill-row">
                        <div>
                          <strong>{skill.name}<em>{skill.category}</em></strong>
                          <small>{skill.summary}</small>
                        </div>
                        <button
                          type="button"
                          onClick={() => installRemoteSkill(skill)}
                          disabled={installingRemoteSkillId === skill.id}
                        >
                          {installingRemoteSkillId === skill.id ? (
                            <Loader2 size={14} />
                          ) : (
                            <Download size={14} />
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                ) : remoteQuery ? (
                  <div className="modal-empty">
                    <Search size={32} />
                    <p>未找到匹配的 skills</p>
                    <small>尝试其他关键词</small>
                  </div>
                ) : (
                  <div className="modal-empty">
                    <Globe2 size={32} />
                    <p>搜索 SkillHub</p>
                    <small>输入关键词查找可用的 Skills</small>
                  </div>
                )}
              </div>
            )}

            {addSkillTab === "import" && (
              <div className="modal-body">
                <div className="modal-import">
                  <input
                    type="text"
                    value={remoteImportUrl}
                    onChange={(e) => setRemoteImportUrl(e.target.value)}
                    placeholder="输入 Skill URL..."
                  />
                  <button type="button" onClick={importSkillFromUrl}>
                    <Upload size={14} />
                  </button>
                </div>
                {remoteSkillError && <div className="notice compact">{remoteSkillError}</div>}
                <div className="modal-hint">
                  <p>导入说明：</p>
                  <ul>
                    <li>支持导入 JSON 格式的 Skill 定义文件</li>
                    <li>URL 必须是公开可访问的</li>
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {showSettingsModal && (
        <div className="modal-overlay">
          <div className="modal-content settings-modal">
            <div className="modal-header">
              <div className="modal-title">
                <Settings size={16} />
                设置
              </div>
              <button className="modal-close" onClick={() => setShowSettingsModal(false)}>
                <X size={16} />
              </button>
            </div>

            <div className="modal-body settings-body">
              <div className="settings-section">
                <h3>API 提供商</h3>
                <div className="provider-selector">
                  {([
                    { value: "openai", label: "OpenAI" },
                    { value: "azure", label: "Azure" },
                    { value: "anthropic", label: "Anthropic" },
                    { value: "custom", label: "自定义" },
                  ] as const).map((provider) => (
                    <button
                      key={provider.value}
                      className={`provider-btn ${apiProvider === provider.value ? "active" : ""}`}
                      onClick={() => setApiProvider(provider.value)}
                    >
                      {provider.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="settings-section">
                <h3>API Key</h3>
                <div className="settings-form">
                  <div className="settings-row">
                    <label>API Key</label>
                    <input
                      type="password"
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder="sk-..."
                    />
                  </div>
                </div>
              </div>

              <div className="settings-section">
                <h3>连接配置</h3>
                <div className="settings-form">
                  {apiProvider === "azure" && (
                    <div className="settings-row">
                      <label>API 版本</label>
                      <input
                        type="text"
                        value={azureApiVersion}
                        onChange={(e) => setAzureApiVersion(e.target.value)}
                        placeholder="2024-02-15-preview"
                      />
                    </div>
                  )}
                  {(apiProvider === "openai" || apiProvider === "custom") && (
                    <div className="settings-row">
                      <label>API Base URL</label>
                      <input
                        type="text"
                        value={localApiBase}
                        onChange={(e) => setLocalApiBase(e.target.value)}
                        placeholder={apiProvider === "openai" ? "留空使用默认" : "https://api.example.com"}
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="settings-section">
                <div className="section-header">
                  <h3>模型选择</h3>
                  <button
                    type="button"
                    className="add-key-btn"
                    onClick={loadModels}
                    disabled={isLoadingModels || !apiKey}
                  >
                    {isLoadingModels ? <Loader2 size={12} /> : <Search size={12} />}
                    拉取模型
                  </button>
                </div>
                <div className="settings-form">
                  <div className="settings-row">
                    {models.length > 0 ? (
                      <div className="model-select-wrapper">
                        <select
                          value={localModel}
                          onChange={(e) => setLocalModel(e.target.value)}
                        >
                          <option value="">请选择模型</option>
                          {models.map((model) => (
                            <option key={model} value={model}>
                              {model}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <input
                        type="text"
                        value={localModel}
                        onChange={(e) => setLocalModel(e.target.value)}
                        placeholder={apiProvider === "anthropic" ? "claude-3-sonnet" : "gpt-4o"}
                      />
                    )}
                  </div>
                </div>
                {models.length > 0 && (
                  <div className="model-hint">
                    <small>已从 API 拉取 {models.length} 个可用模型</small>
                  </div>
                )}
              </div>

              <div className="settings-actions">
                <button className="save-settings" type="button" onClick={saveSettings} disabled={isSavingSettings}>
                  {isSavingSettings ? <Loader2 size={14} /> : <Save size={14} />}
                  {isSavingSettings ? "保存中..." : "保存配置"}
                </button>
                {settingsSaveMessage && (
                  <div className={`save-message ${settingsSaveMessage.type}`}>
                    {settingsSaveMessage.type === "success" ? <Check size={14} /> : <X size={14} />}
                    {settingsSaveMessage.text}
                  </div>
                )}
              </div>

              <div className="settings-hint">
                <p>配置说明：</p>
                <ul>
                  <li>API Key 是访问 AI 服务的凭证（不回显已保存的 Key）</li>
                  <li>点击"拉取模型"可获取当前 API 可用的模型列表</li>
                  <li>也可以直接输入模型名称</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {editingSkillId !== null && (
        <div className="modal-overlay" onClick={resetSkillForm}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">
                <Pencil size={16} />
                {editingSkillId ? "编辑 Skill" : "新建 Skill"}
              </div>
              <button className="modal-close" onClick={resetSkillForm}>
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">
              {skillFormError && <div className="notice compact">{skillFormError}</div>}
              <div className="settings-form">
                <div className="settings-row">
                  <label>名称</label>
                  <input
                    type="text"
                    value={skillDraft.name}
                    onChange={(e) => updateSkillDraft("name", e.target.value)}
                    placeholder="Skill 名称"
                  />
                </div>
                <div className="settings-row">
                  <label>分类</label>
                  <select value={skillDraft.category} onChange={(e) => updateSkillDraft("category", e.target.value)}>
                    <option value="custom">自定义</option>
                    <option value="productivity">效率</option>
                    <option value="knowledge">知识</option>
                    <option value="entertainment">娱乐</option>
                  </select>
                </div>
                <div className="settings-row">
                  <label>摘要</label>
                  <input
                    type="text"
                    value={skillDraft.summary}
                    onChange={(e) => updateSkillDraft("summary", e.target.value)}
                    placeholder="简短描述"
                  />
                </div>
                <div className="settings-row">
                  <label>指令</label>
                  <textarea
                    value={skillDraft.instructions}
                    onChange={(e) => updateSkillDraft("instructions", e.target.value)}
                    placeholder="详细指令..."
                    rows={4}
                    style={{ minHeight: "100px" }}
                  />
                </div>
                <div className="settings-row">
                  <label>
                    <input
                      type="checkbox"
                      checked={skillDraft.enabled_by_default}
                      onChange={(e) => updateSkillDraft("enabled_by_default", e.target.checked)}
                      id="enabled_by_default"
                    />
                    默认启用
                  </label>
                </div>
              </div>
              <div className="settings-actions">
                <button className="save-settings" type="button" onClick={saveSkill} disabled={isSavingSkill}>
                  {isSavingSkill ? <Loader2 size={14} /> : <Save size={14} />}
                  {isSavingSkill ? "保存中..." : "保存"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showToolEditorModal && (
        <div className="modal-overlay">
          <div className="modal-content tool-editor-modal">
            <div className="modal-header">
              <div className="modal-title">
                <Wrench size={16} />
                {editingTool ? `编辑工具: ${editingTool.name}` : "添加工具"}
              </div>
              <button className="modal-close" onClick={() => setShowToolEditorModal(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="tool-editor-body">
              <div className="tool-editor-row">
                <label>工具代码 (JavaScript)</label>
                <CodeEditor
                  value={toolEditorCode}
                  onChange={setToolEditorCode}
                  language="javascript"
                  placeholder="// 在这里编写工具代码..."
                />
              </div>
            </div>
            <div className="tool-editor-actions">
              <button type="button" onClick={() => setShowToolEditorModal(false)}>
                取消
              </button>
              <button type="button" onClick={() => {
                // TODO: 保存工具代码到文件
                alert("工具保存功能开发中...\n\n代码:\n" + toolEditorCode);
                setShowToolEditorModal(false);
              }}>
                <Save size={14} />
                保存
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
