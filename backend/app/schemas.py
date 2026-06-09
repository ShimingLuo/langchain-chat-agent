from __future__ import annotations

from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=8000)
    session_id: str = Field(default="default", min_length=1, max_length=128)
    enabled_skill_ids: Optional[List[str]] = None


class ToolEvent(BaseModel):
    name: str
    input: Optional[Any] = None
    output: Optional[Any] = None


class ChatResponse(BaseModel):
    session_id: str
    answer: str
    tool_events: List[ToolEvent] = Field(default_factory=list)
    error: Optional[str] = None


class HealthResponse(BaseModel):
    status: str
    app: str


class SkillInfo(BaseModel):
    id: str
    name: str
    category: str
    summary: str
    instructions: str
    enabled_by_default: bool = False
    is_builtin: bool = False


class SkillCreateRequest(BaseModel):
    id: Optional[str] = Field(default=None, max_length=64)
    name: str = Field(min_length=1, max_length=80)
    category: str = Field(default="custom", min_length=1, max_length=40)
    summary: str = Field(min_length=1, max_length=240)
    instructions: str = Field(min_length=1, max_length=4000)
    enabled_by_default: bool = False


class SkillUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=80)
    category: Optional[str] = Field(default=None, min_length=1, max_length=40)
    summary: Optional[str] = Field(default=None, min_length=1, max_length=240)
    instructions: Optional[str] = Field(default=None, min_length=1, max_length=4000)
    enabled_by_default: Optional[bool] = None


class RemoteSkillInfo(BaseModel):
    id: str
    name: str
    category: str = "remote"
    summary: str
    instructions: str
    source_url: str
    enabled_by_default: bool = False


class SkillImportRequest(BaseModel):
    url: str = Field(min_length=1, max_length=2048)


class ToolInfo(BaseModel):
    name: str
    description: str
    args_schema: Dict[str, Any] = Field(default_factory=dict)


class SkillSourceInfo(BaseModel):
    """Information about a skill source."""
    
    name: str = Field(description="Source identifier")
    url: str = Field(description="URL to the skill index")
    enabled: bool = Field(description="Whether this source is active")
    description: Optional[str] = Field(default=None, description="Human-readable description")


class SkillSourceCreateRequest(BaseModel):
    """Request to add a new skill source."""
    
    name: str = Field(min_length=1, max_length=64)
    url: str = Field(min_length=1, max_length=2048)
    description: Optional[str] = Field(default=None, max_length=240)


class RegistryStatusResponse(BaseModel):
    """Current status of the registry."""
    
    enabled_skills: List[str] = Field(description="List of enabled skill IDs")
    enabled_tools: List[str] = Field(description="List of enabled tool names")
    skill_sources: List[SkillSourceInfo] = Field(description="Configured skill sources")


class RegistryUpdateRequest(BaseModel):
    """Request to update registry settings."""
    
    enabled_skills: Optional[List[str]] = None
    enabled_tools: Optional[List[str]] = None


class SettingsResponse(BaseModel):
    """Response for settings retrieval."""
    
    provider: str = "openai"
    api_base: Optional[str] = None
    model: Optional[str] = None
    azure_api_version: Optional[str] = None


class SettingsUpdateRequest(BaseModel):
    """Request to update settings."""
    
    provider: Optional[str] = None
    api_key: Optional[str] = None
    api_base: Optional[str] = None
    model: Optional[str] = None
    azure_api_version: Optional[str] = None


class ModelsRequest(BaseModel):
    """Request to fetch models from API."""
    
    provider: str = "openai"
    api_key: Optional[str] = None
    api_base: Optional[str] = None
    azure_api_version: Optional[str] = None


class ModelsResponse(BaseModel):
    """Response containing available models."""
    
    models: List[str] = Field(default_factory=list)

