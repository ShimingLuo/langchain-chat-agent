from __future__ import annotations

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware

from app.schemas import (
    ChatRequest,
    ChatResponse,
    HealthResponse,
    ModelsRequest,
    ModelsResponse,
    RegistryStatusResponse,
    RemoteSkillInfo,
    SettingsResponse,
    SettingsUpdateRequest,
    SkillCreateRequest,
    SkillImportRequest,
    SkillInfo,
    SkillSourceCreateRequest,
    SkillSourceInfo,
    SkillUpdateRequest,
    ToolInfo,
)
from app.services.agent import AgentService, get_agent_service
from app.settings import get_settings
from app.skills import (
    add_skill_source,
    create_skill,
    delete_skill,
    disable_skill_source,
    enable_skill_source,
    get_available_skill_sources,
    get_registry_status,
    import_skill_from_url,
    list_skills,
    remove_skill_source,
    search_remote_skills,
    update_skill,
)
from app.tools import (
    disable_tool,
    enable_tool,
    get_available_tools,
    get_enabled_tools,
    list_tool_info,
)


settings = get_settings()

app = FastAPI(title=settings.app_name)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.get_cors_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    return HealthResponse(status="ok", app=settings.app_name)


@app.get("/api/skills", response_model=list[SkillInfo])
async def skills() -> list[SkillInfo]:
    return list_skills()


@app.post("/api/skills", response_model=SkillInfo, status_code=status.HTTP_201_CREATED)
async def add_skill(request: SkillCreateRequest) -> SkillInfo:
    try:
        return create_skill(request)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@app.patch("/api/skills/{skill_id}", response_model=SkillInfo)
async def patch_skill(skill_id: str, request: SkillUpdateRequest) -> SkillInfo:
    try:
        return update_skill(skill_id, request)
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@app.delete("/api/skills/{skill_id}")
async def remove_skill(skill_id: str) -> dict[str, bool]:
    try:
        delete_skill(skill_id)
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    return {"ok": True}


@app.get("/api/skills/remote/search", response_model=list[RemoteSkillInfo])
async def remote_skill_search(query: str = "") -> list[RemoteSkillInfo]:
    try:
        return search_remote_skills(query, settings.get_skill_index_urls())
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"远程 Skill 检索失败：{exc}",
        ) from exc


@app.post("/api/skills/remote/import", response_model=SkillInfo, status_code=status.HTTP_201_CREATED)
async def import_remote_skill(request: SkillImportRequest) -> SkillInfo:
    try:
        return import_skill_from_url(request.url)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@app.get("/api/registry", response_model=RegistryStatusResponse)
async def registry_status() -> RegistryStatusResponse:
    """Get current registry status."""
    status_dict = get_registry_status()
    return RegistryStatusResponse(
        enabled_skills=status_dict["enabled_skills"],
        enabled_tools=status_dict["enabled_tools"],
        skill_sources=[SkillSourceInfo(**source) for source in status_dict["skill_sources"]],
    )


@app.get("/api/registry/sources", response_model=list[SkillSourceInfo])
async def registry_sources() -> list[SkillSourceInfo]:
    """Get all configured skill sources."""
    sources = get_available_skill_sources()
    return [SkillSourceInfo(**source) for source in sources]


@app.post("/api/registry/sources", status_code=status.HTTP_201_CREATED)
async def add_registry_source(request: SkillSourceCreateRequest) -> dict[str, str]:
    """Add a new skill source to registry."""
    try:
        add_skill_source(request.name, request.url, request.description)
        return {"status": "created", "name": request.name}
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@app.delete("/api/registry/sources/{source_name}")
async def delete_registry_source(source_name: str) -> dict[str, bool]:
    """Remove a skill source from registry."""
    try:
        remove_skill_source(source_name)
        return {"ok": True}
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@app.post("/api/registry/sources/{source_name}/enable")
async def activate_registry_source(source_name: str) -> dict[str, str]:
    """Enable a skill source."""
    try:
        enable_skill_source(source_name)
        return {"status": "enabled", "name": source_name}
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@app.post("/api/registry/sources/{source_name}/disable")
async def deactivate_registry_source(source_name: str) -> dict[str, str]:
    """Disable a skill source."""
    try:
        disable_skill_source(source_name)
        return {"status": "disabled", "name": source_name}
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@app.get("/api/tools", response_model=list[ToolInfo])
async def tools() -> list[ToolInfo]:
    return list_tool_info()


@app.get("/api/tools/available", response_model=list[str])
async def available_tools() -> list[str]:
    """Get list of all available tools."""
    return get_available_tools()


@app.get("/api/tools/enabled", response_model=list[str])
async def enabled_tools() -> list[str]:
    """Get list of enabled tools."""
    return get_enabled_tools()


@app.post("/api/tools/{tool_name}/enable")
async def activate_tool(tool_name: str) -> dict[str, str]:
    """Enable a tool."""
    try:
        enable_tool(tool_name)
        return {"status": "enabled", "name": tool_name}
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@app.post("/api/tools/{tool_name}/disable")
async def deactivate_tool(tool_name: str) -> dict[str, str]:
    """Disable a tool."""
    try:
        disable_tool(tool_name)
        return {"status": "disabled", "name": tool_name}
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@app.post("/api/chat", response_model=ChatResponse)
async def chat(
    request: ChatRequest,
    agent_service: AgentService = Depends(get_agent_service),
) -> ChatResponse:
    # 传递运行时配置给 agent
    runtime_settings = {
        "provider": _settings_store["provider"],
        "api_key": _settings_store["api_key"],
        "api_base": _settings_store.get("api_base", ""),
        "model": _settings_store.get("model", ""),
    }
    
    try:
        answer, tool_events = await agent_service.chat(
            session_id=request.session_id,
            message=request.message,
            enabled_skill_ids=request.enabled_skill_ids,
            runtime_settings=runtime_settings,
        )
        return ChatResponse(
            session_id=request.session_id,
            answer=answer,
            tool_events=tool_events,
            error=None
        )
    except Exception as exc:
        # 返回错误信息而不是抛出异常
        error_message = str(exc)
        return ChatResponse(
            session_id=request.session_id,
            answer="",
            tool_events=[],
            error=error_message
        )


# 存储设置的简单方式（实际应用中应使用数据库）
_settings_store = {
    "provider": "openai",
    "api_key": "",
    "api_base": "",
    "model": "",
    "azure_api_version": "2024-02-15-preview"
}


@app.get("/api/settings", response_model=SettingsResponse)
async def get_settings() -> SettingsResponse:
    """Get current settings (excluding API key)."""
    return SettingsResponse(
        provider=_settings_store["provider"],
        api_base=_settings_store.get("api_base"),
        model=_settings_store.get("model"),
        azure_api_version=_settings_store.get("azure_api_version")
    )


@app.post("/api/settings", response_model=SettingsResponse)
async def update_settings(request: SettingsUpdateRequest) -> SettingsResponse:
    """Update settings."""
    if request.provider:
        _settings_store["provider"] = request.provider
    if request.api_key:
        _settings_store["api_key"] = request.api_key
    if request.api_base is not None:
        _settings_store["api_base"] = request.api_base
    if request.model is not None:
        _settings_store["model"] = request.model
    if request.azure_api_version is not None:
        _settings_store["azure_api_version"] = request.azure_api_version
    
    return SettingsResponse(
        provider=_settings_store["provider"],
        api_base=_settings_store.get("api_base"),
        model=_settings_store.get("model"),
        azure_api_version=_settings_store.get("azure_api_version")
    )


@app.post("/api/models", response_model=ModelsResponse)
async def get_models(request: ModelsRequest) -> ModelsResponse:
    """Fetch available models from the API provider."""
    try:
        import httpx
        from openai import OpenAIError
        
        # 清理输入
        api_key = request.api_key.strip() if request.api_key else ""
        api_base = request.api_base.strip().strip("`'\"") if request.api_base else ""
        
        if not api_key:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="API Key is required"
            )
        
        if not api_base:
            # 使用 OpenAI 默认地址
            api_base = "https://api.openai.com/v1"
        
        # 移除末尾的 /v1 或 / 等
        base_url = api_base.rstrip("/")
        if not base_url.endswith("/v1"):
            base_url = f"{base_url}/v1"
        
        if request.provider == "azure":
            # Azure 使用不同的端点格式
            async with httpx.AsyncClient() as client:
                headers = {"api-key": api_key}
                response = await client.get(
                    f"{base_url}/models",
                    headers=headers,
                    timeout=30.0
                )
                response.raise_for_status()
                data = response.json()
                models = [item["id"] for item in data.get("data", [])]
        else:
            # 标准 OpenAI 兼容格式
            async with httpx.AsyncClient() as client:
                headers = {"Authorization": f"Bearer {api_key}"}
                response = await client.get(
                    f"{base_url}/models",
                    headers=headers,
                    timeout=30.0
                )
                response.raise_for_status()
                data = response.json()
                models = [item["id"] for item in data.get("data", [])]
        
        return ModelsResponse(models=models)
    except HTTPException:
        raise
    except httpx.HTTPStatusError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"API request failed: {exc.response.status_code} - {str(exc)}"
        ) from exc
    except httpx.RequestError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Network error: {str(exc)}"
        ) from exc
    except OpenAIError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"API request failed: {str(exc)}"
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Internal error: {str(exc)}"
        ) from exc

