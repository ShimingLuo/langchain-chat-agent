import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  Bot,
  BookOpen,
  Check,
  Circle,
  Download,
  Globe2,
  Hammer,
  Loader2,
  MessageSquare,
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
  error?: string;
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

  useEffect(() => {
    let ignore = false;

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
        const nextTools = (await toolsResponse.json()) as ToolInfo[];
        if (ignore) return;
        setSkills(nextSkills);
        setTools(nextTools);
        setEnabledSkillIds(
          nextSkills.filter((skill) => skill.enabled_by_default).map((skill) => skill.id)
        );
      } catch (error) {
        if (!ignore) {
          setMetadataError(error instanceof Error ? error.message : "无法加载元数据");
        }
      }
    }

    loadMetadata();
    return () => {
      ignore = true;
    };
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
      const response = await fetch(`${apiBaseUrl}/api/settings`);
      if (response.ok) {
        const data = await response.json();
        if (data.provider) setApiProvider(data.provider as "openai" | "azure" | "anthropic" | "custom");
        if (data.api_base) setLocalApiBase(data.api_base);
        if (data.model) setLocalModel(data.model);
        if (data.azure_api_version) setAzureApiVersion(data.azure_api_version);
        // API Key 不回显
      }
    } catch (error) {
      console.warn("Failed to load settings:", error);
    }
  }

  async function loadModels() {
    setIsLoadingModels(true);
    try {
      const response = await fetch(`${apiBaseUrl}/api/models`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: apiProvider,
          api_key: apiKey,
          api_base: localApiBase || undefined,
          azure_api_version: azureApiVersion
        })
      });
      if (response.ok) {
        const data = await response.json();
        setModels(data.models || []);
      }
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

  async function saveSkill(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSavingSkill(true);
    setSkillFormError("");

    try {
      const response = await fetch(
        editingSkillId
          ? `${apiBaseUrl}/api/skills/${encodeURIComponent(editingSkillId)}`
          : `${apiBaseUrl}/api/skills`,
        {
          method: editingSkillId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            editingSkillId
              ? {
                  name: skillDraft.name,
                  category: skillDraft.category,
                  summary: skillDraft.summary,
                  instructions: skillDraft.instructions,
                  enabled_by_default: skillDraft.enabled_by_default
                }
              : {
                  id: skillDraft.id || undefined,
                  name: skillDraft.name,
                  category: skillDraft.category,
                  summary: skillDraft.summary,
                  instructions: skillDraft.instructions,
                  enabled_by_default: skillDraft.enabled_by_default
                }
          )
        }
      );

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const savedSkill = (await response.json()) as SkillInfo;
      setSkills((current) => {
        const exists = current.some((skill) => skill.id === savedSkill.id);
        if (exists) {
          return current.map((skill) => (skill.id === savedSkill.id ? savedSkill : skill));
        }
        return [...current, savedSkill];
      });
      if (savedSkill.enabled_by_default) {
        setEnabledSkillIds((current) =>
          current.includes(savedSkill.id) ? current : [...current, savedSkill.id]
        );
      }
      resetSkillForm();
    } catch (error) {
      setSkillFormError(error instanceof Error ? error.message : "保存 Skill 失败");
    } finally {
      setIsSavingSkill(false);
    }
  }

  async function searchRemoteSkills(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSearchingRemoteSkills(true);
    setRemoteSkillError("");

    try {
      const response = await fetch(
        `${apiBaseUrl}/api/skills/remote/search?query=${encodeURIComponent(remoteQuery)}`
      );
      if (!response.ok) {
        throw new Error(await response.text());
      }
      const results = (await response.json()) as RemoteSkillInfo[];
      setRemoteResults(results);
      if (!results.length) {
        setRemoteSkillError("没有找到远程 Skills。可配置 SKILL_INDEX_URLS，或直接粘贴 raw URL 导入。");
      }
    } catch (error) {
      setRemoteSkillError(error instanceof Error ? error.message : "远程检索失败");
    } finally {
      setIsSearchingRemoteSkills(false);
    }
  }

  async function installRemoteSkill(remoteSkill: RemoteSkillInfo) {
    setInstallingRemoteSkillId(remoteSkill.id);
    setRemoteSkillError("");

    try {
      const response = await fetch(`${apiBaseUrl}/api/skills`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: remoteSkill.id,
          name: remoteSkill.name,
          category: remoteSkill.category,
          summary: remoteSkill.summary,
          instructions: remoteSkill.instructions,
          enabled_by_default: remoteSkill.enabled_by_default
        })
      });
      if (!response.ok) {
        throw new Error(await response.text());
      }
      const savedSkill = (await response.json()) as SkillInfo;
      setSkills((current) => [...current, savedSkill]);
      if (savedSkill.enabled_by_default) {
        setEnabledSkillIds((current) => [...current, savedSkill.id]);
      }
    } catch (error) {
      setRemoteSkillError(error instanceof Error ? error.message : "安装远程 Skill 失败");
    } finally {
      setInstallingRemoteSkillId("");
    }
  }

  async function importRemoteSkill(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const url = remoteImportUrl.trim();
    if (!url) return;

    setInstallingRemoteSkillId("url");
    setRemoteSkillError("");
    try {
      const response = await fetch(`${apiBaseUrl}/api/skills/remote/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url })
      });
      if (!response.ok) {
        throw new Error(await response.text());
      }
      const savedSkill = (await response.json()) as SkillInfo;
      setSkills((current) => [...current, savedSkill]);
      setRemoteImportUrl("");
      closeAddSkillModal();
    } catch (error) {
      setRemoteSkillError(error instanceof Error ? error.message : "导入远程 Skill 失败");
    } finally {
      setInstallingRemoteSkillId("");
    }
  }

  async function removeSkill(skill: SkillInfo) {
    if (skill.is_builtin) return;
    const confirmed = window.confirm(`删除 Skill「${skill.name}」？`);
    if (!confirmed) return;

    setSkillFormError("");
    const response = await fetch(`${apiBaseUrl}/api/skills/${encodeURIComponent(skill.id)}`, {
      method: "DELETE"
    });
    if (!response.ok) {
      setSkillFormError(await response.text());
      return;
    }
    setSkills((current) => current.filter((currentSkill) => currentSkill.id !== skill.id));
    setEnabledSkillIds((current) => current.filter((skillId) => skillId !== skill.id));
    if (editingSkillId === skill.id) {
      resetSkillForm();
    }
  }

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
        body: JSON.stringify({
          session_id: sessionId,
          message: content,
          enabled_skill_ids: enabledSkillIds
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = (await response.json()) as ChatResponse;
      
      // 如果后端返回了错误信息
      if (data.error) {
        setMessages((current) => [
          ...current,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            content: `❌ API 错误：\n\n${data.error}\n\n请检查 API Key 配置或充值账户。`
          }
        ]);
      } else {
        setMessages((current) => [
          ...current,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            content: data.answer,
            toolEvents: data.tool_events
          }
        ]);
      }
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
            <BookOpen size={16} />
          </div>

          {metadataError ? <div className="notice">{metadataError}</div> : null}

          <div className="skill-add-btn">
            <button type="button" onClick={() => setShowAddSkillModal(true)}>
              <Plus size={14} />
              添加 Skill
            </button>
          </div>
          <div className="skill-list">
            {skills.map((skill) => {
              const enabled = enabledSkillIds.includes(skill.id);
              return (
                <div
                  className={`skill-row ${enabled ? "on" : ""}`}
                  key={skill.id}
                >
                  <button
                    className="skill-toggle"
                    type="button"
                    onClick={() => toggleSkill(skill.id)}
                  >
                    <span className="toggle-icon" aria-hidden="true">
                      {enabled ? <Check size={14} /> : <Circle size={14} />}
                    </span>
                    <span className="skill-copy">
                      <span>
                        <strong>{skill.name}</strong>
                        <em>{skill.category}</em>
                        {skill.is_builtin ? <em>built-in</em> : null}
                      </span>
                      <small>{skill.summary}</small>
                    </span>
                  </button>
                  {!skill.is_builtin ? (
                    <span className="skill-actions">
                      <button type="button" onClick={() => editSkill(skill)} aria-label="编辑 Skill">
                        <Pencil size={13} />
                      </button>
                      <button type="button" onClick={() => removeSkill(skill)} aria-label="删除 Skill">
                        <Trash2 size={13} />
                      </button>
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>

          {showAddSkillModal ? (
            <div className="modal-overlay" onClick={closeAddSkillModal}>
              <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                  <div className="modal-title">
                    <BookOpen size={18} />
                    <strong>添加 Skill</strong>
                  </div>
                  <button type="button" onClick={closeAddSkillModal} className="modal-close">
                    <X size={16} />
                  </button>
                </div>

                <div className="modal-tabs">
                  <button
                    type="button"
                    className={`tab-btn ${addSkillTab === "search" ? "active" : ""}`}
                    onClick={() => {
                      setAddSkillTab("search");
                      setRemoteSkillError("");
                    }}
                  >
                    <Search size={14} />
                    <span>搜索 SkillHub</span>
                  </button>
                  <button
                    type="button"
                    className={`tab-btn ${addSkillTab === "import" ? "active" : ""}`}
                    onClick={() => {
                      setAddSkillTab("import");
                      setRemoteSkillError("");
                    }}
                  >
                    <Upload size={14} />
                    <span>导入自定义 URL</span>
                  </button>
                </div>

                {addSkillTab === "search" ? (
                  <div className="modal-body">
                    <form className="modal-search" onSubmit={searchRemoteSkills}>
                      <input
                        value={remoteQuery}
                        onChange={(event) => setRemoteQuery(event.target.value)}
                        placeholder="搜索远程 Skills..."
                        autoFocus
                      />
                      <button type="submit" disabled={isSearchingRemoteSkills}>
                        {isSearchingRemoteSkills ? <Loader2 size={14} /> : <Search size={14} />}
                      </button>
                    </form>
                    {remoteSkillError ? (
                      <div className="notice compact">{remoteSkillError}</div>
                    ) : null}
                    {remoteResults.length ? (
                      <div className="modal-results">
                        {remoteResults.map((remoteSkill) => (
                          <article className="modal-skill-row" key={remoteSkill.id}>
                            <div>
                              <strong>{remoteSkill.name}</strong>
                              <em>{remoteSkill.category}</em>
                              <small>{remoteSkill.summary}</small>
                            </div>
                            <button
                              type="button"
                              onClick={() => installRemoteSkill(remoteSkill)}
                              disabled={installingRemoteSkillId === remoteSkill.id}
                            >
                              {installingRemoteSkillId === remoteSkill.id ? (
                                <Loader2 size={13} />
                              ) : (
                                <Download size={13} />
                              )}
                            </button>
                          </article>
                        ))}
                      </div>
                    ) : isSearchingRemoteSkills ? (
                      <div className="modal-loading">
                        <Loader2 size={18} />
                        <span>搜索中...</span>
                      </div>
                    ) : (
                      <div className="modal-empty">
                        <Globe2 size={32} />
                        <p>输入关键词搜索 SkillHub</p>
                        <small>可配置 SKILL_INDEX_URLS 来扩展搜索源</small>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="modal-body">
                    <form className="modal-import" onSubmit={importRemoteSkill}>
                      <input
                        value={remoteImportUrl}
                        onChange={(event) => setRemoteImportUrl(event.target.value)}
                        placeholder="粘贴 skill.json 或 SKILL.md raw URL"
                        autoFocus
                      />
                      <button type="submit" disabled={installingRemoteSkillId === "url"}>
                        {installingRemoteSkillId === "url" ? (
                          <Loader2 size={14} />
                        ) : (
                          <Download size={14} />
                        )}
                      </button>
                    </form>
                    {remoteSkillError ? (
                      <div className="notice compact">{remoteSkillError}</div>
                    ) : null}
                    <div className="modal-hint">
                      <p>支持导入格式：</p>
                      <ul>
                        <li>JSON 格式的 skill 定义文件</li>
                        <li>SKILL.md 格式的 Markdown 文件</li>
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : null}

          {showSettingsModal ? (
            <div className="modal-overlay" onClick={() => setShowSettingsModal(false)}>
              <div className="modal-content settings-modal" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                  <div className="modal-title">
                    <Settings size={18} />
                    <strong>设置</strong>
                  </div>
                  <button type="button" onClick={() => setShowSettingsModal(false)} className="modal-close">
                    <X size={16} />
                  </button>
                </div>

                <div className="modal-body settings-body">
                  <div className="settings-section">
                    <h3>API 提供商</h3>
                    <div className="provider-selector">
                      <button
                        type="button"
                        className={`provider-btn ${apiProvider === "openai" ? "active" : ""}`}
                        onClick={() => setApiProvider("openai")}
                      >
                        <Bot size={16} />
                        <span>OpenAI</span>
                      </button>
                      <button
                        type="button"
                        className={`provider-btn ${apiProvider === "azure" ? "active" : ""}`}
                        onClick={() => setApiProvider("azure")}
                      >
                        <Globe2 size={16} />
                        <span>Azure</span>
                      </button>
                      <button
                        type="button"
                        className={`provider-btn ${apiProvider === "anthropic" ? "active" : ""}`}
                        onClick={() => setApiProvider("anthropic")}
                      >
                        <Hammer size={16} />
                        <span>Anthropic</span>
                      </button>
                      <button
                        type="button"
                        className={`provider-btn ${apiProvider === "custom" ? "active" : ""}`}
                        onClick={() => setApiProvider("custom")}
                      >
                        <Wrench size={16} />
                        <span>自定义</span>
                      </button>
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
          ) : null}

          <div className="sidebar-section">
            <strong>Active Prompt Layer</strong>
            <p>
              {enabledSkills.length
                ? enabledSkills.map((skill) => skill.name).join(" / ")
                : "未启用 Skill，使用基础系统提示。"}
            </p>
          </div>
        </aside>

        <main className="chat-panel" aria-label="聊天">
          <div className="chat-head">
            <div>
              <h1>Agent Chat</h1>
              <p>LangChain 多轮对话、Skills 管理与工具调用工作台</p>
            </div>
            <div className="metric-strip">
              <span>
                <MessageSquare size={14} />
                {messages.length}
              </span>
              <span>
                <Wrench size={14} />
                {tools.length}
              </span>
            </div>
          </div>

          <div className="messages" aria-live="polite">
            {messages.map((message) => (
              <article className={`message ${message.role}`} key={message.id}>
                <div className="avatar" aria-hidden="true">
                  {message.role === "assistant" ? <Bot size={17} /> : <User size={17} />}
                </div>
                <div className="bubble">
                  <p>{message.content}</p>
                  {message.toolEvents?.length ? (
                    <div className="tool-events">
                      {message.toolEvents.map((toolEvent, index) => (
                        <ToolEventCard key={`${toolEvent.name}-${index}`} toolEvent={toolEvent} />
                      ))}
                    </div>
                  ) : null}
                </div>
              </article>
            ))}
            {isLoading ? (
              <article className="message assistant">
                <div className="avatar" aria-hidden="true">
                  <Bot size={17} />
                </div>
                <div className="bubble pending">
                  <Loader2 size={15} />
                  思考中
                </div>
              </article>
            ) : null}
          </div>
        </main>

        <aside className="inspector" aria-label="工具">
          <div className="panel-head">
            <div>
              <strong>Tools</strong>
              <small>{tools.length} registered</small>
            </div>
            <Hammer size={16} />
          </div>

          <div className="tool-catalog">
            {tools.map((tool) => (
              <section className="tool-row" key={tool.name}>
                <div>
                  <strong>{tool.name}</strong>
                  <small>{tool.description}</small>
                </div>
                <code>{schemaSummary(tool.args_schema)}</code>
              </section>
            ))}
          </div>

          <div className="sidebar-section">
            <strong>Recent Calls</strong>
            {recentToolEvents.length ? (
              <div className="recent-calls">
                {recentToolEvents.map((event, index) => (
                  <span key={`${event.name}-${index}`}>
                    <Hammer size={12} />
                    {event.name}
                  </span>
                ))}
              </div>
            ) : (
              <p>还没有工具调用。试试让 Agent 计算、查时间或统计文本。</p>
            )}
          </div>
        </aside>

        <form className="composer" onSubmit={submit}>
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="输入消息，例如：帮我计算 12 * (3 + 4)，并告诉我上海现在几点"
            rows={3}
          />
          <button type="submit" disabled={!canSend} aria-label="发送" title="发送">
            {isLoading ? <Loader2 size={18} /> : <Send size={18} />}
          </button>
        </form>
      </section>
    </main>
  );
}

function ToolEventCard({ toolEvent }: { toolEvent: ToolEvent }) {
  return (
    <details className="tool-card">
      <summary>
        <span className="tc-glyph">
          <Hammer size={14} />
        </span>
        <span className="tc-name">{toolEvent.name}</span>
        <span className="tc-args">{JSON.stringify(toolEvent.input ?? {})}</span>
        <span className="tc-meta">ok</span>
      </summary>
      <pre>{JSON.stringify(toolEvent, null, 2)}</pre>
    </details>
  );
}

function schemaSummary(schema: Record<string, unknown>) {
  const properties = schema.properties;
  if (properties && typeof properties === "object") {
    return Object.keys(properties).join(", ") || "no args";
  }
  return "schema";
}
